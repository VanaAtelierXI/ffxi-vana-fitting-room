Option Explicit
Dim shell, fso, folder, pythonw, command
Set shell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
folder = fso.GetParentFolderName(WScript.ScriptFullName)
pythonw = shell.ExpandEnvironmentStrings("%LOCALAPPDATA%") & "\Programs\Python\Python312\pythonw.exe"
If fso.FileExists(pythonw) Then
  command = Chr(34) & pythonw & Chr(34)
Else
  command = "pyw -3"
End If
command = command & " " & Chr(34) & folder & "\launcher.pyw" & Chr(34)
shell.Run command, 0, False
