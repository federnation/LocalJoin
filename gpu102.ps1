$ErrorActionPreference='Stop'
while([Console]::ReadLine() -eq 'sample'){
 try{
  $engines=@{}
  $rows=Get-CimInstance -ClassName Win32_PerfFormattedData_GPUPerformanceCounters_GPUEngine -Property Name,UtilizationPercentage -OperationTimeoutSec 5
  foreach($row in $rows){
   if($null -eq $row.UtilizationPercentage -or $row.Name -notmatch '_(luid_[0-9a-fx]+_[0-9a-fx]+_phys_\d+_eng_\d+)_engtype_'){continue}
   $key=$Matches[1]
   $engines[$key]+=[int64]$row.UtilizationPercentage
  }
  if(!$engines.Count){throw 'No counters'}
  $peak=($engines.Values|Measure-Object -Maximum).Maximum
  [Console]::WriteLine([Math]::Min(100,[int]$peak))
 }catch{[Console]::WriteLine('-1')}
}