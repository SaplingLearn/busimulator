-- npm run reports:schema   (may run again: it changes nothing that is there)
CREATE TABLE IF NOT EXISTS reports (
  id TEXT PRIMARY KEY,        -- one event; a stop that goes on is sent again under the same id
  at INTEGER NOT NULL,        -- ms, by the server's clock
  visit TEXT,                 -- one opening of the page, by chance; nothing leads from one visit to the next
  kind TEXT NOT NULL, what TEXT, alike TEXT NOT NULL,
  ms INTEGER, over INTEGER,   -- how long it stood, whether it went on
  version TEXT, browser TEXT, system TEXT, gpu TEXT, quality TEXT, fps REAL,
  playing INTEGER, stage TEXT, percent TEXT, mode TEXT, place TEXT, x INTEGER, z INTEGER, hour REAL,
  bot INTEGER, more TEXT      -- JSON: steps, stack, screen ...
);
CREATE INDEX IF NOT EXISTS reports_at ON reports (at);
CREATE INDEX IF NOT EXISTS reports_alike ON reports (alike, at);
CREATE TABLE IF NOT EXISTS days (day TEXT PRIMARY KEY, n INTEGER NOT NULL);

-- Who plays (kind "here", every two minutes while the game is in sight). No number leads from one visit to the next: whether somebody was counted today, this month or ever before,
-- their own browser remembers and says. So a day's players are the visits with first_day = 1.
CREATE TABLE IF NOT EXISTS visits (
  visit TEXT PRIMARY KEY, began INTEGER NOT NULL, seen INTEGER NOT NULL, -- ms, the server's clock
  day TEXT NOT NULL,                                                     -- of began, in Boston: 2027-01-31
  first_day INTEGER, first_month INTEGER, first_ever INTEGER,
  playing INTEGER,                                                       -- came further than the menu
  version TEXT, browser TEXT, system TEXT, chip TEXT, quality TEXT, bot INTEGER
);
CREATE INDEX IF NOT EXISTS visits_day ON visits (day);
CREATE INDEX IF NOT EXISTS visits_seen ON visits (seen);
-- What stays of a day when its visits are thrown away after 90 days (robots are not counted)
CREATE TABLE IF NOT EXISTS daily (day TEXT PRIMARY KEY, visits INTEGER, players INTEGER, month_firsts INTEGER, new_players INTEGER, played INTEGER, minutes INTEGER);
-- What somebody wrote in "Report a bug" (kind "bug")
CREATE TABLE IF NOT EXISTS bugs (
  id TEXT PRIMARY KEY, at INTEGER NOT NULL, visit TEXT, what TEXT NOT NULL,
  reach TEXT,                                                            -- how to answer them, only if they wrote it
  state TEXT NOT NULL DEFAULT 'new',                                     -- new, seen, fixed
  version TEXT, browser TEXT, system TEXT, gpu TEXT, quality TEXT, fps REAL, mode TEXT, place TEXT, x INTEGER, z INTEGER, hour REAL, bot INTEGER, more TEXT
);
CREATE INDEX IF NOT EXISTS bugs_at ON bugs (at);
-- Crash groups somebody has dealt with: reports that came later than that open them again
CREATE TABLE IF NOT EXISTS dealt (alike TEXT PRIMARY KEY, at INTEGER NOT NULL, state TEXT NOT NULL);
