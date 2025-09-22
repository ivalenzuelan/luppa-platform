-- =============================================
-- 0) Extensions & Helpers
-- =============================================

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "citext";
CREATE EXTENSION IF NOT EXISTS "vector";

-- Updated_at trigger function
CREATE OR REPLACE FUNCTION public.tg_set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- =============================================
-- 1) Core Auth & Organization Model
-- =============================================

-- Organizations table
CREATE TABLE IF NOT EXISTS public.org (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Organization users (staff)
CREATE TABLE IF NOT EXISTS public.org_user (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES public.org(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    email CITEXT NOT NULL,
    name TEXT,
    role TEXT NOT NULL CHECK (role IN ('admin','agent','viewer')),
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(org_id, user_id)
);

-- End-user profiles (public reporters)
CREATE TABLE IF NOT EXISTS public.end_user_profile (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES public.org(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    locale TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(org_id, user_id)
);

-- Indexes for core tables
CREATE INDEX IF NOT EXISTS idx_org_user_org_id ON public.org_user(org_id);
CREATE INDEX IF NOT EXISTS idx_org_user_user_id ON public.org_user(user_id);
CREATE INDEX IF NOT EXISTS idx_org_user_active ON public.org_user(active);
CREATE INDEX IF NOT EXISTS idx_end_user_profile_org_id ON public.end_user_profile(org_id);
CREATE INDEX IF NOT EXISTS idx_end_user_profile_user_id ON public.end_user_profile(user_id);

-- Triggers for updated_at
CREATE TRIGGER trigger_org_updated_at 
    BEFORE UPDATE ON public.org 
    FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

CREATE TRIGGER trigger_org_user_updated_at 
    BEFORE UPDATE ON public.org_user 
    FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

CREATE TRIGGER trigger_end_user_profile_updated_at 
    BEFORE UPDATE ON public.end_user_profile 
    FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

-- =============================================
-- 2) Storage Locations & Inventory (Found Items)
-- =============================================

-- Storage locations hierarchy
CREATE TABLE IF NOT EXISTS public.storage_location (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES public.org(id) ON DELETE CASCADE,
    code TEXT NOT NULL,
    display_name TEXT NOT NULL,
    parent_id UUID REFERENCES public.storage_location(id) ON DELETE SET NULL,
    kind TEXT NOT NULL CHECK (kind IN ('site','desk','bin','locker')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(org_id, code)
);

-- Item status enumeration
CREATE TYPE public.item_status AS ENUM ('stored','claimed','disposed','transferred');

-- Found items table
CREATE TABLE IF NOT EXISTS public.found_item (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES public.org(id) ON DELETE CASCADE,
    storage_id UUID REFERENCES public.storage_location(id) ON DELETE SET NULL,
    category TEXT NOT NULL,
    brand TEXT,
    model TEXT,
    color_primary TEXT,
    serial_hash BYTEA,
    textual_desc TEXT,
    found_at_ts TIMESTAMPTZ NOT NULL,
    found_at_place TEXT,
    status public.item_status NOT NULL DEFAULT 'stored',
    cluster_id UUID, -- For grouping similar items
    attributes JSONB NOT NULL DEFAULT '{}'::JSONB,
    created_by UUID REFERENCES public.org_user(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Found item media attachments
CREATE TABLE IF NOT EXISTS public.found_item_media (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    item_id UUID NOT NULL REFERENCES public.found_item(id) ON DELETE CASCADE,
    kind TEXT NOT NULL CHECK (kind IN ('photo','doc')),
    url TEXT NOT NULL,
    width INT,
    height INT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Found item embeddings for AI similarity search
CREATE TABLE IF NOT EXISTS public.found_item_embedding (
    item_id UUID PRIMARY KEY REFERENCES public.found_item(id) ON DELETE CASCADE,
    text_vec VECTOR(768),
    image_vec VECTOR(768),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for inventory tables
CREATE INDEX IF NOT EXISTS idx_storage_location_org_id ON public.storage_location(org_id);
CREATE INDEX IF NOT EXISTS idx_storage_location_parent_id ON public.storage_location(parent_id);
CREATE INDEX IF NOT EXISTS idx_found_item_org_id ON public.found_item(org_id);
CREATE INDEX IF NOT EXISTS idx_found_item_category ON public.found_item(org_id, category);
CREATE INDEX IF NOT EXISTS idx_found_item_status ON public.found_item(org_id, status);
CREATE INDEX IF NOT EXISTS idx_found_item_storage_id ON public.found_item(storage_id);
CREATE INDEX IF NOT EXISTS idx_found_item_found_at_ts ON public.found_item(found_at_ts);
CREATE INDEX IF NOT EXISTS idx_found_item_attributes ON public.found_item USING GIN (attributes);
CREATE INDEX IF NOT EXISTS idx_found_item_media_item_id ON public.found_item_media(item_id);
CREATE INDEX IF NOT EXISTS idx_found_item_embedding_text ON public.found_item_embedding USING IVFFLAT (text_vec vector_cosine_ops) WITH (lists = 100);
CREATE INDEX IF NOT EXISTS idx_found_item_embedding_image ON public.found_item_embedding USING IVFFLAT (image_vec vector_cosine_ops) WITH (lists = 100);

-- Triggers for updated_at
CREATE TRIGGER trigger_storage_location_updated_at 
    BEFORE UPDATE ON public.storage_location 
    FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

CREATE TRIGGER trigger_found_item_updated_at 
    BEFORE UPDATE ON public.found_item 
    FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

CREATE TRIGGER trigger_found_item_embedding_updated_at 
    BEFORE UPDATE ON public.found_item_embedding 
    FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

-- =============================================
-- 3) Lost Reports & Embeddings
-- =============================================

-- Report status enumeration
CREATE TYPE public.report_status AS ENUM ('open','matched','closed','withdrawn');

-- Lost reports table
CREATE TABLE IF NOT EXISTS public.lost_report (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES public.org(id) ON DELETE CASCADE,
    end_user_id UUID REFERENCES public.end_user_profile(id) ON DELETE SET NULL,
    category TEXT NOT NULL,
    brand TEXT,
    model TEXT,
    color_primary TEXT,
    textual_desc TEXT,
    lost_from_ts TIMESTAMPTZ,
    lost_to_ts TIMESTAMPTZ,
    lost_place TEXT,
    status public.report_status NOT NULL DEFAULT 'open',
    attributes JSONB NOT NULL DEFAULT '{}'::JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Lost report media attachments
CREATE TABLE IF NOT EXISTS public.lost_report_media (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    report_id UUID NOT NULL REFERENCES public.lost_report(id) ON DELETE CASCADE,
    kind TEXT NOT NULL CHECK (kind IN ('photo','doc')),
    url TEXT NOT NULL,
    width INT,
    height INT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Lost report embeddings for AI similarity search
CREATE TABLE IF NOT EXISTS public.lost_report_embedding (
    report_id UUID PRIMARY KEY REFERENCES public.lost_report(id) ON DELETE CASCADE,
    text_vec VECTOR(768),
    image_vec VECTOR(768),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for lost reports
CREATE INDEX IF NOT EXISTS idx_lost_report_org_id ON public.lost_report(org_id);
CREATE INDEX IF NOT EXISTS idx_lost_report_category ON public.lost_report(org_id, category);
CREATE INDEX IF NOT EXISTS idx_lost_report_status ON public.lost_report(org_id, status);
CREATE INDEX IF NOT EXISTS idx_lost_report_end_user_id ON public.lost_report(end_user_id);
CREATE INDEX IF NOT EXISTS idx_lost_report_created_at ON public.lost_report(created_at);
CREATE INDEX IF NOT EXISTS idx_lost_report_attributes ON public.lost_report USING GIN (attributes);
CREATE INDEX IF NOT EXISTS idx_lost_report_media_report_id ON public.lost_report_media(report_id);
CREATE INDEX IF NOT EXISTS idx_lost_report_embedding_text ON public.lost_report_embedding USING IVFFLAT (text_vec vector_cosine_ops) WITH (lists = 100);
CREATE INDEX IF NOT EXISTS idx_lost_report_embedding_image ON public.lost_report_embedding USING IVFFLAT (image_vec vector_cosine_ops) WITH (lists = 100);

-- Triggers for updated_at
CREATE TRIGGER trigger_lost_report_updated_at 
    BEFORE UPDATE ON public.lost_report 
    FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

CREATE TRIGGER trigger_lost_report_embedding_updated_at 
    BEFORE UPDATE ON public.lost_report_embedding 
    FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

-- =============================================
-- 4) Matching & Conversations
-- =============================================

-- Decision type enumeration
CREATE TYPE public.decision_type AS ENUM ('FOUND','NOT_FOUND','ESCALATE_HUMAN');

-- Conversations table
CREATE TABLE IF NOT EXISTS public.conversation (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES public.org(id) ON DELETE CASCADE,
    lost_report_id UUID REFERENCES public.lost_report(id) ON DELETE SET NULL,
    locale TEXT DEFAULT 'en',
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    closed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Messages in conversations
CREATE TABLE IF NOT EXISTS public.message (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id UUID NOT NULL REFERENCES public.conversation(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('user','system','finder_agent','reductor_agent')),
    content TEXT,
    payload JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Questions asked in conversations
CREATE TABLE IF NOT EXISTS public.question (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id UUID NOT NULL REFERENCES public.conversation(id) ON DELETE CASCADE,
    asks_about TEXT NOT NULL,
    text TEXT NOT NULL,
    options JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Answers to questions
CREATE TABLE IF NOT EXISTS public.answer (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id UUID NOT NULL REFERENCES public.conversation(id) ON DELETE CASCADE,
    question_id UUID NOT NULL REFERENCES public.question(id) ON DELETE CASCADE,
    value_text TEXT,
    value_json JSONB,
    confidence REAL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Match candidates between lost reports and found items
CREATE TABLE IF NOT EXISTS public.match_candidate (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES public.org(id) ON DELETE CASCADE,
    conversation_id UUID NOT NULL REFERENCES public.conversation(id) ON DELETE CASCADE,
    lost_report_id UUID NOT NULL REFERENCES public.lost_report(id) ON DELETE CASCADE,
    found_item_id UUID NOT NULL REFERENCES public.found_item(id) ON DELETE CASCADE,
    score REAL NOT NULL,
    state TEXT NOT NULL CHECK (state IN ('active','ruled_out','selected')),
    rationale JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (conversation_id, found_item_id)
);

-- Agent runs for AI processing
CREATE TABLE IF NOT EXISTS public.agent_run (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES public.org(id) ON DELETE CASCADE,
    conversation_id UUID REFERENCES public.conversation(id) ON DELETE SET NULL,
    kind TEXT NOT NULL CHECK (kind IN ('extractor','reductor')),
    input JSONB,
    output JSONB,
    duration_ms INT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Final decisions made in conversations
CREATE TABLE IF NOT EXISTS public.decision (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id UUID NOT NULL REFERENCES public.conversation(id) ON DELETE CASCADE,
    type public.decision_type NOT NULL,
    item_id UUID REFERENCES public.found_item(id) ON DELETE SET NULL,
    reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for matching & conversations
CREATE INDEX IF NOT EXISTS idx_conversation_org_id ON public.conversation(org_id);
CREATE INDEX IF NOT EXISTS idx_conversation_lost_report_id ON public.conversation(lost_report_id);
CREATE INDEX IF NOT EXISTS idx_conversation_started_at ON public.conversation(started_at);
CREATE INDEX IF NOT EXISTS idx_message_conversation_id ON public.message(conversation_id);
CREATE INDEX IF NOT EXISTS idx_message_created_at ON public.message(conversation_id, created_at);
CREATE INDEX IF NOT EXISTS idx_question_conversation_id ON public.question(conversation_id);
CREATE INDEX IF NOT EXISTS idx_answer_conversation_id ON public.answer(conversation_id);
CREATE INDEX IF NOT EXISTS idx_answer_question_id ON public.answer(question_id);
CREATE INDEX IF NOT EXISTS idx_match_candidate_org_id ON public.match_candidate(org_id);
CREATE INDEX IF NOT EXISTS idx_match_candidate_conversation_id ON public.match_candidate(conversation_id);
CREATE INDEX IF NOT EXISTS idx_match_candidate_score ON public.match_candidate(org_id, score DESC);
CREATE INDEX IF NOT EXISTS idx_match_candidate_found_item_id ON public.match_candidate(found_item_id);
CREATE INDEX IF NOT EXISTS idx_agent_run_org_id ON public.agent_run(org_id);
CREATE INDEX IF NOT EXISTS idx_agent_run_conversation_id ON public.agent_run(conversation_id);
CREATE INDEX IF NOT EXISTS idx_decision_conversation_id ON public.decision(conversation_id);

-- Triggers for updated_at
CREATE TRIGGER trigger_conversation_updated_at 
    BEFORE UPDATE ON public.conversation 
    FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

CREATE TRIGGER trigger_match_candidate_updated_at 
    BEFORE UPDATE ON public.match_candidate 
    FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

-- =============================================
-- 5) Claims & Audit Logging
-- =============================================

-- Claim status enumeration
CREATE TYPE public.claim_status AS ENUM ('pending','approved','rejected','fulfilled');

-- Claims table
CREATE TABLE IF NOT EXISTS public.claim (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES public.org(id) ON DELETE CASCADE,
    conversation_id UUID NOT NULL REFERENCES public.conversation(id) ON DELETE CASCADE,
    lost_report_id UUID NOT NULL REFERENCES public.lost_report(id) ON DELETE CASCADE,
    found_item_id UUID NOT NULL REFERENCES public.found_item(id) ON DELETE CASCADE,
    status public.claim_status NOT NULL DEFAULT 'pending',
    verifier_id UUID REFERENCES public.org_user(id),
    verified_at TIMESTAMPTZ,
    handoff_notes TEXT,
    handoff_photo TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (lost_report_id, found_item_id)
);

-- Event logging for audit trail
CREATE TABLE IF NOT EXISTS public.event_log (
    id BIGSERIAL PRIMARY KEY,
    org_id UUID NOT NULL REFERENCES public.org(id) ON DELETE CASCADE,
    actor_kind TEXT NOT NULL CHECK (actor_kind IN ('system','org_user','end_user','agent')),
    actor_id UUID,
    event_type TEXT NOT NULL,
    ref_table TEXT,
    ref_id UUID,
    details JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for claims & audit
CREATE INDEX IF NOT EXISTS idx_claim_org_id ON public.claim(org_id);
CREATE INDEX IF NOT EXISTS idx_claim_status ON public.claim(org_id, status);
CREATE INDEX IF NOT EXISTS idx_claim_conversation_id ON public.claim(conversation_id);
CREATE INDEX IF NOT EXISTS idx_claim_lost_report_id ON public.claim(lost_report_id);
CREATE INDEX IF NOT EXISTS idx_claim_found_item_id ON public.claim(found_item_id);
CREATE INDEX IF NOT EXISTS idx_event_log_org_id ON public.event_log(org_id);
CREATE INDEX IF NOT EXISTS idx_event_log_created_at ON public.event_log(created_at);
CREATE INDEX IF NOT EXISTS idx_event_log_ref ON public.event_log(ref_table, ref_id);

CREATE TRIGGER trigger_claim_updated_at 
    BEFORE UPDATE ON public.claim 
    FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

-- =============================================
-- 6) Row Level Security (RLS) Policies
-- =============================================

-- Enable RLS on all tables
ALTER TABLE public.org ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.org_user ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.end_user_profile ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.storage_location ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.found_item ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.found_item_media ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.found_item_embedding ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lost_report ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lost_report_media ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lost_report_embedding ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.message ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.answer ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_candidate ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_run ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.decision ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.claim ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_log ENABLE ROW LEVEL SECURITY;

-- Organization policies
CREATE POLICY org_select_policy ON public.org
    FOR SELECT USING (EXISTS (
        SELECT 1 FROM public.org_user 
        WHERE org_id = id AND user_id = auth.uid() AND active
    ));

CREATE POLICY org_admin_policy ON public.org
    FOR ALL USING (EXISTS (
        SELECT 1 FROM public.org_user 
        WHERE org_id = id AND user_id = auth.uid() AND active AND role = 'admin'
    ));

-- Org user policies
CREATE POLICY org_user_select_policy ON public.org_user
    FOR SELECT USING (EXISTS (
        SELECT 1 FROM public.org_user me
        WHERE me.org_id = org_user.org_id AND me.user_id = auth.uid() AND me.active
    ));

CREATE POLICY org_user_admin_policy ON public.org_user
    FOR ALL USING (EXISTS (
        SELECT 1 FROM public.org_user me
        WHERE me.org_id = org_user.org_id AND me.user_id = auth.uid() AND me.active AND me.role = 'admin'
    ));

-- End user profile policies
CREATE POLICY end_user_profile_select_policy ON public.end_user_profile
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY end_user_profile_modify_policy ON public.end_user_profile
    FOR ALL USING (auth.uid() = user_id);

-- Storage location policies
CREATE POLICY storage_location_policy ON public.storage_location
    FOR ALL USING (EXISTS (
        SELECT 1 FROM public.org_user 
        WHERE org_id = storage_location.org_id AND user_id = auth.uid() AND active
    ));

-- Found item policies
CREATE POLICY found_item_select_policy ON public.found_item
    FOR SELECT USING (EXISTS (
        SELECT 1 FROM public.org_user 
        WHERE org_id = found_item.org_id AND user_id = auth.uid() AND active
    ));

CREATE POLICY found_item_modify_policy ON public.found_item
    FOR ALL USING (EXISTS (
        SELECT 1 FROM public.org_user 
        WHERE org_id = found_item.org_id AND user_id = auth.uid() AND active AND role IN ('admin', 'agent')
    ));

-- Found item media policies
CREATE POLICY found_item_media_select_policy ON public.found_item_media
    FOR SELECT USING (EXISTS (
        SELECT 1 FROM public.found_item fi
        JOIN public.org_user ou ON ou.org_id = fi.org_id
        WHERE fi.id = found_item_media.item_id AND ou.user_id = auth.uid() AND ou.active
    ));

CREATE POLICY found_item_media_modify_policy ON public.found_item_media
    FOR ALL USING (EXISTS (
        SELECT 1 FROM public.found_item fi
        JOIN public.org_user ou ON ou.org_id = fi.org_id
        WHERE fi.id = found_item_media.item_id AND ou.user_id = auth.uid() AND ou.active AND ou.role IN ('admin', 'agent')
    ));

-- Found item embedding policies
CREATE POLICY found_item_embedding_policy ON public.found_item_embedding
    FOR ALL USING (EXISTS (
        SELECT 1 FROM public.found_item fi
        JOIN public.org_user ou ON ou.org_id = fi.org_id
        WHERE fi.id = found_item_embedding.item_id AND ou.user_id = auth.uid() AND ou.active
    ));

-- Lost report policies (end users)
CREATE POLICY lost_report_end_user_select ON public.lost_report
    FOR SELECT USING (EXISTS (
        SELECT 1 FROM public.end_user_profile eup
        WHERE eup.id = lost_report.end_user_id AND eup.user_id = auth.uid()
    ));

CREATE POLICY lost_report_end_user_insert ON public.lost_report
    FOR INSERT WITH CHECK (EXISTS (
        SELECT 1 FROM public.end_user_profile eup
        WHERE eup.id = lost_report.end_user_id AND eup.user_id = auth.uid()
    ));

CREATE POLICY lost_report_end_user_update ON public.lost_report
    FOR UPDATE USING (EXISTS (
        SELECT 1 FROM public.end_user_profile eup
        WHERE eup.id = lost_report.end_user_id AND eup.user_id = auth.uid()
    ));

-- Lost report policies (staff)
CREATE POLICY lost_report_staff_select ON public.lost_report
    FOR SELECT USING (EXISTS (
        SELECT 1 FROM public.org_user 
        WHERE org_id = lost_report.org_id AND user_id = auth.uid() AND active
    ));

CREATE POLICY lost_report_staff_modify ON public.lost_report
    FOR ALL USING (EXISTS (
        SELECT 1 FROM public.org_user 
        WHERE org_id = lost_report.org_id AND user_id = auth.uid() AND active AND role IN ('admin', 'agent')
    ));

-- Lost report media policies
CREATE POLICY lost_report_media_select ON public.lost_report_media
    FOR SELECT USING (EXISTS (
        SELECT 1 FROM public.lost_report lr
        LEFT JOIN public.end_user_profile eup ON eup.id = lr.end_user_id
        LEFT JOIN public.org_user ou ON ou.org_id = lr.org_id
        WHERE lr.id = lost_report_media.report_id 
          AND (eup.user_id = auth.uid() OR (ou.user_id = auth.uid() AND ou.active))
    ));

CREATE POLICY lost_report_media_modify ON public.lost_report_media
    FOR ALL USING (EXISTS (
        SELECT 1 FROM public.lost_report lr
        JOIN public.org_user ou ON ou.org_id = lr.org_id
        WHERE lr.id = lost_report_media.report_id 
          AND ou.user_id = auth.uid() AND ou.active AND ou.role IN ('admin', 'agent')
    ));

-- Lost report embedding policies
CREATE POLICY lost_report_embedding_policy ON public.lost_report_embedding
    FOR ALL USING (EXISTS (
        SELECT 1 FROM public.lost_report lr
        JOIN public.org_user ou ON ou.org_id = lr.org_id
        WHERE lr.id = lost_report_embedding.report_id AND ou.user_id = auth.uid() AND ou.active
    ));

-- Conversation policies
CREATE POLICY conversation_staff_policy ON public.conversation
    FOR ALL USING (EXISTS (
        SELECT 1 FROM public.org_user 
        WHERE org_id = conversation.org_id AND user_id = auth.uid() AND active
    ));

CREATE POLICY conversation_end_user_policy ON public.conversation
    FOR SELECT USING (EXISTS (
        SELECT 1 FROM public.lost_report lr
        JOIN public.end_user_profile eup ON eup.id = lr.end_user_id
        WHERE lr.id = conversation.lost_report_id AND eup.user_id = auth.uid()
    ));

-- Message, Question, Answer policies (inherit from conversation)
CREATE POLICY message_policy ON public.message
    FOR ALL USING (EXISTS (
        SELECT 1 FROM public.conversation c
        WHERE c.id = message.conversation_id AND (
            EXISTS (SELECT 1 FROM public.org_user WHERE org_id = c.org_id AND user_id = auth.uid() AND active)
            OR EXISTS (
                SELECT 1 FROM public.lost_report lr 
                JOIN public.end_user_profile eup ON eup.id = lr.end_user_id
                WHERE lr.id = c.lost_report_id AND eup.user_id = auth.uid()
            )
        )
    ));

CREATE POLICY question_policy ON public.question
    FOR ALL USING (EXISTS (
        SELECT 1 FROM public.conversation c
        WHERE c.id = question.conversation_id AND (
            EXISTS (SELECT 1 FROM public.org_user WHERE org_id = c.org_id AND user_id = auth.uid() AND active)
            OR EXISTS (
                SELECT 1 FROM public.lost_report lr 
                JOIN public.end_user_profile eup ON eup.id = lr.end_user_id
                WHERE lr.id = c.lost_report_id AND eup.user_id = auth.uid()
            )
        )
    ));

CREATE POLICY answer_policy ON public.answer
    FOR ALL USING (EXISTS (
        SELECT 1 FROM public.conversation c
        WHERE c.id = answer.conversation_id AND (
            EXISTS (SELECT 1 FROM public.org_user WHERE org_id = c.org_id AND user_id = auth.uid() AND active)
            OR EXISTS (
                SELECT 1 FROM public.lost_report lr 
                JOIN public.end_user_profile eup ON eup.id = lr.end_user_id
                WHERE lr.id = c.lost_report_id AND eup.user_id = auth.uid()
            )
        )
    ));

-- Match candidate, agent run, decision policies (staff only)
CREATE POLICY match_candidate_policy ON public.match_candidate
    FOR ALL USING (EXISTS (
        SELECT 1 FROM public.org_user 
        WHERE org_id = match_candidate.org_id AND user_id = auth.uid() AND active
    ));

CREATE POLICY agent_run_policy ON public.agent_run
    FOR ALL USING (EXISTS (
        SELECT 1 FROM public.org_user 
        WHERE org_id = agent_run.org_id AND user_id = auth.uid() AND active
    ));

CREATE POLICY decision_policy ON public.decision
    FOR ALL USING (EXISTS (
        SELECT 1 FROM public.conversation c
        JOIN public.org_user ou ON ou.org_id = c.org_id
        WHERE c.id = decision.conversation_id AND ou.user_id = auth.uid() AND ou.active
    ));

-- Claim policies
CREATE POLICY claim_policy ON public.claim
    FOR ALL USING (EXISTS (
        SELECT 1 FROM public.org_user 
        WHERE org_id = claim.org_id AND user_id = auth.uid() AND active
    ));

-- Event log policies
CREATE POLICY event_log_policy ON public.event_log
    FOR SELECT USING (EXISTS (
        SELECT 1 FROM public.org_user 
        WHERE org_id = event_log.org_id AND user_id = auth.uid() AND active
    ));

-- =============================================
-- 7) Storage Buckets & Policies
-- =============================================

-- Create buckets if we have permission; otherwise this will no-op in most cases.
-- (Safe to keep; if not permitted, it will error. Wrap in DO block to skip errors.)
DO $$
BEGIN
  -- Try to create buckets; ignore errors if lacking perms
  BEGIN
    PERFORM storage.create_bucket('found-media', false);
  EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'Skipping create_bucket(found-media): %', SQLERRM;
  END;

  BEGIN
    PERFORM storage.create_bucket('report-media', false);
  EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'Skipping create_bucket(report-media): %', SQLERRM;
  END;

  BEGIN
    PERFORM storage.create_bucket('claims', false);
  EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'Skipping create_bucket(claims): %', SQLERRM;
  END;
END$$;

-- Only create RLS policies on storage.objects if CURRENT_USER owns the table.
DO $$
DECLARE
  _owner text;
  _is_owner boolean;
BEGIN
  SELECT pg_get_userbyid(c.relowner)
    INTO _owner
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'storage' AND c.relname = 'objects';

  _is_owner := (_owner = current_user);

  IF _is_owner THEN
    -- Enable RLS (idempotent)
    BEGIN
      EXECUTE 'ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY';
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'Skipping ENABLE RLS on storage.objects: %', SQLERRM;
    END;

    -- Drop-then-create policies idempotently
    BEGIN
      EXECUTE 'DROP POLICY IF EXISTS found_media_select ON storage.objects';
      EXECUTE $SQL$
        CREATE POLICY found_media_select ON storage.objects
          FOR SELECT USING (
            bucket_id = 'found-media' AND EXISTS (
              SELECT 1 FROM public.org_user ou
              WHERE ou.user_id = auth.uid() AND ou.active
                AND (storage.foldername(name))[2]::uuid = ou.org_id
            )
          )
      $SQL$;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'Skipping found_media_select: %', SQLERRM;
    END;

    BEGIN
      EXECUTE 'DROP POLICY IF EXISTS found_media_insert ON storage.objects';
      EXECUTE $SQL$
        CREATE POLICY found_media_insert ON storage.objects
          FOR INSERT WITH CHECK (
            bucket_id = 'found-media' AND EXISTS (
              SELECT 1 FROM public.org_user ou
              WHERE ou.user_id = auth.uid() AND ou.active AND ou.role IN ('admin','agent')
            )
          )
      $SQL$;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'Skipping found_media_insert: %', SQLERRM;
    END;

    BEGIN
      EXECUTE 'DROP POLICY IF EXISTS found_media_update ON storage.objects';
      EXECUTE $SQL$
        CREATE POLICY found_media_update ON storage.objects
          FOR UPDATE USING (
            bucket_id = 'found-media' AND EXISTS (
              SELECT 1 FROM public.org_user ou
              WHERE ou.user_id = auth.uid() AND ou.active AND ou.role IN ('admin','agent')
            )
          )
      $SQL$;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'Skipping found_media_update: %', SQLERRM;
    END;

    -- REPORT-MEDIA select/insert
    BEGIN
      EXECUTE 'DROP POLICY IF EXISTS report_media_select ON storage.objects';
      EXECUTE $SQL$
        CREATE POLICY report_media_select ON storage.objects
          FOR SELECT USING (
            bucket_id = 'report-media' AND (
              EXISTS (
                SELECT 1 FROM public.org_user ou
                WHERE ou.user_id = auth.uid() AND ou.active
                  AND (storage.foldername(name))[2]::uuid = ou.org_id
              )
              OR EXISTS (
                SELECT 1 FROM public.lost_report lr
                JOIN public.end_user_profile eup ON eup.id = lr.end_user_id
                WHERE eup.user_id = auth.uid()
                  AND lr.id = (storage.foldername(name))[4]::uuid
              )
            )
          )
      $SQL$;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'Skipping report_media_select: %', SQLERRM;
    END;

    BEGIN
      EXECUTE 'DROP POLICY IF EXISTS report_media_insert ON storage.objects';
      EXECUTE $SQL$
        CREATE POLICY report_media_insert ON storage.objects
          FOR INSERT WITH CHECK (
            bucket_id = 'report-media' AND (
              EXISTS (
                SELECT 1 FROM public.org_user ou
                WHERE ou.user_id = auth.uid() AND ou.active AND ou.role IN ('admin','agent')
              )
              OR EXISTS (
                SELECT 1 FROM public.end_user_profile eup
                WHERE eup.user_id = auth.uid()
                  AND eup.org_id = (storage.foldername(name))[2]::uuid
              )
            )
          )
      $SQL$;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'Skipping report_media_insert: %', SQLERRM;
    END;

    -- CLAIMS (staff-only example)
    BEGIN
      EXECUTE 'DROP POLICY IF EXISTS claims_storage_policy ON storage.objects';
      EXECUTE $SQL$
        CREATE POLICY claims_storage_policy ON storage.objects
          FOR ALL USING (
            bucket_id = 'claims' AND EXISTS (
              SELECT 1 FROM public.org_user ou
              WHERE ou.user_id = auth.uid() AND ou.active
            )
          )
      $SQL$;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'Skipping claims_storage_policy: %', SQLERRM;
    END;

  ELSE
    RAISE NOTICE 'Skipping storage.objects policies: current user % is not the owner (%)', current_user, COALESCE(_owner, 'unknown');
  END IF;
END$$;

-- =============================================
-- 8) Helper Functions & RPCs
-- =============================================

-- Signed URL generator with org validation
CREATE OR REPLACE FUNCTION public.sign_org_file(
    p_bucket TEXT,
    p_path TEXT,
    p_expires_in INT DEFAULT 3600
) RETURNS TEXT
SECURITY DEFINER
AS $$
DECLARE
    v_org_id UUID;
    v_url TEXT;
BEGIN
    -- Extract org_id from path: org/{org_id}/...
    v_org_id := (regexp_match(p_path, 'org/([^/]+)/'))[1]::uuid;
    
    -- Verify requester has access to this org
    IF NOT EXISTS (
        SELECT 1 FROM public.org_user 
        WHERE org_id = v_org_id AND user_id = auth.uid() AND active
    ) THEN
        RAISE EXCEPTION 'Access denied: not a member of the organization';
    END IF;
    
    -- Generate signed URL
    SELECT storage.sign_url(p_bucket, p_path, p_expires_in) INTO v_url;
    RETURN v_url;
END;
$$ LANGUAGE plpgsql;

-- Create lost report function for end users
CREATE OR REPLACE FUNCTION public.create_lost_report(
    p_org_slug TEXT,
    p_category TEXT,
    p_textual_desc TEXT,
    p_brand TEXT DEFAULT NULL,
    p_model TEXT DEFAULT NULL,
    p_color_primary TEXT DEFAULT NULL,
    p_lost_from_ts TIMESTAMPTZ DEFAULT NULL,
    p_lost_to_ts TIMESTAMPTZ DEFAULT NULL,
    p_lost_place TEXT DEFAULT NULL
) RETURNS UUID
SECURITY DEFINER
AS $$
DECLARE
    v_org_id UUID;
    v_end_user_profile_id UUID;
    v_report_id UUID;
BEGIN
    -- Get org ID from slug
    SELECT id INTO v_org_id FROM public.org WHERE slug = p_org_slug;
    IF v_org_id IS NULL THEN
        RAISE EXCEPTION 'Organization not found';
    END IF;
    
    -- Get or create end user profile
    INSERT INTO public.end_user_profile (org_id, user_id, locale)
    VALUES (v_org_id, auth.uid(), 'en')
    ON CONFLICT (org_id, user_id) DO UPDATE SET updated_at = NOW()
    RETURNING id INTO v_end_user_profile_id;
    
    -- Create lost report
    INSERT INTO public.lost_report (
        org_id, end_user_id, category, textual_desc, brand, model, color_primary,
        lost_from_ts, lost_to_ts, lost_place
    ) VALUES (
        v_org_id, v_end_user_profile_id, p_category, p_textual_desc, p_brand, p_model, p_color_primary,
        p_lost_from_ts, p_lost_to_ts, p_lost_place
    ) RETURNING id INTO v_report_id;
    
    -- Log event
    INSERT INTO public.event_log (org_id, actor_kind, actor_id, event_type, ref_table, ref_id, details)
    VALUES (v_org_id, 'end_user', auth.uid(), 'lost_report_created', 'lost_report', v_report_id, 
            json_build_object('category', p_category));
    
    RETURN v_report_id;
END;
$$ LANGUAGE plpgsql;

-- AI similarity search function
CREATE OR REPLACE FUNCTION public.search_similar_items(
    p_report_id UUID,
    p_limit INT DEFAULT 50
) RETURNS TABLE(
    found_item_id UUID,
    category TEXT,
    brand TEXT,
    model TEXT,
    color_primary TEXT,
    found_at_ts TIMESTAMPTZ,
    similarity_score FLOAT
)
SECURITY DEFINER
AS $$
BEGIN
    RETURN QUERY
    WITH report_data AS (
        SELECT lr.*, lre.text_vec, lre.image_vec
        FROM public.lost_report lr
        LEFT JOIN public.lost_report_embedding lre ON lre.report_id = lr.id
        WHERE lr.id = p_report_id
    )
    SELECT 
        fi.id,
        fi.category,
        fi.brand,
        fi.model,
        fi.color_primary,
        fi.found_at_ts,
        (0.6 * (1 - (rd.text_vec <=> fie.text_vec)) + 
         0.4 * (1 - (rd.image_vec <=> fie.image_vec))) AS similarity_score
    FROM report_data rd
    JOIN public.found_item fi ON fi.org_id = rd.org_id AND fi.status = 'stored'
    JOIN public.found_item_embedding fie ON fie.item_id = fi.id
    WHERE (rd.category IS NULL OR fi.category = rd.category)
      AND (rd.lost_from_ts IS NULL OR fi.found_at_ts >= rd.lost_from_ts - INTERVAL '7 days')
      AND (rd.lost_to_ts IS NULL OR fi.found_at_ts <= rd.lost_to_ts + INTERVAL '7 days')
    ORDER BY similarity_score DESC
    LIMIT p_limit;
END;
$$ LANGUAGE plpgsql;

-- =============================================
-- 9) Default Data (Optional)
-- =============================================

-- Insert a default organization for testing (optional)
INSERT INTO public.org (id, slug, name) VALUES 
    ('00000000-0000-0000-0000-000000000001', 'demo', 'Demo Organization')
ON CONFLICT (slug) DO NOTHING;

-- =============================================
-- 10) Final Setup Commands
-- =============================================

-- Grant necessary permissions
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO anon, authenticated;

-- Enable realtime for specific tables (if using Supabase Realtime)
ALTER PUBLICATION supabase_realtime ADD TABLE public.conversation;
ALTER PUBLICATION supabase_realtime ADD TABLE public.message;
ALTER PUBLICATION supabase_realtime ADD TABLE public.match_candidate;

-- Create comments for documentation
COMMENT ON SCHEMA public IS 'Luppa Lost & Found Management System';
COMMENT ON TABLE public.org IS 'Organizations using the Luppa system';
COMMENT ON TABLE public.found_item IS 'Items found and stored by organizations';
COMMENT ON TABLE public.lost_report IS 'Reports of lost items filed by end users';

-- =============================================
-- Deployment Complete!
-- =============================================