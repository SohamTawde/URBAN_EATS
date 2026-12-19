$ErrorActionPreference='Stop'
$assets=Join-Path $PSScriptRoot '../src/main/resources/static/assets'
Copy-Item -LiteralPath "$PSScriptRoot/ui/studio.js" -Destination "$assets/studio/studio.js"
(Get-Content "$PSScriptRoot/ui/studio.css" -Raw -Encoding utf8).Replace('url(assets/', 'url(../sunburst/').TrimEnd() | Set-Content -LiteralPath "$assets/studio/studio.css" -Encoding utf8NoBOM
foreach($folder in 'ui','waiter'){
 Copy-Item -Path "$PSScriptRoot/frame/frame.*" -Destination "$PSScriptRoot/$folder" -Force
 Copy-Item -LiteralPath "$assets/sunburst/api.js" -Destination "$PSScriptRoot/$folder/api.js"
}
Push-Location $PSScriptRoot
try{
 & ./build-guest.ps1
 $resource="$PSScriptRoot/urban_windows_amd64.syso"
 try {
 Copy-Item -LiteralPath build/icons/Owner.syso -Destination $resource
 go build -tags 'desktop,production' -ldflags '-s -w -H=windowsgui' -o build/UrbanEats-Owner.exe .
 if($LASTEXITCODE){throw "Owner build failed"}
 Copy-Item -LiteralPath build/icons/Waiter.syso -Destination $resource
 go build -tags 'desktop,production' -ldflags '-s -w -H=windowsgui -X main.edition=waiter' -o build/UrbanEats-Waiter.exe .
 if($LASTEXITCODE){throw "Waiter build failed"}
 } finally {
  if(Test-Path -LiteralPath $resource){Remove-Item -LiteralPath $resource}
 }
 go build -tags 'desktop,production' -ldflags '-s -w -X main.edition=api' -o build/UrbanEats-API.exe .
 if($LASTEXITCODE){throw "API build failed"}
}finally{Pop-Location}
