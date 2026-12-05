DROP POLICY "Signed in users read history coverage" ON public.change_history_coverage;
REVOKE SELECT ON public.change_history_coverage FROM authenticated;
CREATE FUNCTION public.change_history_started_at() RETURNS timestamptz LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT started_at FROM public.change_history_coverage WHERE singleton AND (select auth.uid()) IS NOT NULL
$$;
REVOKE ALL ON FUNCTION public.change_history_started_at() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.change_history_started_at() TO authenticated;
CREATE OR REPLACE FUNCTION public.preview_account_restore(target_at timestamptz) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE uid uuid := auth.uid(); coverage timestamptz; latest uuid; n bigint; counts jsonb;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'É necessário entrar na conta.'; END IF;
  coverage := public.change_history_started_at();
  IF target_at IS NULL OR target_at < coverage OR target_at > clock_timestamp() THEN RAISE EXCEPTION 'Horário fora do período registrado. O histórico começa em %.', coverage; END IF;
  SELECT id INTO latest FROM public.change_history WHERE user_id = uid ORDER BY sequence DESC LIMIT 1;
  SELECT count(*) INTO n FROM public.change_history WHERE user_id = uid AND changed_at > target_at;
  SELECT coalesce(jsonb_object_agg(table_name, total), '{}'::jsonb) INTO counts FROM (SELECT table_name, count(*) AS total FROM public.change_history WHERE user_id = uid AND changed_at > target_at GROUP BY table_name) q;
  RETURN jsonb_build_object('history_started_at',coverage,'target_at',target_at,'latest_change_id',latest,'change_count',n,'counts',counts,'can_restore',n <= 2000);
END;
$$;