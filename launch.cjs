'use strict'
const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto')
process.chdir(__dirname)
for(const line of fs.readFileSync('SHA256SUMS','utf8').trimEnd().split(/\r?\n/)){
 const [hash,name]=line.split('  ')
 try{if(!name||!/^[a-z0-9][a-z0-9_. -]+$/i.test(name)||!fs.lstatSync(name).isFile()||createHash('sha256').update(fs.readFileSync(name)).digest('hex')!==hash)throw Error()}
 catch{console.error('Release integrity check failed for '+JSON.stringify(name)?.slice(0,128)+'. Rebuild the local source manifest with node prepare-source.cjs.');process.exit(1)}
}
if(process.argv.includes('--check'))console.log('Verified RC143')
else if(process.platform==='linux')throw Error('Use bash start-linux.sh')
else require("./app.cjs").open()
