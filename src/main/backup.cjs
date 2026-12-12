/* Portable, checksummed logical backup. Keep immutable binary assets once.
 * No extraction of attacker-controlled paths; only verified content hashes.
 */
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {writeZip,readZip,addChecksums}=require('./archive.cjs');
const {validateState}=require('./storage.cjs');
const grading = require('../shared/grading.js');
const LIMITS={totalLimit:256*1024*1024,entryLimit:128*1024*1024,countLimit:20000};
const digest=b=>crypto.createHash('sha256').update(b).digest('hex');
const ref=/pdbackup:v3:([a-f0-9]{64}):(image\/(?:png|jpeg|gif|webp)|application\/pdf):end/g;
function validateRestorableState(s){validateState(s);
 if (s.paperTopics !== undefined) {
  if (!Array.isArray(s.paperTopics)) {
   throw Error('备份试卷专题结构无效');
  }
  const topics = new Map();
  for (const topic of s.paperTopics) {
   if (!topic || typeof topic.id !== 'string' || !topic.id || topics.has(topic.id) || typeof topic.name !== 'string' || !topic.name.trim() || (topic.parentId !== null && typeof topic.parentId !== 'string')) {
    throw Error('备份试卷专题编号或名称无效');
   }
   topics.set(topic.id, topic);
  }
  for (const topic of s.paperTopics) {
   const visited = new Set();
   let current = topic;
   while (current) {
    if (visited.has(current.id)) {
     throw Error('备份试卷专题存在循环');
    }
    visited.add(current.id);
    if (current.parentId && !topics.has(current.parentId)) {
     throw Error('备份试卷专题缺少父目录');
    }
    current = topics.get(current.parentId);
   }
  }
  if (s.papers.some(paper => paper.topicId && !topics.has(paper.topicId))) {
   throw Error('备份试卷引用了不存在的专题');
  }
 }
 for (const attempt of s.attempts) {
  grading.validate(attempt);
  for (const grade of [attempt.grade, attempt.legacyGrade]) {
   if (grade === undefined) {
    continue;
   }
   if (!grade || !Number.isFinite(grade.score) || !Number.isFinite(grade.total) || grade.total < 0 || grade.score < 0 || grade.score > grade.total) {
    throw Error('备份作答评分无效');
   }
  }
 }
 function validatePaperOrigins(question) {
  if (question.paperOrigins === undefined) {
   return;
  }
  if (!Array.isArray(question.paperOrigins)) {
   throw Error('备份题目试卷来源关系无效');
  }
  for (const origin of question.paperOrigins) {
   if (!origin || typeof origin.paperKey !== 'string' || !origin.paperKey || typeof origin.questionId !== 'string' || !origin.questionId || typeof origin.partId !== 'string') {
    throw Error('备份题目试卷来源关系无效');
   }
  }
 }
 if (s.formDrafts !== undefined) {
  if (!s.formDrafts || typeof s.formDrafts !== 'object' || Array.isArray(s.formDrafts)) {
   throw Error('备份录题草稿结构无效');
  }
  for (const draft of Object.values(s.formDrafts)) {
   if (!draft || !draft.fields || !draft.editors || typeof draft.fields !== 'object' || typeof draft.editors !== 'object') {
    throw Error('备份录题草稿不完整');
   }
   for (const editor of Object.values(draft.editors)) {
    if (typeof editor.value !== 'string' || !['source', 'rich'].includes(editor.mode)) {
     throw Error('备份录题编辑器草稿无效');
    }
   }
  }
 }
 for (const paper of s.papers) {
  if (paper.questionOrder !== undefined) {
   require('../shared/paper-order.js').validate(paper.questionOrder);
  }
 }
 const question=q=>{if(!q||typeof q.id!=='string'||typeof q.title!=='string'||typeof q.stem!=='string'||typeof q.folder!=='string'||!Array.isArray(q.tags)||q.tags.some(x=>typeof x!=='string')||!Number.isFinite(q.score)||q.score<0)throw Error('备份题目结构不完整');validatePaperOrigins(q);if(q.subquestions!==undefined&&!Array.isArray(q.subquestions))throw Error('备份小问结构无效');for(const p of q.subquestions||[])question(p)};for(const q of s.questions)question(q);for(const p of s.papers){if(typeof p.title!=='string'||!Array.isArray(p.questions)&&!Array.isArray(p.ids)||!Number.isFinite(p.minutes)||p.minutes<1||p.minutes>1440)throw Error('备份试卷结构无效');if(p.questions)for(const q of p.questions)question(q);if(p.sectionTiming?.length)require('../shared/sections.js').plan(p.questions,p.sectionTiming,p.minutes)}for(const a of s.attempts){if(!Array.isArray(a.questions)||!Array.isArray(a.answers)||!Array.isArray(a.modes)||!Array.isArray(a.times)||!Array.isArray(a.events)||a.answers.length!==a.questions.length||a.modes.length!==a.questions.length||a.times.length!==a.questions.length)throw Error('备份作答记录不完整');for(const q of a.questions)question(q);if(a.attachments&&(!Array.isArray(a.attachments)||a.attachments.length!==a.questions.length||a.attachments.some(x=>!Array.isArray(x)||x.some(f=>typeof f?.data!=='string'||typeof f?.name!=='string'))))throw Error('备份附件结构无效')}if(s.active)throw Error('不能恢复正在进行的考试');return s}
function encodeBackup(state){validateState(state);if(state.active)throw Error('请先完成考试，再备份工作区');const assets=new Map();let json=JSON.stringify(state);if(Buffer.byteLength(json)>256*1024*1024)throw Error('工作区超过当前备份上限');json=json.replace(/data:(image\/(?:png|jpeg|gif|webp)|application\/pdf);base64,([A-Za-z0-9+/=]+)/g,(_,mime,b64)=>{const data=Buffer.from(b64,'base64'),hash=digest(data);assets.set(hash,data);return `pdbackup:v3:${hash}:${mime}:end`});const entries=[{name:'backup.json',data:JSON.stringify({kind:'paperdesk_backup',schema_version:3,created_at:new Date().toISOString()})},{name:'workspace.json',data:json},...[...assets].map(([hash,data])=>({name:'assets/'+hash,data}))];return writeZip(addChecksums(entries),LIMITS)}
function decodeBackup(bytes){const files=readZip(bytes,LIMITS);if(!files.has('checksums.json')||!files.has('backup.json')||!files.has('workspace.json'))throw Error('备份清单不完整');const m=JSON.parse(files.get('backup.json'));if(m.kind!=='paperdesk_backup'||m.schema_version!==3)throw Error('不支持的备份格式');const used=new Set();let total=0;const json=files.get('workspace.json').toString('utf8').replace(ref,(_,hash,mime)=>{const name='assets/'+hash,data=files.get(name);if(!data||digest(data)!==hash)throw Error('备份附件缺失或校验失败');used.add(name);total+=Math.ceil(data.length/3)*4;if(total>256*1024*1024)throw Error('解码后的附件超过上限');return `data:${mime};base64,${data.toString('base64')}`});if(Buffer.byteLength(json)>256*1024*1024)throw Error('解码后的工作区超过上限');for(const name of files.keys())if(!['checksums.json','workspace.json','backup.json'].includes(name)&&!used.has(name))throw Error('备份中存在未引用文件');const s=JSON.parse(json);return validateRestorableState(s)}
function atomicWrite(file,bytes){const tmp=file+'.tmp-'+crypto.randomUUID();try{fs.writeFileSync(tmp,bytes,{mode:0o600,flag:'wx'});const fd=fs.openSync(tmp,'r');try{fs.fsyncSync(fd)}finally{fs.closeSync(fd)}fs.renameSync(tmp,file)}finally{if(fs.existsSync(tmp))fs.unlinkSync(tmp)}}
function pruneBackups(directory, keep = 3) {
 const files = fs.readdirSync(directory, {withFileTypes: true})
  .filter(entry => entry.isFile() && /\.(?:zip|sqlite|json)$/i.test(entry.name))
  .map(entry => ({file: path.join(directory, entry.name), time: fs.statSync(path.join(directory, entry.name)).mtimeMs}))
  .sort((left, right) => right.time - left.time);
 for (const entry of files.slice(keep)) {
  fs.unlinkSync(entry.file);
 }
}
function safetyBackup(dir, state) {
 if (!state) {
  return null;
 }
 const backups = path.join(dir, 'backups');
 fs.mkdirSync(backups, {recursive: true});
 const name = 'before_restore_' + new Date().toISOString().replace(/[:.]/g, '-') + '_' + crypto.randomUUID().slice(0, 8) + '.zip';
 const target = path.join(backups, name);
 atomicWrite(target, encodeBackup(state));
 pruneBackups(backups);
 return target;
}
module.exports={encodeBackup,decodeBackup,atomicWrite,safetyBackup,validateRestorableState,pruneBackups};
