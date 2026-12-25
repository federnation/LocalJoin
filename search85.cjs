'use strict'
const {catalog,check,bounded,get}=require('./catalog83.cjs')
async function search(term,request=get){
 check(typeof term==='string'&&/^[a-z0-9][a-z0-9._ -]{1,63}$/i.test(term)&&!term.includes('..'),'Enter 2–64 characters of a public model name.')
 const query=new URLSearchParams({search:term,filter:'gguf',limit:'20'})
 const rows=JSON.parse(await bounded(await request('https://huggingface.co/api/models?'+query,AbortSignal.timeout(15000)),524288))
 check(Array.isArray(rows),'Invalid search response')
 const repos=new Set(rows.slice(0,20).map(r=>r?.id).filter(id=>typeof id==='string'&&/^[a-z0-9][\w.-]{0,95}\/[a-z0-9][\w.-]{0,95}$/i.test(id)&&!id.includes('..')))
 return [...repos].map(repo=>({repo,ids:catalog.filter(m=>m.repo===repo).map(m=>m.id)})).sort((a,b)=>b.ids.length-a.ids.length)
}
module.exports={search}