-- The files that were opened last. Previews are small JPEG pictures of the first pages as a JSON list
-- of data URLs; a protected file never has any.
CREATE TABLE recent_files (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  file_path TEXT NOT NULL UNIQUE,
  file_name TEXT NOT NULL,
  page_count INTEGER NOT NULL,
  is_protected INTEGER NOT NULL,
  previews_json TEXT NOT NULL,
  opened_at TEXT NOT NULL
) STRICT;
