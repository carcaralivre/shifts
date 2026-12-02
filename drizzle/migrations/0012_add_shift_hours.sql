ALTER TABLE public.shift_types ADD COLUMN hours numeric NULL CHECK (hours IS NULL OR (hours > 0 AND hours <= 48));
ALTER TABLE public.shifts ADD COLUMN start_time text NULL CHECK (start_time IS NULL OR start_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$');
ALTER TABLE public.shifts ADD COLUMN end_time text NULL CHECK (end_time IS NULL OR end_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$');