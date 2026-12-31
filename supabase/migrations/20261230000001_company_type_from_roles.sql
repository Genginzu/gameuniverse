-- Derive companies.company_type from the roles a company holds in game_companies.
--
-- Imports set the type from the first game only and never updated it, so a studio that
-- developed one game and published another stayed "developer"; global sync inserted every
-- company with the default "both"; a few rows were left NULL. This migration:
--   1. recomputes the type of every company that has game links,
--   2. sets the remaining NULLs to the column default ('both') and forbids NULL,
--   3. restricts the column to the three known values,
--   4. widens the type when a new role is linked (developer + publisher -> both).
-- The trigger only widens: a type chosen by an admin is never narrowed back.

WITH company_roles AS (
  SELECT
    company_id,
    bool_or(role = 'developer') AS develops,
    bool_or(role = 'publisher') AS publishes
  FROM public.game_companies
  GROUP BY company_id
),
derived AS (
  SELECT
    company_id,
    CASE
      WHEN develops AND publishes THEN 'both'
      WHEN develops THEN 'developer'
      WHEN publishes THEN 'publisher'
    END AS company_type
  FROM company_roles
)
UPDATE public.companies c
SET company_type = d.company_type
FROM derived d
WHERE d.company_id = c.id
  AND d.company_type IS NOT NULL
  AND c.company_type IS DISTINCT FROM d.company_type;

UPDATE public.companies SET company_type = 'both' WHERE company_type IS NULL;

ALTER TABLE public.companies ALTER COLUMN company_type SET DEFAULT 'both';
ALTER TABLE public.companies ALTER COLUMN company_type SET NOT NULL;

ALTER TABLE public.companies DROP CONSTRAINT IF EXISTS companies_company_type_check;
ALTER TABLE public.companies
  ADD CONSTRAINT companies_company_type_check
  CHECK (company_type IN ('developer', 'publisher', 'both'));

COMMENT ON COLUMN public.companies.company_type IS
  'developer, publisher or both. Widened automatically when a game link adds the other role.';

CREATE OR REPLACE FUNCTION public.widen_company_type_from_role()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  IF NEW.role NOT IN ('developer', 'publisher') THEN
    RETURN NEW;
  END IF;

  UPDATE public.companies
  SET company_type = 'both'
  WHERE id = NEW.company_id
    AND company_type <> NEW.role
    AND company_type <> 'both';

  RETURN NEW;
END;
$$;

COMMENT ON FUNCTION public.widen_company_type_from_role() IS
  'Trigger: sets companies.company_type to both when a game link gives a company its other role.';

DROP TRIGGER IF EXISTS widen_company_type_on_link ON public.game_companies;
CREATE TRIGGER widen_company_type_on_link
  AFTER INSERT OR UPDATE OF role, company_id ON public.game_companies
  FOR EACH ROW EXECUTE FUNCTION public.widen_company_type_from_role();
