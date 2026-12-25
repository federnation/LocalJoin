param([ValidateSet("read","write","clear")][string]$Mode,[string]$Key,[string]$Expected)
$ErrorActionPreference="Stop"
if($Key -cnotmatch '^[a-f0-9]{64}$'){throw "Invalid key"}
Add-Type -AssemblyName System.Security
$version='ClamAV-RC102'
$dir=Join-Path $env:LOCALAPPDATA 'LocalJoin\Security\Receipts102'
$file=Join-Path $dir $Key
$entropy=[Text.Encoding]::UTF8.GetBytes("LocalJoin-RC102-$Key")
if($Mode -eq "clear"){
 if(Test-Path -LiteralPath $dir){
  if((Get-Item -LiteralPath $dir).Attributes -band [IO.FileAttributes]::ReparsePoint){throw "Unexpected link"}
  if(Test-Path -LiteralPath $file){Remove-Item -LiteralPath $file}
 }
 exit 0
}
if($Mode -eq "read"){
 $at=0
 try{
  $f=Get-Item -LiteralPath $file
  if($f.Length -gt 4096 -or $f.Attributes -band [IO.FileAttributes]::ReparsePoint){throw "Invalid receipt"}
  $stored=[IO.File]::ReadAllBytes($file)
  if($stored.Length -le 32){throw "Incomplete receipt"}
  [byte[]]$payload=$stored[32..($stored.Length-1)]
  $sha=[Security.Cryptography.SHA256]::Create()
  try{$digest=$sha.ComputeHash($payload)}finally{$sha.Dispose()}
  if([BitConverter]::ToString($stored,0,32) -cne [BitConverter]::ToString($digest)){throw "Damaged receipt"}
  $bytes=[Security.Cryptography.ProtectedData]::Unprotect($payload,$entropy,'CurrentUser')
  $r=[Text.Encoding]::UTF8.GetString($bytes)|ConvertFrom-Json
  if($r.version -ceq $version -and $r.key -ceq $Key){$at=[int64]$r.at}
 }catch{$at=0}
 @{at=$at;version=$version}|ConvertTo-Json -Compress
}else{
 if($Expected -cne $version){throw "Receipt version changed"}
 [void][IO.Directory]::CreateDirectory($dir)
 if((Get-Item -LiteralPath $dir).Attributes -band [IO.FileAttributes]::ReparsePoint){throw "Unexpected link"}
 $json=@{at=[DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds();key=$Key;version=$version}|ConvertTo-Json -Compress
 $bytes=[Security.Cryptography.ProtectedData]::Protect([Text.Encoding]::UTF8.GetBytes($json),$entropy,'CurrentUser')
 $tmp=Join-Path $dir ([guid]::NewGuid().ToString())
 $sha=[Security.Cryptography.SHA256]::Create()
 try{$digest=$sha.ComputeHash($bytes)}finally{$sha.Dispose()}
 [IO.File]::WriteAllBytes($tmp,[byte[]]($digest+$bytes))
 try{Move-Item -LiteralPath $tmp -Destination $file -Force}finally{if(Test-Path -LiteralPath $tmp){Remove-Item -LiteralPath $tmp}}
}