# Ph Reader --- API and Native Command Reference

## 1. Purpose

This document defines the policy and template for frontend-to-native
interfaces. Update it with actual command names and schemas as they are
implemented. Do not treat proposed examples as implemented APIs.

## 2. Command Design Rules

-   Commands must have one clear responsibility.
-   Describe inputs and outputs with JSDoc on the JavaScript side
    (JavaScript only, no TypeScript) and validate them at runtime with
    a schema before sending.
-   Validate every argument in Rust.
-   Return structured results.
-   Use stable error codes.
-   Avoid passing large binary data through JSON IPC when file paths or
    streaming alternatives are safer.
-   Apply permission checks.
-   Document side effects and cancellation behavior.

## 3. Proposed Command Groups

### Document

-   Open document metadata
-   Inspect document capabilities
-   Close document resources
-   Read page metadata

### Filesystem

-   Select file
-   Select output destination
-   Validate path access
-   Create safe temporary working copy
-   Commit verified output

### PDF Operations

-   Merge documents
-   Split document
-   Extract pages
-   Insert pages
-   Rotate pages
-   Delete pages
-   Export page images

### OCR

-   Start OCR job
-   Read OCR progress
-   Cancel OCR job
-   Retrieve OCR result

### Database

-   Save reading progress
-   List recent files
-   Manage favorites
-   Manage collections

### Helper processes

-   PDFium, qpdf, and Tesseract helpers use a versioned
    request/response protocol, documented here once defined.

### Updates

-   Read and change automatic update-check consent
-   Check for updates
-   Retrieve release information
-   Install verified update

## 4. Command Documentation Template

For every implemented command document:

-   Name
-   Description
-   Input schema
-   Output schema
-   Required permissions
-   Validation
-   Side effects
-   Error codes
-   Cancellation behavior
-   Example invocation
-   Unit/integration test references
-   Platform differences

## 5. Error Model

Use stable categories such as: - `INVALID_INPUT` - `PERMISSION_DENIED` -
`FILE_NOT_FOUND` - `UNSUPPORTED_PDF_FEATURE` - `PASSWORD_REQUIRED` -
`ENGINE_ERROR` - `OUTPUT_VALIDATION_FAILED` - `DISK_FULL` -
`CANCELLED` - `UPDATE_SIGNATURE_INVALID`

Do not expose stack traces or sensitive paths in user-facing messages.
Keep detailed diagnostics in privacy-safe local logs.
