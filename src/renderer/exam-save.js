/* Async active-exam save transport. Send immediately (no debounce across deadline).
 * Revisions prevent delayed messages overwriting newer drafts. Acknowledgements
 * describe durable commits; pending snapshots are retained until acknowledged.
 */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.PaperdeskExamSave=api})(globalThis,()=>{
 function create({send,onStatus=()=>{},onRejected=()=>{},onError=()=>{}}){let seq=0,acked=0,latest=null;const pending=new Map();let failure=null;
  function push(data){const revision=++seq,snapshot=structuredClone({...data,revision});latest=snapshot;failure=null;onStatus('pending');const p=Promise.resolve().then(()=>send(snapshot)).then(res=>{if(res?.accepted){acked=Math.max(acked,revision);if(revision===seq){failure=null;onStatus('saved')}}else if(revision===seq&&revision>acked){failure={snapshot,error:'考试状态已经变化，未接收此次保存'};onStatus('error');onRejected(res?.state,snapshot)}return res}).catch(err=>{if(revision===seq&&revision>acked){failure={snapshot,error:String(err?.message||err)};onStatus('error');onError(failure)}return {accepted:false,error:String(err?.message||err)}}).finally(()=>pending.delete(revision));pending.set(revision,p);return p}
  async function flush(){while(pending.size)await Promise.all([...pending.values()]);return !failure&&acked>=seq}
  function reset(revision=0){if(pending.size)throw Error('仍有保存请求未确认');seq=acked=Number(revision)||0;latest=null;failure=null}
  return {push,flush,reset,get pending(){return pending.size},get latest(){return latest},get failure(){return failure},get status(){return failure?'error':pending.size&&acked<seq?'pending':'saved'}}
 }
 return {create};
});
