/* Shared import protocol. Canonical manifests are JSON; Markdown uses simple front matter. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.PaperdeskProtocol=api})(globalThis,()=>{
 const TYPES={written:'解答题',single:'单选题',multiple:'多选题',fill:'填空题',composite:'综合题',code:'代码题'};
 const asType=t=>TYPES[t]||t||'解答题';
 const fail=msg=>{throw Error(msg)};
 const parseMD=raw=>{let text=String(raw).replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n'),meta={};const header=text.match(/^---[ \t]*\n([\s\S]*?)\n---[ \t]*(?:\n|$)/);if(header){for(const line of header[1].split('\n')){const m=line.match(/^([\w-]+):\s*(.*)$/);if(m)meta[m[1]]=m[2].replace(/^(['"])(.*)\1$/,'$2')}text=text.slice(header[0].length)}
  let fields={stem:'',solution:'',explain:''},section='stem',fenced=false;const names={'题干':'stem','参考答案':'solution','题解':'explain'};
  for(const line of text.split('\n')){if(/^\s*```/.test(line))fenced=!fenced;const m=!fenced&&line.match(/^##\s+(题干|参考答案|题解)\s*$/);if(m){section=names[m[1]];continue}fields[section]+=line+'\n'}for(const k in fields)fields[k]=fields[k].trim();
  return {...fields,id:meta.id,title:meta.title||fields.stem.match(/^#\s+(.+)$/m)?.[1],type:asType(meta.type),folder:meta.folder,level:meta.difficulty?Number(meta.difficulty):undefined,tags:(meta.tags||'').replace(/^\[|\]$/g,'').split(/[,，]/).map(x=>x.trim().replace(/^(['"])(.*)\1$/,'$2')).filter(Boolean),score:meta.score===undefined?undefined:Number(meta.score),minutes:meta.estimated_minutes===undefined?undefined:Number(meta.estimated_minutes),source:meta.source||'Markdown 导入'};
 };
 function resolve(base,relative){if(!relative||/^[a-z]+:/i.test(relative)||relative.startsWith('/')||relative.includes('\\'))return null;const out=base.split('/').slice(0,-1);for(const part of relative.split('/')){if(part==='..'){if(!out.length)return null;out.pop()}else if(part!=='.'&&part)out.push(part)}return out.join('/')}
 function images(text,base,map){return String(text||'').replace(/!\[([^\]]*)\]\(([^)]+)\)/g,(all,alt,uri)=>{if(/^data:image\/(png|jpeg|gif|webp);base64,[A-Za-z0-9+/=]+$/.test(uri))return all;const asset=map.get(resolve(base,uri))||map.get(uri);if(!asset?.data||!asset.data.startsWith('data:image/'))throw Error('缺少或不支持的题目图片：'+uri);return `![${alt}](${asset.data})`})}
 function readManifest(entries,filename,kind){const map=new Map(entries.map(e=>[e.name,e]));const raw=map.get(filename)?.text||(filename==='paper.json'?map.get('paper.yaml')?.text:null);if(!raw)fail('缺少 '+filename);let manifest;try{manifest=JSON.parse(raw)}catch{fail(filename+' 需要 UTF-8 JSON（旧版 .yaml 文件只支持 JSON 内容）')}if(!manifest||typeof manifest!=='object')fail('无效清单');if(manifest.schema_version!==undefined&&![1,2].includes(manifest.schema_version))fail('不支持的协议版本');if(manifest.kind&&manifest.kind!==kind)fail('文件包类型不匹配');return {map,manifest}}
 function validateQuestion(raw, depth = 0) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
   throw Error('题目必须是对象');
  }
  if (typeof raw.stem !== 'string' || !raw.stem.trim()) {
   throw Error('题干不能为空');
  }
  for (const field of ['tags', 'options', 'subquestions', 'paperOrigins']) {
   if (raw[field] !== undefined && !Array.isArray(raw[field])) {
    throw Error(field + ' 必须是数组');
   }
  }
  for (const origin of raw.paperOrigins || []) {
   if (!origin || typeof origin.paperKey !== 'string' || !origin.paperKey || typeof origin.questionId !== 'string' || !origin.questionId || typeof origin.partId !== 'string') {
    throw Error('题目试卷来源关系无效');
   }
  }
  if (raw.score !== undefined && (!Number.isFinite(Number(raw.score)) || Number(raw.score) < 0)) {
   throw Error('分值必须为非负数');
  }
  const question = {...raw, type: asType(raw.type)};
  if (question.type === '代码题') {
   const coding = typeof module === 'object' && module.exports ? require('../shared/coding.js') : globalThis.PaperdeskCoding;
   question.coding = coding.normalize(raw.coding);
  }
  if (!raw.subquestions?.length) {
   return question;
  }
  if (depth > 0) {
   throw Error('不支持多层小问');
  }
  const children = raw.subquestions.map((part, index) => {
   const child = validateQuestion(part, depth + 1);
   const id = child.id || 'part' + (index + 1);
   if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{1,80}$/.test(id)) {
    throw Error('小问 ID 无效');
   }
   if (child.score === undefined) {
    throw Error('小问必须设置分值');
   }
   return {...child, id};
  });
  if (new Set(children.map(child => child.id)).size !== children.length) {
   throw Error('小问 ID 重复');
  }
  const score = children.reduce((total, child) => total + Number(child.score), 0);
  if (question.score !== undefined && Math.abs(Number(question.score) - score) > 1e-9) {
   throw Error('综合题总分与小问分值之和不一致');
  }
  return {...question, type: '综合题', score, subquestions: children};
 }

 function resolveQuestionFiles(item, map, parent = '') {
  const entry = typeof item === 'string' ? {file: item} : item;
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
   throw Error('题目清单项错误');
  }
  const base = entry.file || parent || 'paper.json';
  let raw = {};
  if (entry.file) {
   const file = map.get(entry.file);
   if (!file?.text) {
    throw Error('缺少题目文件 ' + entry.file);
   }
   raw = parseMD(file.text);
  }
  const question = {...raw, ...entry};
  delete question.file;
  const fields = ['stem', 'solution', 'explain'];
  for (const field of ['note', 'rubric']) {
   if (question[field] !== undefined) {
    fields.push(field);
   }
  }
  for (const field of fields) {
   question[field] = images(question[field], base, map);
  }
  if (Array.isArray(question.subquestions)) {
   question.subquestions = question.subquestions.map(child => resolveQuestionFiles(child, map, base));
  }
  return question;
 }

 function resolveQuestion(item, map) {
  return validateQuestion(resolveQuestionFiles(item, map));
 }
 function checkIds(qs){const ids=qs.map(q=>q.id).filter(Boolean);if(new Set(ids).size!==ids.length)fail('题目 ID 重复')}
 function readExam(entries) {
  const {map, manifest} = readManifest(entries, 'paper.json', 'exam');
  if (!Array.isArray(manifest.questions) || !manifest.questions.length) {
   fail('试卷缺少 questions');
  }
  const questions = manifest.questions.map(question => resolveQuestion(question, map));
  checkIds(questions);
  if (manifest.schema_version === 2) {
   const valid = id => typeof id === 'string' && /^[A-Za-z0-9_-]{1,80}$/.test(id);
   if (!valid(manifest.paper_id)) {
    fail('V2 试卷需要稳定 paper_id');
   }
   for (const question of questions) {
    if (!valid(question.id)) {
     fail('V2 题目 ID 无效');
    }
    if ((question.subquestions || []).some(part => !valid(part.id))) {
     fail('V2 小问 ID 无效');
    }
   }
  }
  if (manifest.minutes !== undefined && (!Number.isFinite(Number(manifest.minutes)) || manifest.minutes < 1 || manifest.minutes > 1440)) {
   fail('考试时长应为 1–1440 分钟');
  }
  if (manifest.question_order !== undefined && !['fixed', 'random'].includes(manifest.question_order)) {
   fail('题目顺序须为 fixed 或 random');
  }
  if (manifest.section_timing !== undefined) {
   const sections = typeof module === 'object' && module.exports ? require('../shared/sections.js') : globalThis.PaperdeskSections;
   sections.plan(questions, manifest.section_timing, Number(manifest.minutes));
  }
  return {...manifest, questions};
 }
 function readBank(entries){const {map,manifest:m}=readManifest(entries,'bank.json','question_bank');if(!Array.isArray(m.questions))fail('题库缺少 questions');const questions=m.questions.map(x=>resolveQuestion(x,map));checkIds(questions);return questions}
 function readSolution(entries){const {manifest:m}=readManifest(entries,'solution.json','solution');if(typeof m.paper_id!=='string'||!m.paper_id||!Array.isArray(m.solutions))fail('题解包需要 paper_id 和 solutions');const seen=new Set();for(const row of m.solutions){if(typeof row.question_id!=='string'||!row.question_id||row.part_id!==undefined&&typeof row.part_id!=='string')fail('题解编号无效');const k=row.question_id+'\0'+(row.part_id||'');if(seen.has(k))fail('题解编号重复');seen.add(k);for(const f of ['solution','explain','rubric'])if(row[f]!==undefined&&typeof row[f]!=='string')fail('题解字段必须为 Markdown 文本')}return m}
 function expand(questions){return questions.flatMap((q,i)=>{if(!q.subquestions?.length)return [{...q,number:String(i+1),sourceQuestionId:q.id}];return q.subquestions.map((p,j)=>({...p,id:q.id+'--'+p.id,sourceQuestionId:q.id,partId:p.id,number:`${i+1}.${j+1}`,section:q.section||'',title:q.title+' · '+(p.title||`小问 ${j+1}`),stem:q.stem+'\n\n---\n\n'+p.stem,folder:q.folder,tags:[...new Set([...(q.tags||[]),...(p.tags||[])])],level:p.level||q.level,source:q.source,subquestions:[]}))})}
 return {parseMD,readExam,readBank,readSolution,expand,asType,validateQuestion};
});
