; Tells Windows that PhReader opens PDF files and which icon they get. Included by the installer.
;
; Tauri's own "fileAssociations" setting is not used: it takes over .pdf without asking and shows
; the app's logo on every file. Here the user chooses the default app in Windows.
;
; There are two entries because Windows uses the first when PhReader is chosen from the
; "Open with" list, and the second when the user picked ph-reader.exe by hand. In the second case
; Windows 10 can also make an entry of its own, "pdf_auto_file", with the path of the program and no
; icon. That one is only touched when it opens PDF files with ph-reader.exe.

!define PDF_ENTRY "Software\Classes\PhReader.pdf"
!define EXE_ENTRY "Software\Classes\Applications\${MAINBINARYNAME}.exe"
!define AUTO_ENTRY "Software\Classes\pdf_auto_file"
!define AUTO_COMMAND_END "\${MAINBINARYNAME}.exe$\" $\"%1$\""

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
      ; Windows, or a virus scanner, can hold a file for a moment. The uninstaller tries only once, so
      ; what it had to leave is deleted here.
      ${For} $R8 1 20
        Delete "$R9\uninstall.exe"
        Delete "$R9\${MAINBINARYNAME}.exe"
        Delete "$R9\pdf-file.ico"
        RMDir "$R9"
        ${IfNot} ${FileExists} "$R9\*.*"
          ${ExitFor}
        ${EndIf}
        Sleep 250
      ${Next}
      SetOutPath $INSTDIR
    ${EndIf}
  ${EndIf}
!macroend

!macro WRITE_PDF_ENTRY KEY
  WriteRegStr SHCTX "${KEY}\DefaultIcon" "" "$INSTDIR\pdf-file.ico"
  WriteRegStr SHCTX "${KEY}\shell\open\command" "" "$\"$INSTDIR\${MAINBINARYNAME}.exe$\" $\"%1$\""
!macroend

; Puts 1 into $R9 when Windows' own entry opens PDF files with our program, from any folder.
!macro IS_AUTO_ENTRY_OURS
  ReadRegStr $R8 SHCTX "${AUTO_ENTRY}\shell\open\command" ""
  StrLen $R9 "${AUTO_COMMAND_END}"
  StrCpy $R8 $R8 "" -$R9
  ${If} $R8 == "${AUTO_COMMAND_END}"
    StrCpy $R9 1
  ${Else}
    StrCpy $R9 0
  ${EndIf}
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
  ; Also gives it the new path when the app has moved, or a double-click would open nothing.
  !insertmacro IS_AUTO_ENTRY_OURS
  ${If} $R9 = 1
    !insertmacro WRITE_PDF_ENTRY "${AUTO_ENTRY}"
  ${EndIf}
  !insertmacro REFRESH_FILE_ICONS
!macroend

!macro NSIS_HOOK_POSTUNINSTALL
  DeleteRegValue SHCTX "Software\Classes\.pdf\OpenWithProgids" "PhReader.pdf"
  DeleteRegKey SHCTX "${PDF_ENTRY}"
  DeleteRegKey SHCTX "${EXE_ENTRY}"
  !insertmacro IS_AUTO_ENTRY_OURS
  ${If} $R9 = 1
    DeleteRegKey SHCTX "${AUTO_ENTRY}\DefaultIcon" ; The rest was made by Windows.
  ${EndIf}
  !insertmacro REFRESH_FILE_ICONS
!macroend
