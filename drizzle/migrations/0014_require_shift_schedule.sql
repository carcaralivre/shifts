CREATE OR REPLACE FUNCTION public.ensure_shift_schedule() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE duration numeric; fixed_start text; computed_start text; computed_end text;
BEGIN
  IF NULLIF(NEW.start_time, '') IS NOT NULL AND NULLIF(NEW.end_time, '') IS NOT NULL THEN RETURN NEW; END IF;
  SELECT hours, start_time INTO duration, fixed_start FROM public.shift_types WHERE id = NEW.shift_type_id;
  IF duration IS NOT NULL AND duration > 0 THEN
    computed_start := COALESCE(NULLIF(fixed_start,''), CASE WHEN duration IN (3,5) THEN '19:00' WHEN duration=6 AND NEW.shift_period='night' THEN '13:00' WHEN NEW.shift_period='night' THEN '19:00' ELSE '07:00' END);
    computed_end := to_char(computed_start::time + make_interval(mins => round(duration*60)::integer), 'HH24:MI');
  ELSE
    computed_start := '00:00'; computed_end := '01:00';
  END IF;
  NEW.start_time := computed_start; NEW.end_time := computed_end;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.ensure_shift_schedule() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER ensure_shift_schedule BEFORE INSERT OR UPDATE ON public.shifts FOR EACH ROW EXECUTE FUNCTION public.ensure_shift_schedule();
UPDATE public.shifts SET start_time = start_time WHERE NULLIF(start_time,'') IS NULL OR NULLIF(end_time,'') IS NULL;
ALTER TABLE public.shifts ALTER COLUMN start_time SET NOT NULL, ALTER COLUMN end_time SET NOT NULL;
ALTER TABLE public.shifts ADD CONSTRAINT shifts_schedule_present CHECK (start_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' AND end_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$');