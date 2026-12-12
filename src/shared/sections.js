/* Optional consecutive, non-returnable timed sections; ordinary papers unaffected. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.PaperdeskSections=api})(globalThis,()=>{
 function groups(questions){const blocks=[];for(let i=0;i<questions.length;i++){const name=String(questions[i].section||'').trim();const last=blocks.at(-1);if(last?.name===name)last.end=i+1;else blocks.push({name,start:i,end:i+1})}return blocks}
 function plan(questions,config,minutes){if(config===undefined||config===null||config.length===0)return null;if(!Array.isArray(config))throw Error('分区计时配置必须为数组');const blocks=groups(questions);if(blocks.some(b=>!b.name)||new Set(blocks.map(b=>b.name)).size!==blocks.length||blocks.length!==config.length)throw Error('独立计时要求所有题目都有分区，且同一分区连续排列');let sum=0;const sections=blocks.map((b,i)=>{const c=config[i];if(c?.name!==b.name||!Number.isInteger(c.minutes)||c.minutes<1||c.minutes>1440)throw Error('分区名称、顺序或时长无效');sum+=c.minutes;return {...b,minutes:c.minutes}});if(sum!==Number(minutes))throw Error('各分区分钟数之和必须等于全卷时长');return sections}
 function initialize(a,start){const p=!a.practice&&plan(a.questions,a.sectionTiming,a.minutes);if(!p)return;Object.assign(a,{sections:p,sectionIndex:0,sectionStart:start,sectionDeadline:start+p[0].minutes*60000,sectionHistory:[]})}
 function active(a){return a.sections?.[a.sectionIndex]||null}
 function allowed(a,i){const s=active(a);return !s||(i>=s.start&&i<s.end)}
 function finish(attempt, at, reason) {
  const section = active(attempt);
  if (!section || attempt.sectionHistory?.some(record => record.index === attempt.sectionIndex)) {
   return;
  }
  attempt.sectionHistory ??= [];
  const record = {index: attempt.sectionIndex, name: section.name, start: attempt.sectionStart, finish: at, reason};
  if (attempt.sectionPausedMilliseconds) {
   record.pausedMilliseconds = attempt.sectionPausedMilliseconds;
  }
  attempt.sectionHistory.push(record);
 }
 function advance(attempt, at, reason) {
  if (!active(attempt)) {
   throw Error('没有计时分区');
  }
  finish(attempt, at, reason);
  if (attempt.sectionIndex === attempt.sections.length - 1) {
   return false;
  }
  attempt.sectionIndex++;
  attempt.sectionPausedMilliseconds = 0;
  const section = active(attempt);
  attempt.index = section.start;
  attempt.sectionStart = at;
  attempt.sectionDeadline = at + section.minutes * 60000;
  attempt.deadline = at + attempt.sections.slice(attempt.sectionIndex).reduce((total, item) => total + item.minutes, 0) * 60000;
  return true;
 }
 return {groups,plan,initialize,active,allowed,finish,advance};
});
