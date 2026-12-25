'use strict'
require('./isolation101.cjs').enforce(true)
const fs=require('node:fs'),os=require('node:os'),{valid}=require('./privacy.cjs')
const {catalog,local,verify,check}=require('./catalog83.cjs')
const worker=new (require('./native83.cjs').Worker)()
const deadline=setTimeout(()=>process.exit(1),3600000)
process.stdin.once('end',()=>process.exit(0))
async function main(){
 const file='/weights/model.gguf',m=catalog[0],signal=AbortSignal.timeout(600000)
 check(process.env.LJ_MODE==='private'&&Object.keys(os.networkInterfaces()).every(n=>n==='lo')&&!fs.existsSync('/mnt/c')&&!fs.existsSync('/bridge')&&/^NoNewPrivs:\s+1$/m.test(fs.readFileSync('/proc/self/status','utf8')),'Isolation')
 check(m.id==='q25'&&local(file)===m,'Model')

 if(process.env.LJ_SCAN==='on'){const s=new (require('./security97.cjs').Security)();await s.toggle(true);await s.inspect(file,signal)}
 await verify(file,m,signal)
 await worker.load(m,file,2,signal,2048)
 process.stdout.write('READY\n')
 let buf=''
 for await(const b of process.stdin.setEncoding('utf8')){
  buf+=b;check(Buffer.byteLength(buf)<=16384,'Frame')
  if(!buf.includes('\n'))continue
  check(buf.indexOf('\n')===buf.length-1,'One request')
  const t=valid(JSON.parse(buf));buf=''
  const result=await worker.ask(t,256)
  process.stdout.write(JSON.stringify(valid(result.text,8192))+'\n')
 }
}
main().catch(e=>{console.error('Protected worker stopped',e.message.slice(0,90));process.exitCode=1}).finally(()=>{clearTimeout(deadline);worker.close();process.exit(process.exitCode||0)})