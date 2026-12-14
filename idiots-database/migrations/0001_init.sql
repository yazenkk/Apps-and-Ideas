CREATE TABLE sessions (
  id               TEXT PRIMARY KEY,
  kind             TEXT NOT NULL CHECK (kind IN ('solo', 'group')),
  name             TEXT,                          -- nickname, groups only; deleted after 90 quiet days
  owner_hash       TEXT NOT NULL,                 -- SHA-256 of the creator's token
  rev              INTEGER NOT NULL DEFAULT 0,    -- goes up on every change, so polling can skip work
  raters           INTEGER NOT NULL DEFAULT 0,    -- in groups, excludes "This is me"
  sum_red          REAL NOT NULL DEFAULT 0,
  sum_yellow       REAL NOT NULL DEFAULT 0,
  sum_green        REAL NOT NULL DEFAULT 0,
  sum_blue         REAL NOT NULL DEFAULT 0,
  emails_sent      INTEGER NOT NULL DEFAULT 0,
  created_at       TEXT NOT NULL DEFAULT (datetime('now')),
  last_response_at TEXT
);

CREATE TABLE responses (
  id          INTEGER PRIMARY KEY,
  session_id  TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  voter_hash  TEXT NOT NULL,                      -- SHA-256 of a random per-browser token
  relation    TEXT CHECK (relation IN ('self', 'partner', 'family', 'friend', 'coworker', 'other')),
  words       TEXT NOT NULL,                      -- JSON array of word IDs (see src/data/words.ts)
  seed        INTEGER NOT NULL,                   -- reproduces the order the words were shown in
  red         REAL NOT NULL,
  yellow      REAL NOT NULL,
  green       REAL NOT NULL,
  blue        REAL NOT NULL,
  duration_ms INTEGER,
  country     TEXT,
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (session_id, voter_hash)
);

-- Only one person per group can be "This is me".
CREATE UNIQUE INDEX one_self_per_session ON responses(session_id) WHERE relation = 'self';

-- Deliberately has no link to sessions, and stores the day only.
CREATE TABLE subscribers (
  email        TEXT PRIMARY KEY,
  token        TEXT NOT NULL UNIQUE,              -- used in confirm and unsubscribe links
  confirmed    INTEGER NOT NULL DEFAULT 0,
  created_on   TEXT NOT NULL DEFAULT (date('now'))
);
