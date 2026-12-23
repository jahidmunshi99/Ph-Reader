//! Commands the interface can call. Each one is described in `API_REFERENCE.md`, checked against a
//! schema in `src/services/native/`, and allowed in `capabilities/default.json`.

pub mod app_info;
pub mod documents;
pub mod log_problem;
pub mod settings;
