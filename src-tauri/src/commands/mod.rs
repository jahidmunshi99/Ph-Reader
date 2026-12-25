//! Commands the interface can call. Each one is described in `API_REFERENCE.md`, checked against a
//! schema in `src/services/native/`, and allowed in `capabilities/default.json`.

pub mod app_info;
pub mod attachments;
pub mod conversion;
pub mod documents;
pub mod links;
pub mod log_problem;
pub mod marks;
pub mod new_files;
pub mod pictures;
pub mod printing;
pub mod properties;
pub mod recent;
pub mod recognition;
pub mod recovery;
pub mod settings;
pub mod signatures;
pub mod updates;
