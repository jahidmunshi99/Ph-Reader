# PhReader --- Troubleshooting

## General

Before reporting an issue: 1. Record the PhReader version. 2. Record
operating system and architecture. 3. Reproduce with a non-sensitive
sample PDF if possible. 4. Record steps and exact error text. 5. Check
whether the issue is specific to one PDF.

Never upload confidential documents to a public issue.

## Test Builds

A grey command says why it cannot be used now. Help (F1) explains what to
do, step by step.

If the window takes a few seconds to appear on Windows, an earlier copy
may still be closing. The app tries again by itself.

## A Second Window on Windows

A PDF that is opened while PhReader runs opens in the window that is there.
When that one does not answer for five seconds, a window of its own starts,
so that the file can still be read. Close the window that hangs in the Task
Manager.

## PDF Does Not Open

Possible causes: - File is not a valid PDF. - File is incomplete or
corrupted. - Password is required. - Unsupported PDF feature. - File
permission denied.

Report the safe error category and document characteristics, not
confidential content.

## This Form Was Made with XFA

PhReader shows only the plain pages of such a file. Ask for a version of
the form without XFA.

## A Bengali Word Is Not Found

Some programs store Bengali letters without their full text. The page
looks right, but search and copy get other letters. Try a shorter part of
the word.

## Text Is Not Selectable

The document may contain scanned page images. Choose **Recognise text** in
the list of tools to make a searchable copy.

## Recognised Text Has Errors

-   Pages must stand upright. Turn them in Organize first and save.
-   Tick the languages that are on the page, and no others.
-   Try the quality **Best**. Scans with 300 dots per inch work best.
-   Handwriting is not recognized.

## An Office File Is Not Converted

-   Office files need [LibreOffice](https://www.libreoffice.org/). If it is installed in an unusual place, choose **Show where
    it is…** and pick `LibreOffice.app` on a Mac or `soffice.exe` on Windows.
-   Files with a password cannot be converted. Save a copy without it first.
-   Pictures that a file only links to are missing in the PDF. Put them into
    the file.
-   The PDF can look different from Microsoft Office, most often because a
    font is missing on this computer.

## A Smaller File Is Not Much Smaller

PhReader packs a file more tightly but does not make its photos worse.
Files with large photos or scans stay about as large.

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

## PhReader Closed Unexpectedly

Start it again. Home lists the unsaved work with Restore. The list is empty
when nothing was changed, when the file needs a password, or when
Settings > Storage and history > Keep unsaved work is off. When the file was
changed by another program since, save the restored work as a copy.

## Update Failed

The installed version stays and keeps working.

-   **No answer from github.com:** check the internet connection. In a
    company network github.com or api.github.com can be blocked. Many
    checks from one shared address are refused for up to an hour.
-   **The signature was not correct:** download it again. If it fails again,
    do not install the file by hand; report it as a security problem
    (`SECURITY.md`).
-   **Another window is open:** close the other PhReader window first.
-   The reason is in the log; its place is under Settings > Advanced.

## macOS Installation Warning

PhReader's macOS builds are ad-hoc signed and **not notarized or
verified by Apple** (see `docs/decisions/0001-macos-signing-and-distribution.md`).
macOS will therefore warn on first launch.

1.  Verify the download's SHA-256 checksum against the release page.
2.  Open the app once; macOS shows a warning and blocks it.
3.  Open **System Settings → Privacy & Security**, find the message
    about PhReader, and choose **Open Anyway**, then confirm.
    (On macOS 15 and later, Control-click → Open no longer bypasses
    this.)

Do not disable Gatekeeper or System Integrity Protection globally. If
your Mac is managed by an organisation, its policy may prevent
installation.

## macOS Update Asks to Move the App First

macOS can run a newly downloaded app from a temporary read-only copy.
Quit PhReader, move it to the Applications folder with Finder, open it
again, and repeat the update.

## "Ph Reader" and "PhReader" Are Both on the Mac

Version 0.1.0 was called "Ph Reader", so a Mac keeps it as another app.
Move "Ph Reader" to the Trash. Settings and recent files belong to both and
stay. On Windows the installer removes the old version.

## Windows SmartScreen Warning

Until Windows code signing is in place, Windows may show a SmartScreen
warning. Verify the checksum first. PhReader supports Windows 11;
Windows 10 is not supported.

## Settings Went Back to the Defaults

A message says why. When the file was damaged, the old one is kept next
to the new one as `ph-reader.db.damaged-<time>`. Settings > Advanced shows
the folder. PDF files are never affected.

## Error Log

The log stays on this computer and is never sent. Settings > Advanced
shows where it is:

-   Windows: `%LOCALAPPDATA%\io.github.jahidmunshi99.phreader\logs`
-   macOS: `~/Library/Logs/io.github.jahidmunshi99.phreader`

`ph-reader.old.log` is the part before the current file.

## Reporting

Include version, OS, steps, expected result, actual result, and relevant
logs with personal paths and document content removed.
