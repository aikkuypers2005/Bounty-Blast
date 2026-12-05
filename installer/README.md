# Windows Installer (Inno Setup 6)

This folder contains the Inno Setup 6 script `BountyBlast.iss` and multi-resolution icon `icon.ico` (16x16, 32x32, 48x48, 256x256). Together with the exported Processing 4 sketch (`BountyBlast-Windows`), they build `release\BountyBlast-Setup-1.0.0.exe`.

## Sketch & Assets

The Processing 4 (Java mode) sketch lives in `processing\BountyBlast\`:
- `BountyBlast.pde` — Main 60 Hz loop, local-only menus (`LOCAL PLAY`, `CONTROLS & CREDITS`, `SOUND: ON/OFF`, `QUIT`), lobby, and crisp aspect-fit scaling from the 480x270 pixel canvas to a resizable 960x540 window.
- `Sim.pde` — Deterministic simulation ported bit-for-bit from `src\sim.js` (double precision + unsigned 32-bit LCG).
- `Draw.pde`, `Sprites.pde`, `Fx.pde`, `Text.pde` — Pixel-exact 480x270 renderer with built-in 5x7 `FONT5` (including `g/p/q/y` descenders) and 8x supersampled `PressStart2P-Regular.ttf`.
- `Audio.pde` + `LineOpener.java` — `javax.sound.sampled` mixer thread streaming `data\corncob.wav` (CC BY 4.0) and procedural SFX synthesized sample-for-sample from `data\sfx.json`.
- `Input.pde` — 4 keyboard layouts (`kb1`..`kb4`) + up to 4 controllers via `code\jamepad.jar`.
- `Test.pde` — Headless `test`, `shots <dir>`, `sheets <dir>` modes (zero window/audio opened) and real-window `autoplay <dir>` verification.

## How to Rebuild

Run these commands from `C:\Users\Aik Kuypers\.gemini\antigravity\scratch\bounty-blast`.

### 1. Verify Sketch (Headless Determinism & SFX Checksum)

```powershell
$app = "C:\Program Files\Processing\app"
$java = "$app\resources\jdk\bin\java.exe"
$cp = "$app\*;$app\resources\core\library\*;$app\resources\modes\java\mode\*;$app\resources\modes\java\application\launch4j\launch4j.jar;$app\resources\modes\java\application\launch4j\lib\xstream.jar"
& $java "-Dcompose.application.resources.dir=$app\resources" "-Dprocessing.version=4.4.10" -cp $cp processing.mode.java.Commander `
  --sketch="$PWD\processing\BountyBlast" `
  --output="C:\Users\Aik Kuypers\.gemini\antigravity\scratch\bounty-blast-pde-build" `
  --force --run test
```

All four `FP ...` lines must match `node tools\fingerprint.js` and `SFXSUM ...` must match `node tools\sfx_sum.js` bit-for-bit.

### 2. Export Windows 64-bit Application

```powershell
& $java "-Dcompose.application.resources.dir=$app\resources" "-Dprocessing.version=4.4.10" -cp $cp processing.mode.java.Commander `
  --sketch="$PWD\processing\BountyBlast" `
  --output="C:\Users\Aik Kuypers\.gemini\antigravity\scratch\BountyBlast-Windows" `
  --force --variant=windows-amd64 --export
```

### 3. Embed `installer\icon.ico` into `BountyBlast.exe` via Launch4j

```powershell
$l4jDir = "C:\Program Files\Processing\app\resources\modes\java\application\launch4j"
$expDir = "C:\Users\Aik Kuypers\.gemini\antigravity\scratch\BountyBlast-Windows"
$icoPath = "$PWD\installer\icon.ico"
$jars = Get-ChildItem "$expDir\lib\*.jar" | Sort-Object Name | ForEach-Object { "    <cp>%EXEDIR%\lib\$($_.Name)</cp>" }
$xml = @"
<launch4jConfig>
  <headerType>gui</headerType>
  <dontWrapJar>true</dontWrapJar>
  <chdir>.</chdir>
  <downloadUrl>https://adoptium.net/</downloadUrl>
  <outfile>$expDir\BountyBlast.exe</outfile>
  <icon>$icoPath</icon>
  <classPath>
    <mainClass>BountyBlast</mainClass>
$($jars -join "`r`n")
  </classPath>
  <jre>
    <path>java;%PATH%</path>
    <minVersion>17</minVersion>
    <opt>-Djna.nosys=true</opt>
    <opt>-Djava.library.path="%EXEDIR%\lib"</opt>
  </jre>
</launch4jConfig>
"@
Set-Content -Path "$expDir\launch4j-custom.xml" -Value $xml -Encoding UTF8
& "C:\Program Files\Processing\app\resources\jdk\bin\java.exe" -cp "$l4jDir\launch4j.jar;$l4jDir\lib\xstream.jar" net.sf.launch4j.Main "$expDir\launch4j-custom.xml"
Remove-Item "$expDir\launch4j-custom.xml"
```

Verify the exported application directly with its bundled JRE:

```powershell
& "$expDir\java\bin\java.exe" "-Djna.nosys=true" "-Djava.library.path=$expDir\lib" -cp "$expDir\lib\*" BountyBlast test
& "$expDir\java\bin\java.exe" "-Djna.nosys=true" "-Djava.library.path=$expDir\lib" -cp "$expDir\lib\*" BountyBlast autoplay "$env:TEMP\bounty-blast-autoplay"
```

### 4. Build `release\BountyBlast-Setup-1.0.0.exe` with Inno Setup 6

```powershell
& "C:\Users\Aik Kuypers\.gemini\antigravity\scratch\tools\InnoSetup\ISCC.exe" `
  "/DExportDir=C:\Users\Aik Kuypers\.gemini\antigravity\scratch\BountyBlast-Windows" `
  "/DOutputDir=$PWD\release" `
  "installer\BountyBlast.iss"
```

Installs per-user to `%LOCALAPPDATA%\Programs\Bounty Blast` (no administrator elevation required) with `AppId` `{817115A0-8162-418B-81DB-2B2E76706A6C}`.
