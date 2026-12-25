'use strict'
require('./isolation101.cjs').enforce(false)
const ticket=require('node:fs').readFileSync(0,'ascii')
if(!/^[a-f0-9]{64}$/.test(ticket)||!process.env.LJ_ADDRESS)throw Error('Use start-linux.sh')
require('./app.cjs').start(ticket,process.env.LJ_ADDRESS)