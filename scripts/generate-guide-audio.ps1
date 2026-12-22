param(
  [string]$InputPath = (Join-Path $PSScriptRoot '..\public\assets\guia-do-site-dcas.txt'),
  [string]$OutputPath = (Join-Path $PSScriptRoot '..\public\assets\guia-do-site-dcas.wav')
)

Add-Type -AssemblyName System.Speech
$voice = New-Object System.Speech.Synthesis.SpeechSynthesizer
try {
  $voice.SelectVoice('Microsoft Maria Desktop')
} catch {
  $voice.SelectVoiceByHints([System.Speech.Synthesis.VoiceGender]::Female,[System.Speech.Synthesis.VoiceAge]::Adult,0,[System.Globalization.CultureInfo]::GetCultureInfo('pt-BR'))
}
$voice.Rate = -1
$voice.Volume = 100
$text = [System.IO.File]::ReadAllText((Resolve-Path $InputPath),[System.Text.Encoding]::UTF8)
$output = [System.IO.Path]::GetFullPath($OutputPath)
$directory = [System.IO.Path]::GetDirectoryName($output)
if(-not (Test-Path $directory)){New-Item -ItemType Directory -Path $directory -Force | Out-Null}
$format = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(16000,[System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen,[System.Speech.AudioFormat.AudioChannel]::Mono)
$voice.SetOutputToWaveFile($output,$format)
$voice.Speak($text)
$voice.Dispose()
Write-Output "Áudio criado: $output"
