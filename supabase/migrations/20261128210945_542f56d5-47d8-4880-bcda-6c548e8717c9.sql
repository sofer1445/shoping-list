CREATE OR REPLACE FUNCTION public.normalize_shopping_item_name(input_name text)
RETURNS text
LANGUAGE sql
IMMUTABLE
STRICT
PARALLEL SAFE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT lower(btrim(regexp_replace(normalize(input_name, NFKC), '\s+', ' ', 'g')));
$$;

CREATE OR REPLACE FUNCTION public.prevent_duplicate_shopping_item()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  normalized_name text;
BEGIN
  IF COALESCE(NEW.archived, false) THEN
    RETURN NEW;
  END IF;

  normalized_name := public.normalize_shopping_item_name(NEW.name);

  IF TG_OP = 'UPDATE' THEN
    IF NEW.list_id = OLD.list_id
      AND COALESCE(NEW.archived, false) = COALESCE(OLD.archived, false)
      AND normalized_name = public.normalize_shopping_item_name(OLD.name) THEN
      RETURN NEW;
    END IF;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.shopping_lists
    WHERE id = NEW.list_id AND COALESCE(archived, false) = false
  ) THEN
    RETURN NEW;
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(NEW.list_id::text, 0));

  IF EXISTS (
    SELECT 1 FROM public.shopping_items existing
    WHERE existing.list_id = NEW.list_id
      AND existing.id <> NEW.id
      AND COALESCE(existing.archived, false) = false
      AND public.normalize_shopping_item_name(existing.name) = normalized_name
  ) THEN
    RAISE EXCEPTION 'shopping_item_duplicate'
      USING ERRCODE = '23505', CONSTRAINT = 'shopping_items_unique_active_name';
  END IF;
  RETURN NEW;
END;
$$;