'use strict'
const assert=require('node:assert/strict')
const {parse,totals,consent}=require('./telemetry94.cjs')
const {snapshot}=require('./network93.cjs')
const t={v:1,total:16000,free:8500,reserve:3000,load:33,threads:4,busy:false,ready:true,cards:[{total:4096,used:1000}]}
assert.deepEqual(parse({...t,path:'private',cards:[{...t.cards[0],name:'hidden'}]}),t)
for(const patch of [{v:2},{total:0},{free:17000},{load:-1},{load:Infinity},{threads:0},{busy:true},{ready:'yes'},{cards:Array(9).fill(t.cards[0])},{cards:[{total:4096,used:4097}]}])assert.equal(parse({...t,...patch}),null)
const route={path:['local','b','c'],role:'origin',enabled:true,online:true,report94:t}
assert.deepEqual(totals(t,[route,route,{...route,enabled:false,path:['local','b','f']}]),{count:2,available:11000,adapters:2,vram:6192,ready:2,busy:0})
const p={id94:'id',at:10,live:()=>true,path:[null,{fingerprint:'a',name:'A'},{fingerprint:'b',name:'B'}]}
const r={hosting:[],rows:[{at:10,report94:t,presence91:p}]}
const read=now=>snapshot({r,links:[]},{},now).routes[0]
assert(read(15009).report94)
assert.equal(read(15010).report94,null)
assert.equal(read(9).report94,null)
r.hosting=[{role:'target',presence91:p,grant:{available:()=>true}}]
assert.throws(()=>consent(r,'id',true))
r.service={}
assert.throws(()=>consent(r,'wrong',true))
assert.throws(()=>consent(r,'id',1))
consent(r,'id',true)
r.service=null;consent(r,'id',false)
assert.equal(p.share94,false)
console.log('PASS schema, limits, duplicate suppression, session scope, 15-second expiry and opt-out')
r.hosting=[]
r.engine={reserve:3072,metrics:()=>({ready:true,threads:4,load:10,free:2048})}
r.localBusy94=()=>true
assert.equal(snapshot({r,links:[]}).totals94.busy,1)
r.localBusy94=()=>false
assert.equal(snapshot({r,links:[]}).totals94.busy,0)
console.log('PASS local GGUF busy and idle accounting')