/* Effective time never moves backwards within the running process. Forward wall
 * jumps count as elapsed (including sleep); jumps are observable, not preventable. */
function guardedClock(wall=Date.now,mono=()=>Number(process.hrtime.bigint()/1000000n),onJump=()=>{}){
 let w=wall(),m=mono(),effective=w;return ()=>{const nextW=wall(),nextM=mono(),delta=Math.max(0,nextM-m),skew=nextW-w-delta;effective=Math.max(nextW,effective+delta);if(Math.abs(skew)>3000)onJump({wall_delta_ms:nextW-w,monotonic_delta_ms:delta,skew_ms:skew});w=nextW;m=nextM;return effective}
}
module.exports={guardedClock};
