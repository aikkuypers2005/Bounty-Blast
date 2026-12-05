; Inno Setup 6 script for Bounty Blast (Processing 4 Windows port)

#ifndef ExportDir
  #define ExportDir "C:\Users\Aik Kuypers\.gemini\antigravity\scratch\BountyBlast-Windows"
#endif

#ifndef OutputDir
  #define OutputDir "C:\Users\Aik Kuypers\.gemini\antigravity\scratch\bounty-blast\release"
#endif

[Setup]
AppId={{817115A0-8162-418B-81DB-2B2E76706A6C}
AppName=Bounty Blast
AppVersion=1.0.0
AppVerName=Bounty Blast 1.0.0
AppPublisher=Aik Kuypers
DefaultDirName={localappdata}\Programs\Bounty Blast
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
PrivilegesRequiredOverridesAllowed=dialog commandline
LicenseFile=..\LICENSE
SetupIconFile=icon.ico
UninstallDisplayIcon={app}\icon.ico
UninstallDisplayName=Bounty Blast
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir={#OutputDir}
OutputBaseFilename=BountyBlast-Setup-1.0.0

[Languages]
Name: "en"; MessagesFile: "compiler:Default.isl"
Name: "nl"; MessagesFile: "compiler:Languages\Dutch.isl"

[CustomMessages]
en.PlayNow=Play Bounty Blast now
nl.PlayNow=Bounty Blast nu spelen

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"

[Files]
Source: "{#ExportDir}\BountyBlast.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "icon.ico"; DestDir: "{app}"; Flags: ignoreversion
; data: JSON definitions, procedural SFX table (sfx.json), Corncob WAV loop + CC BY 4.0 credit,
; Press Start 2P font + OFL.txt, icon.png, and the 6 arena backdrops in data\bg\
Source: "{#ExportDir}\data\*"; DestDir: "{app}\data"; Flags: ignoreversion recursesubdirs createallsubdirs
; lib: BountyBlast.jar, Processing core, and jamepad.jar (controllers)
Source: "{#ExportDir}\lib\*"; DestDir: "{app}\lib"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "{#ExportDir}\java\*"; DestDir: "{app}\java"; Excludes: "jmods\*,src.zip,ct.sym"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{autoprograms}\Bounty Blast"; Filename: "{app}\BountyBlast.exe"; WorkingDir: "{app}"; IconFilename: "{app}\icon.ico"
Name: "{autodesktop}\Bounty Blast"; Filename: "{app}\BountyBlast.exe"; WorkingDir: "{app}"; IconFilename: "{app}\icon.ico"; Tasks: desktopicon

[Run]
Filename: "{app}\BountyBlast.exe"; WorkingDir: "{app}"; Description: "{cm:PlayNow}"; Flags: nowait postinstall skipifsilent
