CREATE OR REPLACE FUNCTION public.ensure_shift_period() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.shift_period IS NULL THEN
    NEW.shift_period := CASE
      WHEN NEW.start_time < '12:00' AND NEW.end_time > NEW.start_time AND NEW.end_time <= '13:00' THEN 'morning'
      WHEN NEW.start_time >= '12:00' AND NEW.start_time < '18:00' AND NEW.end_time > NEW.start_time AND NEW.end_time <= '20:00' THEN 'afternoon'
      WHEN NEW.start_time >= '18:00' AND (NEW.end_time > NEW.start_time OR NEW.end_time = '00:00') THEN 'cinderella'
      WHEN NEW.end_time <= NEW.start_time AND NEW.start_time >= '12:00' THEN 'night'
      ELSE 'day' END;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER ensure_shift_schedule_period BEFORE INSERT OR UPDATE ON public.shifts FOR EACH ROW EXECUTE FUNCTION public.ensure_shift_period();

UPDATE public.shifts SET shift_period = CASE
  WHEN start_time='07:00' AND end_time='19:00' THEN 'day'
  WHEN start_time='19:00' AND end_time='07:00' THEN 'night'
  WHEN start_time='07:00' AND end_time IN ('13:00','12:00') THEN 'morning'
  WHEN start_time='13:00' AND end_time='19:00' THEN 'afternoon'
  WHEN start_time='19:00' AND end_time IN ('00:00','22:00') THEN 'cinderella'
  WHEN start_time='13:00' AND end_time='01:00' THEN 'night'
  WHEN start_time='00:00' AND end_time='01:00' THEN 'day'
  ELSE COALESCE(shift_period,'day') END;

ALTER TABLE public.shifts ALTER COLUMN shift_period SET NOT NULL;