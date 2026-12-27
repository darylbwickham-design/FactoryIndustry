param([switch]$Candidate)
# Inspection pages for meshes read from the private Unreal stage.
Add-Type -AssemblyName System.Drawing
$folder = if ($Candidate) { 'candidate' } else { 'inspection' }
$dir = (Resolve-Path "$PSScriptRoot/../.qa/$folder").Path
$roster = Get-Content "$dir/catalogue.json" -Raw | ConvertFrom-Json
$font = [System.Drawing.Font]::new('Segoe UI',12)
for ($page = 0; $page -lt $roster.Count; $page+=12) {
    $image = [System.Drawing.Bitmap]::new(1536,1112)
    $g = [System.Drawing.Graphics]::FromImage($image)
    $g.Clear([System.Drawing.Color]::FromArgb(31,38,42))
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    for ($i=0; $i -lt 12 -and $i+$page -lt $roster.Count; $i++) {
        $id = $roster[$page+$i].id
        $x = 512 * ($i % 3)
        $y = 278 * [Math]::Floor($i/3)
        $g.DrawString($id,$font,[System.Drawing.Brushes]::White,$x+6,$y+1)
        foreach ($side in @('front','rear')) {
            $frame = [System.Drawing.Image]::FromFile("$dir/$id-$side.png")
            $g.DrawImage($frame,[int]$x,[int]($y+22),256,256)
            $frame.Dispose()
            $x += 256
        }
    }
    $image.Save("$dir/sheet-$page.png",[System.Drawing.Imaging.ImageFormat]::Png)
    $g.Dispose()
    $image.Dispose()
}
$font.Dispose()
