# CuteBooth Simple PowerShell Web Server
# Runs a local server on http://localhost:3000 to enable secure context for webcam access

$port = 3000
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$port/")

try {
    $listener.Start()
    Clear-Host
    Write-Host "==============================================" -ForegroundColor Magenta
    Write-Host "   CuteBooth ✨ Dev Server is running!" -ForegroundColor Magenta
    Write-Host "   Open: http://localhost:$port" -ForegroundColor Cyan
    Write-Host "   Press Ctrl+C in this window to stop the server" -ForegroundColor Yellow
    Write-Host "==============================================" -ForegroundColor Magenta
    
    $currentDir = Get-Location
    
    while ($listener.IsListening) {
        $context = $listener.GetContext()
        $request = $context.Request
        $response = $context.Response
        
        # Get relative path
        $path = $request.Url.LocalPath
        if ($path -eq "/") { 
            $path = "/index.html" 
        }
        
        # Resolve local path safely
        $cleanPath = $path.Replace("/", "\").TrimStart('\')
        $localPath = Join-Path $currentDir $cleanPath
        
        if (Test-Path $localPath -PathType Leaf) {
            $bytes = [System.IO.File]::ReadAllBytes($localPath)
            
            # Set Content-Type
            $ext = [System.IO.Path]::GetExtension($localPath).ToLower()
            switch ($ext) {
                ".html" { $response.ContentType = "text/html; charset=utf-8" }
                ".css"  { $response.ContentType = "text/css; charset=utf-8" }
                ".js"   { $response.ContentType = "application/javascript; charset=utf-8" }
                ".png"  { $response.ContentType = "image/png" }
                ".jpg"  { $response.ContentType = "image/jpeg" }
                ".svg"  { $response.ContentType = "image/svg+xml" }
                ".ico"  { $response.ContentType = "image/x-icon" }
                default { $response.ContentType = "application/octet-stream" }
            }
            
            $response.ContentLength64 = $bytes.Length
            $response.OutputStream.Write($bytes, 0, $bytes.Length)
        } else {
            $response.StatusCode = 404
            $errBytes = [System.Text.Encoding]::UTF8.GetBytes("404 Not Found")
            $response.ContentType = "text/plain"
            $response.ContentLength64 = $errBytes.Length
            $response.OutputStream.Write($errBytes, 0, $errBytes.Length)
        }
        $response.Close()
    }
} catch {
    Write-Error $_
} finally {
    $listener.Stop()
}
