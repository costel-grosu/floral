# Read-only color analysis of the user's references. The samples are medians
# of small, explicitly chosen regions, not a reconstruction of surface colors.
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing
$root = Split-Path -Parent $PSScriptRoot
$definitions = @(
  @{id='hydrangea';file='hydrangeas-7367535.jpg';samples=@(
    @('violet',.421,.667),@('blue',.610,.350),@('cyan',.360,.570),@('teal',.630,.600),
    @('sage',.590,.793),@('shadow',.390,.840),@('lilac',.380,.650),@('rim',.331,.543))},
  @{id='meadow';file='fluture1.jpg';samples=@(
    @('cream',.642,.425),@('charcoal',.553,.408),@('orange',.615,.382),@('lilac',.303,.511),
    @('violet',.300,.333),@('leaf',.400,.706),@('sage',.590,.757),@('shadow',.913,.922));regions=@(
      @{name='cream';box=@(.44,.27,.85,.51);filter='cream'},@{name='orange';box=@(.44,.27,.85,.51);filter='orange'},
      @{name='violet';box=@(.16,.27,.49,.46);filter='violet'},@{name='wing-blue';box=@(.56,.335,.72,.406);filter='wing-blue'})},
  @{id='flemish';file='flemish flowers print.jpg';samples=@(
    @('background',.095,.060),@('ivory',.310,.560),@('wine',.360,.220),@('vermilion',.558,.442),
    @('teal',.640,.450),@('gold',.270,.490),@('grape',.800,.810),@('indigo',.450,.340));regions=@(
      @{name='wine';box=@(.23,.18,.42,.3);filter='wine'},@{name='vermilion';box=@(.4,.4,.66,.5);filter='orange'},
      @{name='teal';box=@(.5,.4,.7,.55);filter='teal'})}
)
$results = foreach ($definition in $definitions) {
  $photo = [System.Drawing.Bitmap]::new((Join-Path $root ('photos/'+$definition.file)))
  try {
    $colors = foreach ($sample in $definition.samples) {
      $cx=[int]($sample[1]*($photo.Width-1)); $cy=[int]($sample[2]*($photo.Height-1))
      $half=[Math]::Max(2,[int]([Math]::Min($photo.Width,$photo.Height)*.003))
      $red=[System.Collections.Generic.List[int]]::new(); $green=[System.Collections.Generic.List[int]]::new(); $blue=[System.Collections.Generic.List[int]]::new()
      for($y=[Math]::Max(0,$cy-$half);$y -le [Math]::Min($photo.Height-1,$cy+$half);$y++) {
        for($x=[Math]::Max(0,$cx-$half);$x -le [Math]::Min($photo.Width-1,$cx+$half);$x++) {
          $color=$photo.GetPixel($x,$y); $red.Add($color.R); $green.Add($color.G); $blue.Add($color.B)
        }
      }
      $red.Sort(); $green.Sort(); $blue.Sort(); $mid=[int][Math]::Floor($red.Count/2)
      [ordered]@{name=$sample[0];hex=('#{0:x2}{1:x2}{2:x2}' -f $red[$mid],$green[$mid],$blue[$mid]);uv=@($sample[1],$sample[2]);pixel=@($cx,$cy);patchRadius=$half}
    }
    foreach($region in $definition.regions) {
      $reds=[System.Collections.Generic.List[int]]::new(); $greens=[System.Collections.Generic.List[int]]::new(); $blues=[System.Collections.Generic.List[int]]::new()
      $box=$region.box; $step=[Math]::Max(1,[int]($photo.Width/800))
      for($y=[int]($box[1]*$photo.Height);$y -lt [int]($box[3]*$photo.Height);$y+=$step) {
        for($x=[int]($box[0]*$photo.Width);$x -lt [int]($box[2]*$photo.Width);$x+=$step) {
          $color=$photo.GetPixel($x,$y); $r=[double]$color.R; $g=[double]$color.G; $b=[double]$color.B
          $take=switch($region.filter) {
            'cream' {$r -gt 210 -and $g -gt 205 -and $b -gt 160 -and $b -lt $r*.98}
            'orange' {$r -gt 140 -and $r -gt $g*1.6 -and $g -gt $b*1.3}
            'violet' {$r -gt $g*1.07 -and $b -gt $g*1.3 -and $b -gt 90}
            'wing-blue' {$b -gt 80 -and $g -gt $r*1.1 -and $b -gt $g*1.02}
            'wine' {$r -gt 45 -and $r -lt 135 -and $r -gt $g*1.4 -and $r -gt $b*1.15}
            'teal' {$g -gt $r*1.15 -and $b -gt $r*1.15 -and $g -gt 45 -and $g -lt 145 -and $b -lt 160}
          }
          if($take){$reds.Add($color.R);$greens.Add($color.G);$blues.Add($color.B)}
        }
      }
      if($reds.Count -eq 0){throw "No pixels matched $($definition.id)/$($region.name)"}
      $reds.Sort();$greens.Sort();$blues.Sort();$mid=[int][Math]::Floor($reds.Count/2)
      $colors=@($colors | Where-Object {$_.name -ne $region.name})+@([ordered]@{name=$region.name;hex=('#{0:x2}{1:x2}{2:x2}' -f $reds[$mid],$greens[$mid],$blues[$mid]);roi=$box;filter=$region.filter;acceptedPixels=$reds.Count})
    }
    [ordered]@{id=$definition.id;source=('photos/'+$definition.file);width=$photo.Width;height=$photo.Height;method='median RGB in a selected patch, or filtered observed-color pixels inside a recorded ROI';samples=@($colors)}
  } finally {$photo.Dispose()}
}
$destination = Join-Path $root 'photos/derived'
New-Item -ItemType Directory -Force -Path $destination | Out-Null
$results | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath (Join-Path $destination 'palette-samples.json') -Encoding UTF8
$results | ForEach-Object { $_.id; $_.samples | ForEach-Object { '{0}: {1}' -f $_.name,$_.hex } }
