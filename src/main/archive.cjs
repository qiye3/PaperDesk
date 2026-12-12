// ZIP32 (stored or deflated entries); no archive extraction to disk.
const zlib=require('node:zlib');const crypto=require('node:crypto');
const LIMIT=80*1024*1024, ENTRY=20*1024*1024, COUNT=2000;
const table=Uint32Array.from({length:256},(_,n)=>{for(let i=0;i<8;i++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0});
function crc32(buf){let c=0xffffffff;for(const n of buf)c=table[(c^n)&255]^(c>>>8);return (c^0xffffffff)>>>0}
function validName(n){return typeof n==='string'&&n.length>0&&n.length<500&&!n.includes('\\')&&!n.includes('\0')&&!n.startsWith('/')&&!/^[A-Za-z]:/.test(n)&&!n.split('/').some(x=>x==='..'||x==='.')}
function writeZip(entries,limits={}){
 const {totalLimit=LIMIT,entryLimit=ENTRY,countLimit=COUNT}=limits;
  if(!Array.isArray(entries)||entries.length>countLimit)throw Error('ZIP 文件数量超限');
  let local=[],central=[],offset=0,total=0;const seen=new Set();
  for(const entry of entries){const n=entry.name;if(!validName(n)||n.endsWith('/')||seen.has(n))throw Error('非法或重复的 ZIP 路径');seen.add(n);const name=Buffer.from(n),data=Buffer.isBuffer(entry.data)?entry.data:Buffer.from(entry.data??'');total+=data.length;if(data.length>entryLimit||total>totalLimit)throw Error('ZIP 内容超限');const crc=crc32(data),l=Buffer.alloc(30),c=Buffer.alloc(46);l.writeUInt32LE(0x04034b50,0);l.writeUInt16LE(20,4);l.writeUInt16LE(0x800,6);l.writeUInt32LE(crc,14);l.writeUInt32LE(data.length,18);l.writeUInt32LE(data.length,22);l.writeUInt16LE(name.length,26);c.writeUInt32LE(0x02014b50,0);c.writeUInt16LE(20,4);c.writeUInt16LE(20,6);c.writeUInt16LE(0x800,8);c.writeUInt32LE(crc,16);c.writeUInt32LE(data.length,20);c.writeUInt32LE(data.length,24);c.writeUInt16LE(name.length,28);c.writeUInt32LE(offset,42);local.push(l,name,data);central.push(c,name);offset+=l.length+name.length+data.length;}
  const cd=Buffer.concat(central),end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(entries.length,8);end.writeUInt16LE(entries.length,10);end.writeUInt32LE(cd.length,12);end.writeUInt32LE(offset,16);return Buffer.concat([...local,cd,end]);
}
function readZip(bytes,limits={}){
 const {totalLimit=LIMIT,entryLimit=ENTRY,countLimit=COUNT}=limits;
 const b=Buffer.from(bytes);if(b.length>totalLimit+32*1024*1024||b.length<22)throw Error('ZIP 文件大小不支持');let end=-1;for(let p=b.length-22;p>=Math.max(0,b.length-65557);p--){if(b.readUInt32LE(p)===0x06054b50&&p+22+b.readUInt16LE(p+20)===b.length){end=p;break}}if(end<0)throw Error('ZIP 目录损坏');if(b.readUInt16LE(end+4)||b.readUInt16LE(end+6))throw Error('不支持分卷 ZIP');const count=b.readUInt16LE(end+10),size=b.readUInt32LE(end+12);let p=b.readUInt32LE(end+16),total=0;const dirEnd=p+size;if(count>countLimit||dirEnd>end)throw Error('ZIP 目录超限');const out=new Map();
 for(let i=0;i<count;i++){if(p+46>dirEnd||b.readUInt32LE(p)!==0x02014b50)throw Error('ZIP 目录无效');const flags=b.readUInt16LE(p+8),method=b.readUInt16LE(p+10),crc=b.readUInt32LE(p+16),packed=b.readUInt32LE(p+20),raw=b.readUInt32LE(p+24),nl=b.readUInt16LE(p+28),xl=b.readUInt16LE(p+30),cl=b.readUInt16LE(p+32),off=b.readUInt32LE(p+42);if(p+46+nl+xl+cl>dirEnd)throw Error('ZIP 目录不完整');const name=b.toString('utf8',p+46,p+46+nl);p+=46+nl+xl+cl;if(!validName(name)||out.has(name))throw Error('ZIP 路径非法或重复');if(name.endsWith('/'))continue;total+=raw;if(flags&1||![0,8].includes(method)||raw>entryLimit||total>totalLimit)throw Error('ZIP 加密、压缩方式或文件大小不支持');if(off+30>b.length||b.readUInt32LE(off)!==0x04034b50)throw Error('ZIP 文件头错误');const start=off+30+b.readUInt16LE(off+26)+b.readUInt16LE(off+28);if(start+packed>b.length)throw Error('ZIP 内容越界');const d=method===0?b.subarray(start,start+packed):zlib.inflateRawSync(b.subarray(start,start+packed),{maxOutputLength:entryLimit});if(d.length!==raw||crc32(d)!==crc)throw Error('ZIP 内容校验失败');out.set(name,d);}
 if(out.has('checksums.json')){let manifest;try{manifest=JSON.parse(out.get('checksums.json').toString('utf8'))}catch{throw Error('校验清单无效')}if(manifest.algorithm!=='sha256'||!manifest.files||typeof manifest.files!=='object'||Array.isArray(manifest.files))throw Error('校验清单无效');const names=[...out.keys()].filter(n=>n!=='checksums.json');if(names.length!==Object.keys(manifest.files).length||names.some(n=>!Object.hasOwn(manifest.files,n)||crypto.createHash('sha256').update(out.get(n)).digest('hex')!==manifest.files[n]))throw Error('SHA-256 文件完整性校验失败')}
 return out;
}
function decodeDataUri(value){const m=String(value).match(/^data:([^;,]+);base64,([A-Za-z0-9+/=]+)$/);if(!m)throw Error('附件格式无效');return Buffer.from(m[2],'base64')}
function safeBase(s){return String(s).replace(/[\\/:*?"<>|\u0000-\u001f]/g,'_').slice(0,150)||'attachment'}
function addChecksums(entries){const files=Object.fromEntries(entries.map(e=>[e.name,crypto.createHash('sha256').update(e.data).digest('hex')]));return [...entries,{name:'checksums.json',data:JSON.stringify({algorithm:'sha256',files},null,2)}]}
// Preserve Markdown text while moving embedded image bytes into portable files.
function externalizer(){const assets=new Map();function text(s){return String(s).replace(/data:image\/(png|jpeg|gif|webp);base64,([A-Za-z0-9+/=]+)/g,(_,mime,b64)=>{const d=Buffer.from(b64,'base64'),name='assets/'+crypto.createHash('sha256').update(d).digest('hex')+'.'+(mime==='jpeg'?'jpg':mime);assets.set(name,d);return name})}function obj(v){if(typeof v==='string')return text(v);if(Array.isArray(v))return v.map(obj);if(v&&typeof v==='object')return Object.fromEntries(Object.entries(v).map(([k,x])=>[k,obj(x)]));return v}return {text,obj,entries:()=>[...assets].map(([name,data])=>({name,data}))}}
function submissionEntries(at,markdown){const ext=externalizer(),attachments=at.attachments||at.questions.map(()=>[]),entries=[];const cleanAttachments=attachments.map((files,i)=>files.map((f,j)=>{const name=`attachments/q${String(i+1).padStart(3,'0')}/${j+1}_${safeBase(f.name)}`;entries.push({name,data:decodeDataUri(f.data)});return {name:f.name,time:f.time,path:name,rotation:Number(f.rotation)||0}}));const record=ext.obj({...at,schema_version:2,kind:'submission',attachments:cleanAttachments});const index=cleanAttachments.flatMap((files,i)=>files.map(f=>`- 第 ${at.questions[i]?.number||i+1} 题：[${f.name}](${f.path})${f.rotation?'（显示旋转 '+f.rotation+'°）':''}`));const md=ext.text(markdown)+(index.length?'\n\n## 附件索引\n\n'+index.join('\n')+'\n':'');return addChecksums([{name:'submission.md',data:md},{name:'submission.json',data:JSON.stringify(record,null,2)},...entries,...ext.entries()])}
function bankEntries(questions){if(!Array.isArray(questions))throw Error('题库结构错误');const ext=externalizer();const manifest={schema_version:2,kind:'question_bank',questions:ext.obj(questions)};return addChecksums([{name:'bank.json',data:JSON.stringify(manifest,null,2)},...ext.entries()])}
function paperEntries(paper) {
 const ext = externalizer();
 function redact(question) {
  const {solution, explain, rubric, note, ...rest} = question;
  return {...rest, subquestions: (question.subquestions || []).map(redact)};
 }
 const manifest = {
  schema_version: 2, kind: 'exam', paper_id: paper.sourcePaperId || paper.id,
  title: paper.title, minutes: paper.minutes, strict: paper.strict,
  questions: ext.obj((paper.questions || []).map(redact)),
 };
 if (paper.questionOrder !== undefined) {
  manifest.question_order = paper.questionOrder;
 }
 if (paper.sectionTiming?.length) {
  manifest.section_timing = paper.sectionTiming;
 }
 return addChecksums([{name: 'paper.json', data: JSON.stringify(manifest, null, 2)}, ...ext.entries()]);
}
module.exports={readZip,writeZip,submissionEntries,bankEntries,paperEntries,addChecksums,crc32,validName};
