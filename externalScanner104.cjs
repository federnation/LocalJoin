'use strict'
const fs=require('node:fs'),path=require('node:path')
const run=require('node:util').promisify(require('node:child_process').execFile)
class Extra{
 constructor(){
  this.active=false
  this.phase='Not installed'
  if(process.platform!=='win32')return
  const root=path.join(process.env.LOCALAPPDATA,'LocalJoin','Security')
  this.db=path.join(root,'definitions')
  this.bin=path.join(root,'ClamAV-1.5.5','clamav-1.5.5.win.x64')
  this.present=fs.existsSync(path.join(this.bin,'clamscan.exe'))&&fs.existsSync(this.db)
  if(this.present)this.phase='Installed'
 }
 checkLocal(){this.phase=this.present?'Ready':'Not installed'}
 enable(){if(this.phase!=='Ready')throw Error('Check definitions');this.active=true}
 check(size){if(this.active&&size>2047*1048576)throw Error('ClamAV scan limit is 2047 MiB. Choose a smaller model.')}
 async inspect(file,signal){
  if(!this.active)throw Error("ClamAV unavailable")
  this.check(fs.statSync(file).size)
  try{
   const {stdout,stderr}=await run(path.join(this.bin,'clamscan.exe'),['--database='+this.db,'--official-db-only=yes','--fail-if-cvd-older-than=3','--max-scantime=0','--max-filesize=2047M','--max-scansize=2047M','--alert-exceeds-max=yes','--',file],{signal,windowsHide:true,timeout:600000})
   if(stderr.trim()||/\b(skipped|warning| error|failed)\b/i.test(stdout)||!/^Scanned files:\s*1\s*$/m.test(stdout)||!/^Infected files:\s*0\s*$/m.test(stdout))throw Error()
  }catch{throw Error('ClamAV could not confirm a clean result. File blocked.')}
 }
}
module.exports={Extra}