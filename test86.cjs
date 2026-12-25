'use strict'
const {start}=require('./app.cjs'),assert=require('node:assert/strict'),{createHash}=require('node:crypto')
async function test(){
 const app=await start()
 try{
  await app.boot
  const page=await (await fetch(app.url+'/')).text()
  assert(page.includes('RC143') && page.includes('class="product84"') && !page.includes('fn84'))
  for(const [theme,hash] of Object.entries({dark:'8CBEEEB2740AFB629946DFEF75C6401657266ED62E50CDCC219B7CD7527EDBA1',light:'47C82DAEF716393EB29A9CC62859BC2E6B987BC1894E71DB029717A611F51D61'})){
   const url='/flight-'+theme+'.svg'
   assert(page.includes(url))
   const r=await fetch(app.url+url)
   assert.equal(r.status,200)
   assert.equal(r.headers.get('content-type'),'image/svg+xml')
   const svg=await r.text()
   assert.equal(createHash('sha256').update(svg).digest('hex').toUpperCase(),hash)
   assert(!/<(rect|image|script|foreignObject)\b/i.test(svg))
  }
  assert.equal((await fetch(app.url+'/flight-other.svg')).status,403)
  console.log('PASS Flight light and dark SVG delivery, original hashes, no background, static allowlist and LocalJoin product identity')
 }finally{app.stop()}
}
test().catch(e=>{console.error(e);process.exitCode=1})