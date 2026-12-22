# Liten lokal webbserver for 3D-editorn. Lyssnar bara pa den har datorn (localhost), kraver inte administrator och hamtar inget fran natet.
# Adressen maste vara densamma varje gang, annars hittar webblasaren inte det som sparats.
$ErrorActionPreference = "Stop"
$root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot "app")) + [IO.Path]::DirectorySeparatorChar
$url = "http://localhost:47832/"
$typ = @{ ".html"="text/html; charset=utf-8"; ".js"="application/javascript; charset=utf-8"; ".mjs"="application/javascript; charset=utf-8"; ".css"="text/css; charset=utf-8"; ".json"="application/json"; ".wasm"="application/wasm"; ".svg"="image/svg+xml"; ".png"="image/png"; ".jpg"="image/jpeg"; ".woff2"="font/woff2"; ".pdf"="application/pdf" }
$srv = New-Object Net.HttpListener; $srv.Prefixes.Add($url)
try { $srv.Start() } catch { Write-Host "Editorn verkar redan vara igang - oppnar den."; Start-Process ($url + "index.html"); exit 0 }
try { Start-Process ($url + "index.html") } catch { Write-Host "Oppna $url i webblasaren." }
Write-Host "3D-editorn kor pa $url  Stang fonstret nar du ar klar."
while ($srv.IsListening) {
  $c = $srv.GetContext(); $r = $c.Response
  try {
    $p = [Uri]::UnescapeDataString($c.Request.Url.AbsolutePath).TrimStart("/"); if (-not $p) { $p = "index.html" }
    $f = [IO.Path]::GetFullPath((Join-Path $root $p))
    if ($f.StartsWith($root) -and [IO.File]::Exists($f)) {
      $b = [IO.File]::ReadAllBytes($f); $e = [IO.Path]::GetExtension($f).ToLower()
      $r.ContentType = $(if ($typ[$e]) { $typ[$e] } else { "application/octet-stream" }); $r.Headers.Add("Cache-Control", "no-cache")
      $r.ContentLength64 = $b.Length; if ($c.Request.HttpMethod -ne "HEAD") { $r.OutputStream.Write($b, 0, $b.Length) }
    } else { $r.StatusCode = 404 }
  } catch { } finally { try { $r.Close() } catch { } }
}
