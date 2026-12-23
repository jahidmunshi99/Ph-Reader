; Tells Windows that Ph Reader opens PDF files and which icon they get. Included by the installer.
;
; Tauri's own "fileAssociations" setting is not used: it takes over .pdf without asking and shows
; the app's logo on every file. Here the user chooses the default app in Windows.
;
; There are two entries because Windows uses the first when Ph Reader is chosen from the
; "Open with" list, and the second when the user picked ph-reader.exe by hand.

!define PDF_ENTRY "Software\Classes\PhReader.pdf"
!define EXE_ENTRY "Software\Classes\Applications\${MAINBINARYNAME}.exe"

!macro WRITE_PDF_ENTRY KEY
  WriteRegStr SHCTX "${KEY}\DefaultIcon" "" "$INSTDIR\pdf-file.ico"
  WriteRegStr SHCTX "${KEY}\shell\open\command" "" "$\"$INSTDIR\${MAINBINARYNAME}.exe$\" $\"%1$\""
!macroend

; SHCNE_ASSOCCHANGED: Explorer reads the icons again.
!macro REFRESH_FILE_ICONS
  System::Call "shell32::SHChangeNotify(i 0x08000000, i 0x1000, p 0, p 0)"
!macroend

!macro NSIS_HOOK_POSTINSTALL
  WriteRegStr SHCTX "${PDF_ENTRY}" "" "PDF document"
  !insertmacro WRITE_PDF_ENTRY "${PDF_ENTRY}"
  WriteRegStr SHCTX "${EXE_ENTRY}" "FriendlyAppName" "${PRODUCTNAME}"
  WriteRegStr SHCTX "${EXE_ENTRY}\SupportedTypes" ".pdf" ""
  !insertmacro WRITE_PDF_ENTRY "${EXE_ENTRY}"
  WriteRegStr SHCTX "Software\Classes\.pdf\OpenWithProgids" "PhReader.pdf" ""
  !insertmacro REFRESH_FILE_ICONS
!macroend

!macro NSIS_HOOK_POSTUNINSTALL
  DeleteRegValue SHCTX "Software\Classes\.pdf\OpenWithProgids" "PhReader.pdf"
  DeleteRegKey SHCTX "${PDF_ENTRY}"
  DeleteRegKey SHCTX "${EXE_ENTRY}"
  !insertmacro REFRESH_FILE_ICONS
!macroend
