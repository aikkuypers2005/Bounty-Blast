$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$srcPath = Join-Path $root "assets\audio\corncob.mp3"
$rawWav  = Join-Path $root "processing\BountyBlast\data\corncob_raw.wav"

Add-Type -AssemblyName System.Runtime.WindowsRuntime
[void][Windows.Media.MediaProperties.MediaEncodingProfile, Windows.Media, ContentType=WindowsRuntime]
[void][Windows.Media.MediaProperties.AudioEncodingProperties, Windows.Media, ContentType=WindowsRuntime]
[void][Windows.Media.Transcoding.MediaTranscoder, Windows.Media, ContentType=WindowsRuntime]

$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]
function AwaitOp($op, $type) {
  $t = $asTaskGeneric.MakeGenericMethod($type).Invoke($null, @($op))
  try { $t.Wait() } catch { Write-Error ($t.Exception.InnerException.ToString()); throw }
  return $t.Result
}
$asTaskProg = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncActionWithProgress`1' })[0]
function AwaitProg($op, $type) {
  $t = $asTaskProg.MakeGenericMethod($type).Invoke($null, @($op))
  try { $t.Wait() } catch { Write-Error ($t.Exception.InnerException.ToString()); throw }
}

$inFs = [System.IO.File]::OpenRead($srcPath)
$outFs = [System.IO.File]::Open($rawWav, [System.IO.FileMode]::Create, [System.IO.FileAccess]::ReadWrite)
try {
  $inRas = [System.IO.WindowsRuntimeStreamExtensions]::AsRandomAccessStream($inFs)
  $outRas = [System.IO.WindowsRuntimeStreamExtensions]::AsRandomAccessStream($outFs)
  $profile = New-Object Windows.Media.MediaProperties.MediaEncodingProfile
  $profile.Audio = [Windows.Media.MediaProperties.AudioEncodingProperties]::CreatePcm(44100, 2, 16)
  $profile.Container = New-Object Windows.Media.MediaProperties.ContainerEncodingProperties
  $profile.Container.Subtype = "WAVE"

  $transcoder = New-Object Windows.Media.Transcoding.MediaTranscoder
  $prep = AwaitOp ($transcoder.PrepareStreamTranscodeAsync($inRas, $outRas, $profile)) ([Windows.Media.Transcoding.PrepareTranscodeResult])
  if (-not $prep.CanTranscode) { throw "Cannot transcode: $($prep.FailureReason)" }
  AwaitProg ($prep.TranscodeAsync()) ([double])
} finally {
  $inFs.Dispose()
  $outFs.Dispose()
}
Write-Output "Transcoded raw WAV: $rawWav ($((Get-Item $rawWav).Length) bytes)"
