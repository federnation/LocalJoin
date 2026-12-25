'use strict'
const os=require('node:os')
function qualify(total=os.totalmem(),available=os.freemem(),reserve=3072){
 const ram=Math.floor(total/1048576),budget=Math.max(0,Math.floor(available/1048576)-reserve)
 const tier=total>=32000000000?'Compute':total>=16000000000?'Test':'Client'
 return {tier,ram,budget,limit:tier==='Compute'?Math.max(0,ram-reserve):tier==='Test'?2048:0}
}
function shared(owner,guest,minGuest=1024){
 // WSL memory is a subset of Windows RAM. Both allocations must fit the host.
 return [owner,guest].every(x=>x.limit>=1024)&&owner.budget>=2048&&guest.budget>=minGuest
}
module.exports={qualify,shared}
