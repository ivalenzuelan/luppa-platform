-- ============================================
-- Luppa RLS: Helpers & Policies (Org-scoped)
-- Idempotent, schema-qualified, hardened
-- ============================================

-- 0) Helper trigger (safe if already exists)
CREATE OR REPLACE FUNCTION public.tg_set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $func$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$func$;

-- 1) Enable RLS (ignore errors if already enabled)
DO $$ BEGIN EXECUTE 'ALTER TABLE public.org         ENABLE ROW LEVEL SECURITY'; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN EXECUTE 'ALTER TABLE public.org_user    ENABLE ROW LEVEL SECURITY'; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN EXECUTE 'ALTER TABLE public.found_item  ENABLE ROW LEVEL SECURITY'; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN EXECUTE 'ALTER TABLE public.lost_report ENABLE ROW LEVEL SECURITY'; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN EXECUTE 'ALTER TABLE public.claim       ENABLE ROW LEVEL SECURITY'; EXCEPTION WHEN others THEN NULL; END $$;

-- 2) Helper functions (SECURITY DEFINER + fixed search_path)

-- Current org: prefer JWT claim org_id (if present & member), else first active membership
CREATE OR REPLACE FUNCTION public.get_current_org_id()
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $func$
DECLARE
  v_org   uuid;
  v_claim jsonb;
BEGIN
  -- Try JWT (may throw on anon)
  BEGIN
    v_claim := auth.jwt();
  EXCEPTION WHEN others THEN
    v_claim := NULL;
  END;

  IF v_claim ? 'org_id' THEN
    v_org := (v_claim->>'org_id')::uuid;
    IF EXISTS (
      SELECT 1 FROM public.org_user ou
      WHERE ou.user_id = auth.uid() AND ou.org_id = v_org AND ou.active
    ) THEN
      RETURN v_org;
    END IF;
  END IF;

  -- Fallback: first active org membership by create time
  SELECT ou.org_id
    INTO v_org
  FROM public.org_user ou
  WHERE ou.user_id = auth.uid() AND ou.active
  ORDER BY ou.created_at
  LIMIT 1;

  RETURN v_org;
END;
$func$;

-- Current user's role in current org
CREATE OR REPLACE FUNCTION public.get_current_user_role()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $func$
DECLARE
  v_role text;
BEGIN
  SELECT ou.role
    INTO v_role
    FROM public.org_user ou
   WHERE ou.user_id = auth.uid()
     AND ou.org_id = public.get_current_org_id()
     AND ou.active
   LIMIT 1;

  RETURN v_role;
END;
$func$;

-- Permission gate: 'viewer' ⊆ 'agent' ⊆ 'admin'
CREATE OR REPLACE FUNCTION public.has_permission(required_role text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $func$
DECLARE
  v_current_role text;
BEGIN
  v_current_role := public.get_current_user_role();

  RETURN (
    (required_role = 'viewer' AND v_current_role IN ('admin','agent','viewer')) OR
    (required_role = 'agent'  AND v_current_role IN ('admin','agent')) OR
    (required_role = 'admin'  AND v_current_role = 'admin')
  );
END;
$func$;

-- 3) ORG policies
DROP POLICY IF EXISTS "Users can view their own organization" ON public.org;
CREATE POLICY "Users can view their own organization" ON public.org
FOR SELECT
USING (
  id IN (SELECT org_id FROM public.org_user WHERE user_id = auth.uid() AND active)
);

DROP POLICY IF EXISTS "Admins can manage org" ON public.org;
CREATE POLICY "Admins can manage org" ON public.org
FOR ALL
USING (
  id = public.get_current_org_id() AND public.has_permission('admin')
)
WITH CHECK (
  id = public.get_current_org_id() AND public.has_permission('admin')
);

-- 4) ORG_USER policies
DROP POLICY IF EXISTS "Users can view org users in their organization" ON public.org_user;
CREATE POLICY "Users can view org users in their organization" ON public.org_user
FOR SELECT
USING (org_id = public.get_current_org_id());

DROP POLICY IF EXISTS "Admins can manage org users" ON public.org_user;
CREATE POLICY "Admins can manage org users" ON public.org_user
FOR ALL
USING (
  org_id = public.get_current_org_id() AND public.has_permission('admin')
)
WITH CHECK (
  org_id = public.get_current_org_id() AND public.has_permission('admin')
);

-- 5) FOUND_ITEM policies (incl. DELETE)
DROP POLICY IF EXISTS "Staff can view items in their org" ON public.found_item;
CREATE POLICY "Staff can view items in their org" ON public.found_item
FOR SELECT
USING (org_id = public.get_current_org_id());

DROP POLICY IF EXISTS "Admins and agents can insert items" ON public.found_item;
CREATE POLICY "Admins and agents can insert items" ON public.found_item
FOR INSERT
WITH CHECK (org_id = public.get_current_org_id() AND public.has_permission('agent'));

DROP POLICY IF EXISTS "Admins and agents can update items" ON public.found_item;
CREATE POLICY "Admins and agents can update items" ON public.found_item
FOR UPDATE
USING (org_id = public.get_current_org_id() AND public.has_permission('agent'))
WITH CHECK (org_id = public.get_current_org_id() AND public.has_permission('agent'));

DROP POLICY IF EXISTS "Admins and agents can delete items" ON public.found_item;
CREATE POLICY "Admins and agents can delete items" ON public.found_item
FOR DELETE
USING (org_id = public.get_current_org_id() AND public.has_permission('agent'));

-- 6) LOST_REPORT policies (staff access within org)
DROP POLICY IF EXISTS "Staff can view lost reports in their org" ON public.lost_report;
CREATE POLICY "Staff can view lost reports in their org" ON public.lost_report
FOR SELECT
USING (org_id = public.get_current_org_id());

DROP POLICY IF EXISTS "Admins and agents can modify lost reports" ON public.lost_report;
CREATE POLICY "Admins and agents can modify lost reports" ON public.lost_report
FOR ALL
USING (org_id = public.get_current_org_id() AND public.has_permission('agent'))
WITH CHECK (org_id = public.get_current_org_id() AND public.has_permission('agent'));

-- 7) CLAIM policies
DROP POLICY IF EXISTS "Staff can view claims in their org" ON public.claim;
CREATE POLICY "Staff can view claims in their org" ON public.claim
FOR SELECT
USING (org_id = public.get_current_org_id());

DROP POLICY IF EXISTS "Admins and agents can modify claims" ON public.claim;
CREATE POLICY "Admins and agents can modify claims" ON public.claim
FOR ALL
USING (org_id = public.get_current_org_id() AND public.has_permission('agent'))
WITH CHECK (org_id = public.get_current_org_id() AND public.has_permission('agent'));

-- 8) ORG_INVITATION table + trigger + unique idx + policies

CREATE TABLE IF NOT EXISTS public.org_invitation (
  id          uuid    PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id      uuid    NOT NULL REFERENCES public.org(id) ON DELETE CASCADE,
  email       citext  NOT NULL,
  role        text    NOT NULL CHECK (role IN ('admin','agent','viewer')),
  invited_by  uuid    REFERENCES public.org_user(id) ON DELETE SET NULL,
  token       text    NOT NULL UNIQUE,
  expires_at  timestamptz NOT NULL,
  status      text    DEFAULT 'pending' CHECK (status IN ('pending','accepted','expired','revoked')),
  created_at  timestamptz DEFAULT now(),
  updated_at  timestamptz DEFAULT now()
);

-- keep updated_at fresh
DROP TRIGGER IF EXISTS t_org_invitation_updated ON public.org_invitation;
CREATE TRIGGER t_org_invitation_updated
BEFORE UPDATE ON public.org_invitation
FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

-- prevent duplicate pending invites per (org_id, email)
CREATE UNIQUE INDEX IF NOT EXISTS ux_org_invite_org_email_pending
ON public.org_invitation (org_id, email)
WHERE status = 'pending';

-- enable RLS
DO $$ BEGIN EXECUTE 'ALTER TABLE public.org_invitation ENABLE ROW LEVEL SECURITY'; EXCEPTION WHEN others THEN NULL; END $$;

-- policies for invitations
DROP POLICY IF EXISTS "Admins can manage invitations in their org" ON public.org_invitation;
CREATE POLICY "Admins can manage invitations in their org" ON public.org_invitation
FOR ALL
USING (org_id = public.get_current_org_id() AND public.has_permission('admin'))
WITH CHECK (org_id = public.get_current_org_id() AND public.has_permission('admin'));

-- ============================================
-- Done
-- ============================================
