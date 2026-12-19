$ErrorActionPreference='Stop'
Add-Type -AssemblyName PresentationCore
$root=(Resolve-Path "$PSScriptRoot/..").Path
$icons=New-Item -ItemType Directory -Force -Path "$root/build/icons"
$template=Get-Content -Raw -LiteralPath "$PSScriptRoot/urban.svg"
$colors=@{Customer='#FFCE38';Owner='#C4ABFF';Waiter='#65E5BE'}
$targets=@{Customer='../src/main/resources/static/assets/sunburst';Owner='ui';Waiter='waiter'}
Push-Location $root
try {
 foreach($role in $colors.Keys){
  $svg=$template.Replace('#FFCE38',$colors[$role])
  $svg.TrimEnd() | Set-Content -LiteralPath "$root/$($targets[$role])/urban.svg" -Encoding utf8NoBOM
  # Use the built-in WPF path renderer for these flat SVG paths.
  [xml]$xml=$svg
  $visual=[System.Windows.Media.DrawingVisual]::new()
  $dc=$visual.RenderOpen()
  $dc.PushTransform([System.Windows.Media.ScaleTransform]::new(4,4))
  foreach($shape in $xml.svg.path){
   $color=[System.Windows.Media.ColorConverter]::ConvertFromString([string]$shape.fill)
   $dc.DrawGeometry([System.Windows.Media.SolidColorBrush]::new($color),$null,[System.Windows.Media.Geometry]::Parse([string]$shape.d))
  }
  $dc.Pop()
  $dc.Close()
  $render=[System.Windows.Media.Imaging.RenderTargetBitmap]::new(512,512,96,96,[System.Windows.Media.PixelFormats]::Pbgra32)
  $render.Render($visual)
  $enc=[System.Windows.Media.Imaging.PngBitmapEncoder]::new()
  $enc.Frames.Add([System.Windows.Media.Imaging.BitmapFrame]::Create($render))
  $base=Join-Path $icons.FullName $role
  $stream=[IO.File]::Create("$base.png")
  try{$enc.Save($stream)}finally{$stream.Dispose()}
  go run ./branding $base
  if($LASTEXITCODE){throw "Unable to build $role icon"}
 }
}finally{Pop-Location}
