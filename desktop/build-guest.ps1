$ErrorActionPreference="Stop"
& "$PSScriptRoot/branding/icons.ps1"
$static=Join-Path $PSScriptRoot '../src/main/resources/static'
$ui=Join-Path $PSScriptRoot 'cmd/guest/ui'
New-Item -ItemType Directory -Force -Path "$ui/assets/sunburst" | Out-Null
Copy-Item -Path "$static/assets/sunburst/*" -Destination "$ui/assets/sunburst" -Force
foreach ($image in @('about_restaurant_interior.png','margherita-pizza.jpeg','classic-burger.jpeg','creamy-alfredo.jpeg','fudge-brownie.jpeg')) {
 Copy-Item -LiteralPath "$static/assets/$image" -Destination "$ui/assets/$image" -Force
}
$photo='uploads/3a58b324-ff34-4cfd-a2ab-aecfa65c9ffe.jpg'
if(Test-Path "$static/assets/$photo"){
 New-Item -ItemType Directory -Force -Path "$ui/assets/uploads" | Out-Null
 Copy-Item -LiteralPath "$static/assets/$photo" -Destination "$ui/assets/$photo" -Force
}
$landing=Get-Content -LiteralPath "$static/landing.html" -Raw -Encoding UTF8
$homePage=Get-Content -LiteralPath "$static/index.html" -Raw -Encoding UTF8
$homePage.Replace('<body ', '<body data-connected="true" ').Replace('href="landing.html"', 'href="index.html"') | Set-Content -LiteralPath "$ui/home.html" -Encoding utf8NoBOM
$landing.Replace('<body ', '<body data-connected="true" ') | Set-Content -LiteralPath "$ui/index.html" -Encoding utf8NoBOM
$frame='<link rel="stylesheet" href="frame.css"><script defer src="frame.js"></script>'
foreach ($file in @("$ui/index.html","$ui/home.html")){
 $html=Get-Content -Raw -LiteralPath $file -Encoding UTF8
 $html.Replace('</head>',$frame+'</head>') | Set-Content -LiteralPath $file -Encoding utf8NoBOM
}
Copy-Item -Path "$PSScriptRoot/frame/frame.*" -Destination $ui -Force
Push-Location $PSScriptRoot
$resource="$PSScriptRoot/cmd/guest/urban_windows_amd64.syso"
try {
 Copy-Item -LiteralPath build/icons/Customer.syso -Destination $resource
 go build -tags 'desktop,production' -ldflags '-s -w -H=windowsgui' -o build/UrbanEats-Sunburst.exe ./cmd/guest
 if($LASTEXITCODE -ne 0){throw "Guest build failed"}
} finally {
 if(Test-Path -LiteralPath $resource){Remove-Item -LiteralPath $resource}
 Pop-Location
}
