-- ReliefGrid Module 1: Core PostgreSQL + PostGIS + pgvector Schema
-- Target: PostgreSQL 16+ with PostGIS and pgvector extensions

CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Roles & Users (Admin & Auth module)
CREATE TYPE user_role AS ENUM (
    'citizen',
    'volunteer',
    'ngo_manager',
    'coordinator',
    'admin'
);

CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    role user_role NOT NULL,
    full_name TEXT NOT NULL,
    phone_encrypted BYTEA,
    email TEXT UNIQUE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Geographic Zones & Silent-Zone Tracking (Command Center)
CREATE TABLE zones (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    population_estimate INTEGER NOT NULL DEFAULT 0,
    flood_risk_score DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    expected_reports_per_hour DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    is_silent_flagged BOOLEAN NOT NULL DEFAULT FALSE,
    boundary GEOMETRY(MULTIPOLYGON, 4326) NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_zones_boundary ON zones USING GIST (boundary);

-- 3. Intake Service: Raw Reports & Media
CREATE TYPE intake_channel AS ENUM ('pwa', 'sms', 'whatsapp');
CREATE TYPE media_kind AS ENUM ('text', 'voice', 'photo');

CREATE TABLE reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    channel intake_channel NOT NULL,
    media_kind media_kind NOT NULL DEFAULT 'text',
    raw_text TEXT,
    media_object_key TEXT,
    language_hint TEXT,
    location GEOGRAPHY(POINT, 4326),
    location_confidence DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    consent_granted BOOLEAN NOT NULL DEFAULT FALSE,
    reporter_user_id UUID REFERENCES users(id),
    received_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_reports_location ON reports USING GIST (location);

-- 4. Triage Service: Deduplicated Clusters & Structured Needs
CREATE TYPE need_urgency AS ENUM ('low', 'medium', 'high', 'critical');
CREATE TYPE verification_status AS ENUM ('auto_verified', 'human_verify_queue', 'held', 'rejected');

CREATE TABLE need_clusters (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    zone_id UUID REFERENCES zones(id),
    centroid GEOGRAPHY(POINT, 4326) NOT NULL,
    confirmation_count INTEGER NOT NULL DEFAULT 1,
    credibility_score DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    verification verification_status NOT NULL DEFAULT 'human_verify_queue',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_need_clusters_centroid ON need_clusters USING GIST (centroid);

CREATE TABLE needs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    report_id UUID NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
    cluster_id UUID REFERENCES need_clusters(id),
    need_type TEXT NOT NULL,
    headcount INTEGER NOT NULL DEFAULT 1,
    vulnerable_groups TEXT[] NOT NULL DEFAULT '{}',
    urgency need_urgency NOT NULL DEFAULT 'medium',
    deadline_at TIMESTAMPTZ,
    embedding vector(384),
    is_resolved BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Resource Registry: Warehouses, Stock, Vehicles, Volunteers
CREATE TABLE warehouses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    manager_user_id UUID REFERENCES users(id),
    location GEOGRAPHY(POINT, 4326) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE stock_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    warehouse_id UUID NOT NULL REFERENCES warehouses(id) ON DELETE CASCADE,
    item_type TEXT NOT NULL,
    quantity INTEGER NOT NULL CHECK (quantity >= 0),
    unit TEXT NOT NULL DEFAULT 'units',
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (warehouse_id, item_type)
);

CREATE TABLE vehicles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    warehouse_id UUID REFERENCES warehouses(id),
    vehicle_type TEXT NOT NULL, -- truck, boat, van, drone
    capacity INTEGER NOT NULL CHECK (capacity > 0),
    is_available BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE volunteers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    skills TEXT[] NOT NULL DEFAULT '{}', -- medic, boat, driver, scout
    is_available BOOLEAN NOT NULL DEFAULT TRUE,
    current_location GEOGRAPHY(POINT, 4326),
    shift_ends_at TIMESTAMPTZ
);

-- 6. Optimization & Dispatch Engine
CREATE TYPE task_status AS ENUM (
    'proposed',
    'notified',
    'accepted',
    'declined',
    'en_route',
    'delivered',
    'closed',
    'escalated'
);

CREATE TABLE dispatch_plans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    strategy TEXT NOT NULL DEFAULT 'reliefgrid_ortools',
    objective_value DOUBLE PRECISION,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE tasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    plan_id UUID REFERENCES dispatch_plans(id),
    cluster_id UUID NOT NULL REFERENCES need_clusters(id),
    warehouse_id UUID REFERENCES warehouses(id),
    volunteer_id UUID REFERENCES volunteers(id),
    vehicle_id UUID REFERENCES vehicles(id),
    status task_status NOT NULL DEFAULT 'proposed',
    response_deadline_at TIMESTAMPTZ,
    confirmed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Append-Only Audit Log (Admin & Audit)
CREATE TABLE audit_events (
    id BIGSERIAL PRIMARY KEY,
    actor_user_id UUID REFERENCES users(id),
    actor_role user_role,
    module TEXT NOT NULL,
    action TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id TEXT NOT NULL,
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_events_created_at ON audit_events (created_at DESC);
