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
