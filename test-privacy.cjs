'use strict'
const {guard}=require('./privacy.cjs')
const assert=require('node:assert/strict')
const policy='CLAUDIA-REDACT-CATEGORY-TOKEN-V1'
const original='🌐 Send to demo@example.org. Keep this literal [EMAIL].'
const outgoing='🌐 Send to the intended recipient. Keep this literal [EMAIL].'
const email='demo@example.org'
async function main(){
 const literal='[EMAIL]'
 const falsePositive=guard(async op=>op==='classify'?{contains_personal_data:true,identifiability:'DIRECT',categories:['EMAIL']}:
  {redaction_policy:policy,redacted_text:literal,plan:[{action:'REDACT',locator_status:'EXACT_UNIQUE',policy_id:policy,replacement_strategy:'CATEGORY_TOKEN',categories:['EMAIL'],start:0,end:literal.length,entity_text:literal,replacement:literal}]})
 await assert.rejects(falsePositive(literal))
 const missed=guard(async()=>({contains_personal_data:false,identifiability:'NONE',categories:[]}))
 await assert.rejects(missed('Contact [EMAIL] or another@example.org'))
 assert.equal(await missed('Contact [EMAIL]'),'Contact [EMAIL]')
 for(const outcome of ['safe','rejected','unsure','malformed','sensitive','altered']){
  const steps=[]
  const screen=guard(async(op,text)=>{
   steps.push(op)
   if(op==='classify'&&text===original)return {contains_personal_data:true,identifiability:'DIRECT',categories:['EMAIL']}
   if(op==='redact'){
    assert.equal(text,original)
    const start=Array.from(text.slice(0,text.indexOf(email))).length
    return {redaction_policy:policy,redacted_text:outcome==='altered'?'unrelated':text.replace(email,'[EMAIL]'),
     plan:[{action:'REDACT',locator_status:'EXACT_UNIQUE',policy_id:policy,replacement_strategy:'CATEGORY_TOKEN',categories:['EMAIL'],start,end:start+email.length,entity_text:email,replacement:'[EMAIL]'}]}
   }
   assert.equal(text,outgoing)
   if(outcome==='rejected')throw Error('Claudia classify HTTP 502 ENFORCEMENT_ONTOLOGY_REJECTED')
   if(outcome==='malformed')return {}
   if(outcome==='sensitive')return {contains_personal_data:true,identifiability:'CONTEXTUAL',categories:['ID']}
   return {contains_personal_data:false,identifiability:outcome==='unsure'?'CONTEXTUAL':'NONE',categories:[]}
  })
  if(outcome==='safe')assert.equal(await screen(original),outgoing)
  else await assert.rejects(screen(original))
  assert.deepEqual(steps,outcome==='altered'?['classify','redact']:['classify','redact','classify'])
 }
 console.log('PASS exact Unicode span, literal markers preserved, outgoing text rechecked, ontology refusal, inconsistent or missing classification, residual data and altered plan')
}
main().catch(e=>{console.error(e.message);process.exitCode=1})
