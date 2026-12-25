param([int]$Count=1)
$ErrorActionPreference='Stop'
if($Count -lt 1 -or $Count -gt 6){throw 'count'}
$items=foreach($i in 1..$Count){
 $key=[Security.Cryptography.ECDsa]::Create([Security.Cryptography.ECCurve+NamedCurves]::nistP256)
 try {
  $req=[Security.Cryptography.X509Certificates.CertificateRequest]::new("CN=link-$([guid]::NewGuid())",$key,[Security.Cryptography.HashAlgorithmName]::SHA256)
  $san=[Security.Cryptography.X509Certificates.SubjectAlternativeNameBuilder]::new()
  $san.AddDnsName('worker.link.invalid')
  $req.CertificateExtensions.Add($san.Build())
  $crt=$req.CreateSelfSigned([DateTimeOffset]::UtcNow.AddMinutes(-5),[DateTimeOffset]::UtcNow.AddDays(30))
  [pscustomobject]@{cert=$crt.ExportCertificatePem();key=$key.ExportPkcs8PrivateKeyPem()}
  $crt.Dispose()
 }finally{$key.Dispose()}
}
ConvertTo-Json -InputObject $items -Compress
