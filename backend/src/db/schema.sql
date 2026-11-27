-- Schema da Catraca. Aplicado diretamente via "pg" no startup (db:push), sem engine nativo —
-- ver docs/decisoes/sem-prisma.md para o porquê de não usar um ORM com engine binário aqui.

CREATE TABLE IF NOT EXISTS users (
  id text PRIMARY KEY,
  name text NOT NULL,
  email text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  role text NOT NULL CHECK (role IN ('PARTICIPANT', 'ORGANIZER')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS events (
  id text PRIMARY KEY,
  organizer_id text NOT NULL REFERENCES users(id),
  name text NOT NULL,
  starts_at timestamptz NOT NULL,
  location text NOT NULL,
  capacity integer NOT NULL CHECK (capacity >= 1),
  price_cents integer NOT NULL CHECK (price_cents > 0),
  status text NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'PUBLISHED', 'CANCELLED')),
  cancelled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS events_organizer_id_idx ON events(organizer_id);
CREATE INDEX IF NOT EXISTS events_status_idx ON events(status);

CREATE TABLE IF NOT EXISTS tickets (
  id text PRIMARY KEY,
  event_id text NOT NULL REFERENCES events(id),
  code text NOT NULL UNIQUE,
  buyer_email text NOT NULL,
  participant_id text REFERENCES users(id),
  price_cents_at_purchase integer NOT NULL,
  card_last4 text NOT NULL,
  status text NOT NULL DEFAULT 'PENDING'
    CHECK (status IN ('PENDING', 'CONFIRMED', 'DECLINED', 'CANCELLED', 'REFUNDED')),
  channel text NOT NULL CHECK (channel IN ('WEB', 'PARTNER')),
  checked_in boolean NOT NULL DEFAULT false,
  checked_in_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS tickets_event_id_idx ON tickets(event_id);
CREATE INDEX IF NOT EXISTS tickets_participant_id_idx ON tickets(participant_id);
CREATE INDEX IF NOT EXISTS tickets_status_idx ON tickets(status);
