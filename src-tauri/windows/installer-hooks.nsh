; Tells Windows that PhReader opens PDF files and which icon they get. Included by the installer.
;
; Tauri's own "fileAssociations" setting is not used: it takes over .pdf without asking and shows
; the app's logo on every file. Here the user chooses the default app in Windows.
;
; There are two entries because Windows uses the first when PhReader is chosen from the
; "Open with" list, and the second when the user picked ph-reader.exe by hand.

!define PDF_ENTRY "Software\Classes\PhReader.pdf"
!define EXE_ENTRY "Software\Classes\Applications\${MAINBINARYNAME}.exe"

; Version 0.1.0 was called "Ph Reader". Windows knows an app by its name, so without this it would
; stay beside the new one. Its uninstaller is asked to run silently, which keeps the settings.
!define OLD_NAME "Ph Reader"
!define OLD_UNINSTALL_KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\${OLD_NAME}"

!macro NSIS_HOOK_PREINSTALL
  ReadRegStr $R9 SHCTX "${OLD_UNINSTALL_KEY}" "UninstallString"
  ${If} $R9 != ""
    StrCpy $R9 $R9 -1 1 ; without its quotes
    ${GetParent} $R9 $R9
    ${If} ${FileExists} "$R9\uninstall.exe"
      ; Asks before it closes the old app: the silent uninstaller would close it without a word.
      !insertmacro CheckIfAppIsRunning "$R9\${MAINBINARYNAME}.exe" "${OLD_NAME}"
      ; "_?=" lets it run where it is, so that it can be waited for. It cannot delete itself then.
      ExecWait '"$R9\uninstall.exe" /S _?=$R9'
      Delete "$R9\uninstall.exe"
      RMDir "$R9"
      SetOutPath $INSTDIR
    ${EndIf}
  ${EndIf}
!macroend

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
