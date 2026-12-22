param(
  [string]$InputPath = (Join-Path $PSScriptRoot '..\public\assets\guia-do-site-dcas.txt'),
  [string]$OutputPath = (Join-Path $PSScriptRoot '..\public\assets\guia-do-site-dcas.wav')
)

Add-Type -AssemblyName System.Speech
$voice = New-Object System.Speech.Synthesis.SpeechSynthesizer
$selectedVoice = $false
try {
  # A voz OneCore tem uma entonação mais natural que a versão Desktop.
  $voice.SelectVoice('Microsoft Maria')
  $selectedVoice = $true
} catch {}
if(-not $selectedVoice){
  try {
    $voice.SelectVoice('Microsoft Maria Desktop')
    $selectedVoice = $true
  } catch {}
}
if(-not $selectedVoice){
  $voice.SelectVoiceByHints([System.Speech.Synthesis.VoiceGender]::Female,[System.Speech.Synthesis.VoiceAge]::Adult,0,[System.Globalization.CultureInfo]::GetCultureInfo('pt-BR'))
}
$voice.Rate = 0
$voice.Volume = 100
$text = [System.IO.File]::ReadAllText((Resolve-Path $InputPath),[System.Text.Encoding]::UTF8)
$output = [System.IO.Path]::GetFullPath($OutputPath)
$directory = [System.IO.Path]::GetDirectoryName($output)
if(-not (Test-Path $directory)){New-Item -ItemType Directory -Path $directory -Force | Out-Null}
$format = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(16000,[System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen,[System.Speech.AudioFormat.AudioChannel]::Mono)
$voice.SetOutputToWaveFile($output,$format)

# Uma pequena variação de ritmo, tom e pausas torna o guia mais acolhedor,
# sem correr demais nem prejudicar a compreensão.
$paragraphs = $text -split '(?:\r?\n){2,}' | ForEach-Object { $_.Trim() } | Where-Object { $_ }
$ssmlParts = for($index = 0; $index -lt $paragraphs.Count; $index++){
  $paragraph = [System.Security.SecurityElement]::Escape($paragraphs[$index])
  $isTransition = $index -eq 0 -or $paragraphs[$index] -match '^(Olá|Agora|Mais abaixo|Em seguida|A Home|Na parte|A página|O Portal|Na página|Por fim|Para uma|Fim)'
  if($isTransition){
    $firstSentence = [regex]::Match($paragraph,'^.*?[.!?](?=\s|$)')
    $spoken = if($firstSentence.Success){'<emphasis level="moderate">'+$firstSentence.Value+'</emphasis>'+$paragraph.Substring($firstSentence.Length)}else{$paragraph}
    "<p><prosody rate=`"+8%`" pitch=`"+2st`" volume=`"loud`">$spoken</prosody><break time=`"550ms`" /></p>"
  } else {
    "<p><prosody rate=`"+5%`" pitch=`"+1st`">$paragraph</prosody><break time=`"420ms`" /></p>"
  }
}
$ssml = '<speak version="1.0" xml:lang="pt-BR">' + ($ssmlParts -join '') + '</speak>'
$voice.SpeakSsml($ssml)
$voice.Dispose()
Write-Output "Áudio criado: $output"
