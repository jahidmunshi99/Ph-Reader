# PhReader --- Database Design

## 1. Purpose

SQLite stores application metadata and preferences. PDF binary content
remains in user-selected filesystem locations by default. SQLite is
accessed only from Rust, never directly from the webview.

Annotation rule (decision D13): the saved PDF is the source of truth for
saved annotations. Unsaved work is kept in files beside the database, never
as the authoritative copy.

## Implemented

`app_settings` and `recent_files` exist today; the other tables below are
the plan. `recent_files` (migration 0002) has other columns than the plan:
`id`, `file_path`, `file_name`, `page_count`, `is_protected`,
`previews_json` (small pictures of the first pages; none for a file with
a password, or when previews are off), `opened_at` and
`is_starred` (migration 0003) and `last_page` (migration 0004; the page
where the file was left, empty when that is switched off). It keeps the last 24 files and every file
with a star. Clearing the history also removes the old data from the file. The
file is `ph-reader.db` in the app's data folder. The version of the tables
is `PRAGMA user_version`, and the changes are in `src-tauri/migrations/`.

The app starts whatever state the file is in
(`src-tauri/src/database/mod.rs`):

| File | What the app does | Notice |
|---|---|---|
| Missing | Makes a new one | none |
| Older version | Brings the tables up to date, keeps the data | none |
| Damaged | Renames it to `ph-reader.db.damaged-<time>`, makes a new one | `DATABASE_REPLACED` |
| Newer version | Does not touch it, works in memory | `DATABASE_NEWER` |
| Cannot be opened or written | Works in memory | `DATABASE_UNAVAILABLE` |

Two copies of the app can start together and share the file.

A setting that is missing or not understood gets its default; the others
are kept. What the print dialog starts with is one setting, `print`.

Unsaved work is not in the database. It is in the folder `unsaved-work`
of the app's local data folder (ADR 0017); only the setting `keepUnsaved` is
here.

## 2. Core Tables

### documents

-   `id` TEXT PRIMARY KEY
-   `file_path` TEXT NOT NULL
-   `file_name` TEXT NOT NULL
-   `file_size` INTEGER
-   `page_count` INTEGER
-   `file_hash` TEXT
-   `title` TEXT
-   `author` TEXT
-   `subject` TEXT
-   `created_at` TEXT
-   `modified_at` TEXT
-   `last_opened_at` TEXT
-   `is_favorite` INTEGER NOT NULL DEFAULT 0

### recent_files

Built; see above.

### bookmarks

-   `id` TEXT PRIMARY KEY
-   `document_id` TEXT NOT NULL
-   `title` TEXT NOT NULL
-   `page_index` INTEGER NOT NULL
-   `parent_id` TEXT
-   `sort_order` INTEGER NOT NULL

### reading_progress

Not built as a table. The page is `last_page` in `recent_files`.

-   `document_id` TEXT PRIMARY KEY
-   `page_index` INTEGER NOT NULL
-   `scroll_position` REAL
-   `zoom_level` REAL
-   `updated_at` TEXT NOT NULL

### collections

-   `id` TEXT PRIMARY KEY
-   `name` TEXT NOT NULL
-   `created_at` TEXT NOT NULL

### collection_items

-   `collection_id` TEXT NOT NULL
-   `document_id` TEXT NOT NULL
-   PRIMARY KEY (`collection_id`, `document_id`)

### tags

-   `id` TEXT PRIMARY KEY
-   `name` TEXT NOT NULL UNIQUE

### document_tags

-   `document_id` TEXT NOT NULL
-   `tag_id` TEXT NOT NULL
-   PRIMARY KEY (`document_id`, `tag_id`)

### annotations

Not built. Unsaved work is kept in files instead (ADR 0017).

-   `id` TEXT PRIMARY KEY
-   `document_id` TEXT NOT NULL
-   `page_index` INTEGER NOT NULL
-   `annotation_type` TEXT NOT NULL
-   `payload_json` TEXT NOT NULL
-   `created_at` TEXT NOT NULL
-   `updated_at` TEXT NOT NULL

### editing_sessions

Not built, for the same reason.

-   `id` TEXT PRIMARY KEY
-   `document_id` TEXT NOT NULL
-   `working_path` TEXT
-   `status` TEXT NOT NULL
-   `started_at` TEXT NOT NULL
-   `updated_at` TEXT NOT NULL

### document_versions

-   `id` TEXT PRIMARY KEY
-   `document_id` TEXT NOT NULL
-   `snapshot_path` TEXT NOT NULL
-   `file_hash` TEXT
-   `created_at` TEXT NOT NULL
-   `description` TEXT

### app_settings

-   `key` TEXT PRIMARY KEY
-   `value_json` TEXT NOT NULL
-   `updated_at` TEXT NOT NULL

The key `officeProgram` holds the place of LibreOffice when the person
showed it. It is not a part of the settings that the interface gets.

### batch_jobs

-   `id` TEXT PRIMARY KEY
-   `job_type` TEXT NOT NULL
-   `status` TEXT NOT NULL
-   `input_json` TEXT NOT NULL
-   `result_json` TEXT
-   `error_message` TEXT
-   `created_at` TEXT NOT NULL
-   `updated_at` TEXT NOT NULL

### update_history

Not built as a table. The row `updates` in the settings holds, as JSON, when
GitHub was asked, what was found, and the last 20 versions that ran on this
computer with the time of their first start.

## 3. SQL Example

``` sql
CREATE TABLE IF NOT EXISTS documents (
  id TEXT PRIMARY KEY,
  file_path TEXT NOT NULL,
  file_name TEXT NOT NULL,
  file_size INTEGER,
  page_count INTEGER,
  file_hash TEXT,
  title TEXT,
  author TEXT,
  subject TEXT,
  created_at TEXT,
  modified_at TEXT,
  last_opened_at TEXT,
  is_favorite INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_documents_last_opened
ON documents(last_opened_at);

CREATE INDEX IF NOT EXISTS idx_documents_file_path
ON documents(file_path);
```

## 4. Rules

-   Use migrations for every schema change.
-   Enable foreign keys.
-   Use transactions for multi-step changes.
-   Store timestamps consistently in UTC ISO 8601.
-   Validate JSON payloads at application boundaries.
-   Avoid storing passwords or private signing keys.
-   Avoid storing full PDFs in SQLite.
-   Handle moved, renamed, and deleted source files. Prefer content-hash
    identity with a path history over identity by path alone (to be
    designed with recent files in Phase 2).
-   Define retention and cleanup for snapshots and OCR caches.
-   Back up the database before destructive migrations.
-   Do not store sensitive document text in logs.
