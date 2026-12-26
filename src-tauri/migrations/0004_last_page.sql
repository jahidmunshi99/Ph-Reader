-- The page that a recent file was left at, from 1; nothing until the person has gone to one.
ALTER TABLE recent_files ADD COLUMN last_page INTEGER;
