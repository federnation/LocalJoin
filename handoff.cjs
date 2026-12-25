'use strict'
const {architecture}=require('./workspace.js')
const {valid}=require('./privacy.cjs')
const {crc32}=require('node:zlib')
const check=x=>{if(!x)throw Error('Incomplete architecture')}
function line(s){
 return valid(s).replace(/[\s\u0000-\u001f]+/gu,' ').trim().replace(/[\\<>\x60*_[\]#!|]/g,'\\$&')
}
function build(snapshot){
 check(snapshot&&Object.keys(snapshot).sort().join()==='change,format,graph,purpose'&&snapshot.format==='LocalJoin-82')
 const {change,graph,purpose}=snapshot
 check(typeof change==='string'&&change.length<=56&&/^[a-z][a-z0-9]*(?:-[a-z0-9]+)+$/.test(change))
 check(typeof purpose==='string'&&purpose.trim().length>=50&&purpose.length<=500)
 const why=line(purpose),{nodes,edges}=architecture(graph)
 check(nodes.length&&new Set(nodes.map(n=>n.name.trim().toLowerCase())).size===nodes.length)
 check(nodes.every(n=>n.status==='Accepted'&&n.decision.trim()&&n.requirement.trim()))
 const capability=change.replace(/^(add|create|implement)-/,'')
 const key=n=>'C'+n.id+' '+line(n.name)
 const byId=id=>key(nodes.find(n=>n.id===id))
 const links=edges.map(e=>'- '+byId(e.from)+' → '+byId(e.to)+(e.label.trim()?' via '+line(e.label):''))
 const proposal=['# Proposal','## Why',why,'## What Changes',nodes.map(n=>'- Implement '+key(n)+' ('+n.kind+').').join('\n'),'## Capabilities','### New Capabilities','- '+capability+' – '+why,'### Modified Capabilities','None.','## Impact','Review the affected interfaces and confirm compatibility with existing callers before deployment.'].join('\n\n')
 const design=['# Design','## Context',why,'## Decisions',...nodes.map(n=>'### '+key(n)+' ('+n.kind+')\n\n'+line(n.decision)),'## Dependencies',links.join('\n')||'No dependency edges recorded.','## Risks and rollback','Review interface changes with their owners. Keep the previous implementation available until the acceptance tests pass.'].join('\n\n')
 const tasks=['# Tasks','## 1. Components',nodes.map((n,i)=>'- [ ] 1.'+(i+1)+' Implement '+key(n)+' and test its acceptance scenario.').join('\n'),'## 2. Integration',[...links.map((s,i)=>'- [ ] 2.'+(i+1)+' Verify '+s.slice(2)), '- [ ] 2.'+(links.length+1)+' Run regression tests and review rollback steps.'].join('\n')].join('\n\n')
 const spec=['# Spec Delta','## Purpose',why,'## ADDED Requirements',...nodes.map(n=>[
  '### Requirement: '+key(n),
  'The system SHALL satisfy the following constraint for '+key(n)+'. '+line(n.requirement),
  '#### Scenario: Verify '+key(n)+'\n- **WHEN** a caller uses '+line(n.name)+' in the proposed workflow\n- **THEN** '+line(n.requirement)
 ].join('\n\n'))].join('\n\n')
 const dir='openspec/changes/'+change+'/'
 return {[dir+'proposal.md']:proposal+'\n',[dir+'design.md']:design+'\n',[dir+'tasks.md']:tasks+'\n',[dir+'specs/'+capability+'/spec.md']:spec+'\n'}
}
// Uncompressed UTF-8 ZIP. All paths originate from build() or a fixed literal.
function zip(snapshot){
 const files={...build(snapshot),'localjoin.json':JSON.stringify(snapshot,null,2)}
 const blocks=[],directory=[]
 let offset=0
 for(const [name,value] of Object.entries(files)){
  const file=Buffer.from(name),data=Buffer.from(value)
  const h=Buffer.alloc(30)
  h.writeUInt32LE(0x04034b50);h.writeUInt16LE(20,4);h.writeUInt16LE(2048,6);h.writeUInt16LE(33,12)
  h.writeUInt32LE(crc32(data),14);h.writeUInt32LE(data.length,18);h.writeUInt32LE(data.length,22);h.writeUInt16LE(file.length,26)
  const d=Buffer.alloc(46)
  d.writeUInt32LE(0x02014b50);d.writeUInt16LE(20,4);h.copy(d,6,4);d.writeUInt32LE(offset,42)
  blocks.push(h,file,data);directory.push(d,file);offset+=h.length+file.length+data.length
 }
 const tail=Buffer.alloc(22),central=Buffer.concat(directory)
 tail.writeUInt32LE(0x06054b50);tail.writeUInt16LE(directory.length/2,8);tail.writeUInt16LE(directory.length/2,10)
 tail.writeUInt32LE(central.length,12);tail.writeUInt32LE(offset,16)
 return Buffer.concat([...blocks,central,tail])
}
module.exports={build,zip}
