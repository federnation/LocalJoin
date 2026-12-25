'use strict'
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto')
const run=require('node:util').promisify(require('node:child_process').execFile)
const {catalog,MiB,check,safe,verify}=require('./catalog83.cjs')
const limit=2047*MiB,chunk=1810*MiB,overlap=MiB
const lut=require('./lut104.cjs').model
const model=catalog.find(x=>x.id==='q35')
function plan(n,width=chunk,pad=overlap){
 check(Number.isSafeInteger(n)&&n>0&&(n<=model.size||n===lut.size)&&width>pad&&pad>0&&width+pad<limit&&n/width<100,'Invalid scan bounds')
 const rows=[]
 for(let i=0;i<n;i+=width)rows.push([Math.max(0,i-pad),Math.min(n,i+width)])
 return rows
}
function reserve(size,win){
 check(size===model.size||win&&size===lut.size,'Scanner limit. Only qualified large models are supported.')
 const root=safe(fs.realpathSync.native(win?os.tmpdir():'/home/cell/LocalJoin-Models'),true)
 const stat=fs.statfsSync(root)
 check(stat.bavail*stat.bsize>=size+6*overlap+512*MiB,'Allow 10 GiB free for large scans')
 return root
}
function confirm({stdout,stderr},files){
 check(!stderr.trim()&&!/\b(skipped|warning|error|failed|excluded)\b/i.test(stdout)&&
  Number(stdout.match(/^Scanned files:\s*(\d+)\s*$/m)?.[1])===files.length&&/^Infected files:\s*0\s*$/m.test(stdout)&&
  files.every(p=>stdout.split(/\r?\n/).includes(p+': OK')),'Incomplete ClamAV section scan')
}
async function stage(p,root,m,rows,signal,inspect){
 const dir=fs.mkdtempSync(path.join(root,'lj101-')),files=[]
 try{
  const hash=crypto.createHash('sha256')
  let pos=0
  for(const [start,end] of rows){
   signal?.throwIfAborted()
   const out=path.join(dir,files.length+'.bin')
   const fd=fs.openSync(out,'wx',0o600)
   files.push(out)
   try{
    let off=start
    for await(const b of fs.createReadStream(safe(p),{start,end:end-1,highWaterMark:4*MiB,signal})){
     check(fs.writeSync(fd,b)===b.length,'Short write')
     if(off+b.length>pos)hash.update(b.subarray(Math.max(0,pos-off)))
     off+=b.length
    }
    check(off===end,'Truncated section')
    pos=end
   }finally{fs.closeSync(fd)}
  }
  check(pos===m.size&&hash.digest('hex')===m.sha,'SHA-256 mismatch before section scan')
  const stamps=()=>files.map(f=>{const s=fs.statSync(safe(f));return [s.ino,s.size,s.ctimeMs,s.mtimeMs].join('/')}).join(',')
  const before=stamps()
  await inspect(files)
  signal?.throwIfAborted()
  check(before===stamps(),'Scan input changed')
 }finally{
  for(const f of files)fs.unlinkSync(f)
  fs.rmdirSync(dir)
 }
}
async function inspectLarge(sec,p,signal,report=()=>{}){
 const win=sec.tool.win,root=reserve(fs.statSync(safe(p)).size,win)
 check(win?sec.extra.active&&sec.extra.phase==='Ready':!!sec.definition(),'Scanner not ready')
 const exe=win?path.join(sec.extra.bin,'clamscan.exe'):sec.tool.exe
 const db=win?sec.extra.db:'/definitions'
 report('SHA-256 · preparing overlapping sections…')
 const selected=win&&p===require('./lut104.cjs').file?lut:model
 await stage(p,root,selected,plan(selected.size),signal,async files=>{
  report('ClamAV · scanning '+files.length+' overlapping sections. This can take several minutes…')
  const opts={windowsHide:true,timeout:3600000,signal,maxBuffer:65536}
  if(exe==='/security/clamscan')opts.env={LD_LIBRARY_PATH:'/security/lib',LC_ALL:'C',PATH:'/usr/bin:/bin'}
  const result=await run(exe,['--database='+db,'--official-db-only=yes','--fail-if-cvd-older-than=3','--max-scantime=0','--max-filesize=2047M','--max-scansize=2047M','--alert-exceeds-max=yes','--',...files],opts)
  confirm(result,files)
 })
 report('SHA-256 · rechecking original…')
 await verify(p,selected,signal)
 sec.policy?.refresh();sec.preflight(selected.size)
}
module.exports={plan,limit,reserve,stage,confirm,inspectLarge}