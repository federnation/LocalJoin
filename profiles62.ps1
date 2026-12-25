$ErrorActionPreference='Stop'
$profiles=Get-NetConnectionProfile | Where-Object { $_.NetworkCategory -in @('Private','DomainAuthenticated') }
$rows=foreach($p in $profiles){
 foreach($a in (Get-NetIPAddress -InterfaceIndex $p.InterfaceIndex -AddressFamily IPv4 -ErrorAction SilentlyContinue)){
  if($a.AddressState -eq 'Preferred' -and !$a.SkipAsSource){
   [pscustomobject]@{host=$a.IPAddress;prefix=[int]$a.PrefixLength;category=$p.NetworkCategory.ToString()}
  }
 }
}
ConvertTo-Json -InputObject @($rows) -Compress