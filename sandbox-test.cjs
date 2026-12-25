'use strict'
require('./isolation101.cjs').enforce(false)
const fs=require('node:fs'),assert=require('node:assert/strict')
async function run(){
 assert.equal(process.env.LJ_MODE,'private')
 assert(!fs.existsSync('/mnt/c')&&!fs.existsSync('/etc/shadow')&&!fs.existsSync('/run/dbus'))
 assert.throws(()=>fs.accessSync('/app',fs.constants.W_OK))
 assert(!fs.existsSync('/definitions')&&!fs.existsSync('/security/clamscan'))
 assert.deepEqual(Object.keys(require('node:os').networkInterfaces()),['lo'])
 assert.throws(()=>Function('return 42')())
 assert.match(fs.readFileSync('/proc/self/status','utf8'),/NoNewPrivs:\s+1/)
 console.error('PASS private network, host paths absent, read-only release, no scanner mount, no new privileges or dynamic JS')
 if(fs.existsSync('/app/loader-linux')){
  const probe=require('node:child_process').spawnSync('/app/loader-linux',['--resident','smoke'],{timeout:5000})
  assert.equal(probe.error,undefined)
  assert.equal(probe.status,2)
  console.error('PASS native TRIA executable starts inside the Linux sandbox')
 }
 if(fs.existsSync('/app/llama-b13665-bin-ubuntu-x64.tar.gz')){
  const worker=new (require('./native83.cjs').Worker)()
  await worker.ready();await worker.dispose()
  console.error('PASS optional managed GGUF runtime inside sandbox')
 }

}
run().catch(e=>{console.error(e);process.exitCode=1})