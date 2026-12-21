# Ph Reader --- Troubleshooting

## General

Before reporting an issue: 1. Record the Ph Reader version. 2. Record
operating system and architecture. 3. Reproduce with a non-sensitive
sample PDF if possible. 4. Record steps and exact error text. 5. Check
whether the issue is specific to one PDF.

Never upload confidential documents to a public issue.

## PDF Does Not Open

Possible causes: - File is not a valid PDF. - File is incomplete or
corrupted. - Password is required. - Unsupported PDF feature. - File
permission denied.

Report the safe error category and document characteristics, not
confidential content.

## Text Is Not Selectable

The document may contain scanned page images. Run OCR to create a
searchable text layer if supported.

## Editing Looks Different After Saving

Possible causes: - Font is not embedded or unavailable. - The operation
is an overlay rather than native text-object editing. - The PDF contains
unsupported structures. - The engine changed unsupported content.

Preserve the original and report the operation and output comparison.

## Save Failed

-   Check available disk space.
-   Check destination permissions.
-   Check whether another application has locked the file.
-   Do not delete the source or temporary recovery file until the issue
    is understood.

## Update Failed

-   Verify network access.
-   Check release availability.
-   Confirm the artifact is intended for the current platform and
    architecture.
-   Check signature verification result.
-   Do not bypass signature verification.

## macOS Installation Warning

Public macOS distribution should use appropriate code signing and
notarization. Do not instruct users to disable system security
protections as a routine installation method.

## Reporting

Include version, OS, steps, expected result, actual result, and relevant
logs with personal paths and document content removed.
