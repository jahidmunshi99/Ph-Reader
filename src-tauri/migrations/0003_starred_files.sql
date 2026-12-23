-- Files the person marked with a star. They stay on the list however many others are opened.
ALTER TABLE recent_files ADD COLUMN is_starred INTEGER NOT NULL DEFAULT 0;
