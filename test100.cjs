'use strict'
const assert=require('node:assert/strict')
const {Policy,fresh}=require('./policy100.cjs')
const {id}=require('./gateway99.cjs')
const now=Date.now(),db={v:104,malwareScan:false,checked:now-60000}
assert(fresh(db,now));assert(!fresh({...db,checked:now+61000},now));assert(!fresh({...db,checked:now-72*3600000},now))
let stops=0
const r={security:{extra:{},locked:false,log(){}},engine:{ready:true},gateway:{available(m){assert.equal(m,id)}},rows:[{}],hosting:[],off(){stops++}}
const p=new Policy(r)
Object.assign(p,{db,problem:'',mode:'native',platform:'win32',checked:now})
assert.throws(()=>p.issue('origin'))
const opaque=p.issue('relay')
assert(p.verify({admission100:opaque,role:'relay'}))
r.service={}
const card={role:'target',model:id,admission100:p.issue('target',id)}
assert(p.verify(card))
assert.throws(()=>p.issue('target','user-api'))
for(const change of [{role:'owner'},{v:99},{v:100},{v:101},{v:102},{malwareScan:true},{worker:'dee'},{checked:now-4000000},{db:{version:5,checked:0}}]){
 assert.throws(()=>p.verify({...card,admission100:{...card.admission100,...change}}))
}
assert.throws(()=>p.verify({role:'origin'}));assert.throws(()=>p.verify({...card,notes:true}))
const owned={role:'owner',mine:true,admission100:p.issue('owner')}
assert(p.verify(owned));p.mode='private';assert(!p.network());assert.throws(()=>p.verify(owned))
p.mode='native';p.security.locked=true;assert.throws(()=>p.issue('relay'))
p.security.locked=false;p.refresh=()=>{p.problem='platform unavailable'}
p.monitor({links:[]});assert.equal(stops,1);assert(!p.network())
console.log('PASS RC104 admission, legacy refusal, stale evidence, worker scope, opaque relay, offline mode, emergency lock and health revocation')