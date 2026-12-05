CREATE TABLE public.change_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sequence bigint GENERATED ALWAYS AS IDENTITY UNIQUE,
  user_id uuid NOT NULL,
  changed_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  table_name text NOT NULL,
  record_id uuid NOT NULL,
  operation text NOT NULL CHECK (operation IN ('INSERT','UPDATE','DELETE')),
  before_data jsonb,
  after_data jsonb,
  actor text NOT NULL CHECK (actor IN ('user','agent','system')),
  oauth_client_id text,
  restoration_id uuid
);
GRANT SELECT ON public.change_history TO authenticated;
GRANT ALL ON public.change_history TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.change_history_sequence_seq TO service_role;
ALTER TABLE public.change_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners read immutable change history" ON public.change_history FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE INDEX change_history_user_sequence_idx ON public.change_history (user_id, sequence DESC);
CREATE INDEX change_history_user_time_idx ON public.change_history (user_id, changed_at DESC);
CREATE TABLE public.change_history_coverage (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  started_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
GRANT SELECT ON public.change_history_coverage TO authenticated;
GRANT ALL ON public.change_history_coverage TO service_role;
ALTER TABLE public.change_history_coverage ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Signed in users read history coverage" ON public.change_history_coverage FOR SELECT TO authenticated USING (true);
INSERT INTO public.change_history_coverage (singleton) VALUES (true);

CREATE FUNCTION public.lock_account_change() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE owner_id uuid;
BEGIN
  IF TG_OP = 'DELETE' THEN owner_id := OLD.user_id; ELSE owner_id := NEW.user_id; END IF;
  IF TG_OP = 'UPDATE' AND OLD.user_id IS DISTINCT FROM NEW.user_id THEN RAISE EXCEPTION 'Não é permitido transferir registros entre contas.'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(owner_id::text, 72631));
  IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.lock_account_change() FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.capture_account_change() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE old_row jsonb; new_row jsonb; owner_id uuid; client_id text;
BEGIN
  IF TG_OP <> 'INSERT' THEN old_row := to_jsonb(OLD); END IF;
  IF TG_OP <> 'DELETE' THEN new_row := to_jsonb(NEW); END IF;
  IF TG_OP = 'UPDATE' AND old_row = new_row THEN RETURN NEW; END IF;
  owner_id := (coalesce(new_row, old_row)->>'user_id')::uuid;
  client_id := nullif(auth.jwt()->>'client_id', '');
  INSERT INTO public.change_history (user_id, table_name, record_id, operation, before_data, after_data, actor, oauth_client_id, restoration_id)
  VALUES (owner_id, TG_TABLE_NAME, (coalesce(new_row, old_row)->>'id')::uuid, TG_OP, old_row, new_row,
    CASE WHEN client_id IS NOT NULL THEN 'agent' WHEN auth.uid() IS NOT NULL THEN 'user' ELSE 'system' END,
    client_id, nullif(current_setting('app.restoration_id', true), '')::uuid);
  IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.capture_account_change() FROM PUBLIC, anon, authenticated;
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['hospitals','shift_types','shifts','payments_received','revenue_goals','day_marks'] LOOP
    EXECUTE format('CREATE TRIGGER a_account_change_lock BEFORE INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.lock_account_change()', t);
    EXECUTE format('CREATE TRIGGER z_account_change_capture AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.capture_account_change()', t);
  END LOOP;
END $$;

CREATE FUNCTION public.preview_account_restore(target_at timestamptz) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE uid uuid := auth.uid(); coverage timestamptz; latest uuid; n bigint; counts jsonb;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'É necessário entrar na conta.'; END IF;
  SELECT started_at INTO coverage FROM public.change_history_coverage WHERE singleton;
  IF target_at IS NULL OR target_at < coverage OR target_at > clock_timestamp() THEN RAISE EXCEPTION 'Horário fora do período registrado. O histórico começa em %.', coverage; END IF;
  SELECT id INTO latest FROM public.change_history WHERE user_id = uid ORDER BY sequence DESC LIMIT 1;
  SELECT count(*) INTO n FROM public.change_history WHERE user_id = uid AND changed_at > target_at;
  SELECT coalesce(jsonb_object_agg(table_name, total), '{}'::jsonb) INTO counts FROM (SELECT table_name, count(*) AS total FROM public.change_history WHERE user_id = uid AND changed_at > target_at GROUP BY table_name) q;
  RETURN jsonb_build_object('history_started_at',coverage,'target_at',target_at,'latest_change_id',latest,'change_count',n,'counts',counts,'can_restore',n <= 2000);
END;
$$;
REVOKE ALL ON FUNCTION public.preview_account_restore(timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.preview_account_restore(timestamptz) TO authenticated;

CREATE FUNCTION public.restore_account_state(target_at timestamptz, expected_latest_id uuid, confirmed boolean) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE uid uuid := auth.uid(); preview jsonb; cutoff bigint; e record; columns_sql text; values_sql text; assignments_sql text; restoration uuid := gen_random_uuid(); n integer := 0;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'É necessário entrar na conta.'; END IF;
  IF confirmed IS DISTINCT FROM true THEN RAISE EXCEPTION 'Confirme com o usuário antes de restaurar.'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(uid::text, 72631));
  preview := public.preview_account_restore(target_at);
  IF (preview->>'latest_change_id')::uuid IS DISTINCT FROM expected_latest_id THEN RAISE EXCEPTION 'A conta mudou desde a prévia. Consulte a prévia e confirme novamente.'; END IF;
  IF NOT (preview->>'can_restore')::boolean THEN RAISE EXCEPTION 'Mais de 2000 alterações. Escolha um horário mais recente e restaure em etapas.'; END IF;
  SELECT max(sequence) INTO cutoff FROM public.change_history WHERE user_id = uid;
  PERFORM set_config('app.restoration_id', restoration::text, true);
  FOR e IN SELECT * FROM public.change_history WHERE user_id = uid AND changed_at > target_at AND sequence <= cutoff ORDER BY sequence DESC LOOP
    IF e.table_name NOT IN ('hospitals','shift_types','shifts','payments_received','revenue_goals','day_marks') THEN RAISE EXCEPTION 'Registro de histórico inválido.'; END IF;
    IF e.operation = 'INSERT' THEN
      EXECUTE format('DELETE FROM public.%I WHERE id = $1 AND user_id = $2', e.table_name) USING e.record_id, uid;
    ELSE
      IF (e.before_data->>'user_id')::uuid IS DISTINCT FROM uid THEN RAISE EXCEPTION 'Registro de outra conta.'; END IF;
      SELECT string_agg(format('%I', a.attname), ', ' ORDER BY a.attnum), string_agg(format('r.%I', a.attname), ', ' ORDER BY a.attnum), string_agg(format('%1$I = EXCLUDED.%1$I', a.attname), ', ' ORDER BY a.attnum) FILTER (WHERE a.attname NOT IN ('id','user_id'))
      INTO columns_sql, values_sql, assignments_sql FROM pg_attribute a WHERE a.attrelid = format('public.%I',e.table_name)::regclass AND a.attnum > 0 AND NOT a.attisdropped AND a.attgenerated = '';
      IF e.operation = 'DELETE' THEN
        EXECUTE format('INSERT INTO public.%1$I (%2$s) SELECT %3$s FROM jsonb_populate_record(NULL::public.%1$I, $1) r', e.table_name, columns_sql, values_sql) USING e.before_data;
      ELSE
        EXECUTE format('INSERT INTO public.%1$I (%2$s) SELECT %3$s FROM jsonb_populate_record(NULL::public.%1$I, $1) r ON CONFLICT (id) DO UPDATE SET %4$s WHERE public.%1$I.user_id = $2', e.table_name, columns_sql, values_sql, assignments_sql) USING e.before_data, uid;
      END IF;
    END IF;
    n := n + 1;
  END LOOP;
  PERFORM set_config('app.restoration_id', '', true);
  RETURN jsonb_build_object('restoration_id',restoration,'target_at',target_at,'reversed_changes',n,'scope',jsonb_build_array('hospitals','shift_types','shifts','payments_received','revenue_goals','day_marks'));
END;
$$;
REVOKE ALL ON FUNCTION public.restore_account_state(timestamptz, uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.restore_account_state(timestamptz, uuid, boolean) TO authenticated;