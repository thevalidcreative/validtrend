-- Version 2. Only adds columns and tables; nothing is dropped.
ALTER TABLE trends
  ADD COLUMN IF NOT EXISTS platform TEXT NOT NULL DEFAULT 'tiktok',
  ADD COLUMN IF NOT EXISTS niche TEXT,
  ADD COLUMN IF NOT EXISTS countries TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS commercial_use TEXT NOT NULL DEFAULT 'unknown',
  ADD COLUMN IF NOT EXISTS moderation TEXT NOT NULL DEFAULT 'approved'
    CHECK (moderation IN ('pending', 'approved', 'rejected', 'hidden')),
  ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'community'
    CHECK (source IN ('community', 'wikipedia', 'youtube')),
  ADD COLUMN IF NOT EXISTS external_id TEXT,
  ADD COLUMN IF NOT EXISTS url_key TEXT,
  ADD COLUMN IF NOT EXISTS source_rank INTEGER,
  ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS visitor_id UUID,
  ADD COLUMN IF NOT EXISTS spotted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS score INTEGER,
  ADD COLUMN IF NOT EXISTS score_parts JSONB NOT NULL DEFAULT '[]',
  ADD COLUMN IF NOT EXISTS trend_status TEXT NOT NULL DEFAULT 'new'
    CHECK (trend_status IN ('new', 'rising', 'peaking', 'steady', 'fading')),
  ADD COLUMN IF NOT EXISTS search TSVECTOR
    GENERATED ALWAYS AS (to_tsvector('simple', title || ' ' || COALESCE(description, ''))) STORED;

UPDATE trends SET spotted_at = created_at, updated_at = created_at WHERE created_at IS NOT NULL;

-- Version 1 checked nothing. Anything it let through that is not a known type
-- with a web link goes back to the review queue. It is kept, not deleted.
UPDATE trends SET moderation = 'pending'
WHERE type NOT IN ('sound', 'video', 'hashtag', 'topic')
   OR url IS NULL OR url !~* '^https?://';

CREATE UNIQUE INDEX trends_external ON trends (source, external_id) WHERE external_id IS NOT NULL;
CREATE UNIQUE INDEX trends_url_key ON trends (url_key)
  WHERE url_key IS NOT NULL AND moderation IN ('pending', 'approved');
CREATE INDEX trends_listing ON trends (moderation, score DESC NULLS LAST, spotted_at DESC);
CREATE INDEX trends_search ON trends USING GIN (search);
CREATE INDEX trends_tags ON trends USING GIN (tags);

CREATE TABLE trend_points (
  trend_id INTEGER NOT NULL REFERENCES trends(id) ON DELETE CASCADE,
  day DATE NOT NULL,
  value INTEGER NOT NULL,
  PRIMARY KEY (trend_id, day)
);

CREATE TABLE votes (
  trend_id INTEGER NOT NULL REFERENCES trends(id) ON DELETE CASCADE,
  visitor_id UUID NOT NULL,
  value SMALLINT NOT NULL CHECK (value IN (-1, 1)),
  ip_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (trend_id, visitor_id)
);
CREATE INDEX votes_ip ON votes (trend_id, ip_hash);

CREATE TABLE saves (
  visitor_id UUID NOT NULL,
  trend_id INTEGER NOT NULL REFERENCES trends(id) ON DELETE CASCADE,
  saved_status TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (visitor_id, trend_id)
);

CREATE TABLE collections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visitor_id UUID NOT NULL,
  name TEXT NOT NULL,
  shared BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX collections_visitor ON collections (visitor_id);

CREATE TABLE collection_items (
  collection_id UUID NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
  trend_id INTEGER NOT NULL REFERENCES trends(id) ON DELETE CASCADE,
  added_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (collection_id, trend_id)
);

CREATE TABLE comments (
  id SERIAL PRIMARY KEY,
  trend_id INTEGER NOT NULL REFERENCES trends(id) ON DELETE CASCADE,
  visitor_id UUID NOT NULL,
  ip_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  body TEXT NOT NULL,
  hidden BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX comments_trend ON comments (trend_id, created_at);

CREATE TABLE reports (
  id SERIAL PRIMARY KEY,
  target_type TEXT NOT NULL CHECK (target_type IN ('trend', 'comment')),
  target_id INTEGER NOT NULL,
  visitor_id UUID NOT NULL,
  ip_hash TEXT NOT NULL,
  reason TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ,
  UNIQUE (target_type, target_id, visitor_id)
);

-- People who signed up under version 1 never confirmed, so they are kept but
-- get no email until they confirm.
ALTER TABLE subscribers
  ADD COLUMN IF NOT EXISTS confirmed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS unsubscribed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS confirm_hash TEXT,
  ADD COLUMN IF NOT EXISTS confirm_sent_at TIMESTAMPTZ;

CREATE TABLE digest_sends (
  subscriber_id INTEGER NOT NULL REFERENCES subscribers(id) ON DELETE CASCADE,
  week DATE NOT NULL,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (subscriber_id, week)
);

CREATE TABLE source_runs (
  id SERIAL PRIMARY KEY,
  source TEXT NOT NULL,
  ok BOOLEAN NOT NULL,
  items INTEGER NOT NULL DEFAULT 0,
  message TEXT,
  finished_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE moderation_log (
  id SERIAL PRIMARY KEY,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
