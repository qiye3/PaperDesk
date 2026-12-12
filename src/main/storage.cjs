// Entity-level SQLite storage. Large embedded attachments live outside SQLite.
const {DatabaseSync}=require('node:sqlite');
const corrections = require('../shared/corrections.js');
const tags = require('../shared/tags.js');
const mistakes = require('../shared/mistakes.js');
const daily = require('../shared/daily-question.js');
const coding = require('../shared/coding.js');
const folderOrder = require('../shared/folder-order.js');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const collections=['questions','papers','attempts','folders'];
const LIMIT=256*1024*1024;
function validateState(s){
 if(!s||typeof s!=='object'||!collections.every(k=>Array.isArray(s[k])))throw Error('无效的工作区结构');
 if(s.active&&!Array.isArray(s.active.questions))throw Error('无效的考试记录');
 for(const k of ['questions','papers','attempts']){const ids=new Set();for(const item of s[k]){if(!item||typeof item.id!=='string'||!item.id||ids.has(item.id))throw Error(`${k} 存在无效或重复 ID`);ids.add(item.id)}}
 if(s.folders.some(x=>typeof x!=='string'))throw Error('文件夹结构错误');
 corrections.validate(s);
 tags.validate(s);
 mistakes.validate(s);
 daily.validate(s);
 coding.validateState(s);
 folderOrder.validate(s);
}
function openStore(file){
 const dir=path.dirname(file),assets=path.join(dir,'assets');fs.mkdirSync(assets,{recursive:true});
 const db=new DatabaseSync(file);
 db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; CREATE TABLE IF NOT EXISTS workspace (id INTEGER PRIMARY KEY CHECK(id=1), payload TEXT NOT NULL, updated_at TEXT NOT NULL); CREATE TABLE IF NOT EXISTS metadata(key TEXT PRIMARY KEY, payload TEXT NOT NULL); CREATE TABLE IF NOT EXISTS entities(kind TEXT NOT NULL,id TEXT NOT NULL,position INTEGER NOT NULL,payload TEXT NOT NULL,PRIMARY KEY(kind,id)); CREATE INDEX IF NOT EXISTS entities_order ON entities(kind,position);');
 // Reversible data URI replacement inside individual JSON strings, including Markdown image links.
 const dataPattern=/data:(image\/(?:png|jpeg|gif|webp)|application\/pdf);base64,([A-Za-z0-9+/=]+)/g;
 const refPattern=/pdasset:v2:([a-f0-9]{64}):(image\/(?:png|jpeg|gif|webp)|application\/pdf):end/g;
 const cache=new Map();
 function pack(json){return json.replace(dataPattern,(_,mime,b64)=>{const bytes=Buffer.from(b64,'base64');const hash=crypto.createHash('sha256').update(bytes).digest('hex');const f=path.join(assets,hash);if(!fs.existsSync(f)){const tmp=f+'.tmp-'+process.pid;fs.writeFileSync(tmp,bytes,{mode:0o600});fs.renameSync(tmp,f)}return `pdasset:v2:${hash}:${mime}:end`})}
 function unpack(json){return json.replace(refPattern,(_,hash,mime)=>{const data=fs.readFileSync(path.join(assets,hash));return `data:${mime};base64,${data.toString('base64')}`})}
 const getMeta=db.prepare('SELECT payload FROM metadata WHERE key=?'),setMeta=db.prepare('INSERT INTO metadata(key,payload) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET payload=excluded.payload WHERE payload<>excluded.payload');
 const deleteMeta=db.prepare('DELETE FROM metadata WHERE key=?');
 const selectRows=db.prepare('SELECT id,position,payload FROM entities WHERE kind=? ORDER BY position');
 const setRow=db.prepare('INSERT INTO entities(kind,id,position,payload) VALUES(?,?,?,?) ON CONFLICT(kind,id) DO UPDATE SET position=excluded.position,payload=excluded.payload WHERE position<>excluded.position OR payload<>excluded.payload');
 const delRow=db.prepare('DELETE FROM entities WHERE kind=? AND id=?');
 function save(s){validateState(s);const all=JSON.stringify(s);if(Buffer.byteLength(all)>LIMIT)throw Error('工作区超过 256 MB，请先导出备份');
  const meta=Object.fromEntries(Object.entries(s).filter(([k])=>!collections.includes(k)&&k!=='active'&&k!=='formDrafts'));const pending=new Map();
  db.exec('BEGIN IMMEDIATE');try{setMeta.run('workspace',pack(JSON.stringify(meta)));
   if (Object.hasOwn(s, 'formDrafts')) {
    saveFormDrafts(s.formDrafts);
   } else {
    deleteMeta.run('formDrafts');
   }
   setMeta.run('active',pack(JSON.stringify(s.active??null)));for(const kind of collections){const existing=new Set(selectRows.all(kind).map(x=>x.id));s[kind].forEach((item,pos)=>{const id=kind==='folders'?item:item.id, key=kind+'\0'+id,raw=JSON.stringify(item);existing.delete(id);pending.set(key,{raw,pos});const old=cache.get(key);if(!old||old.raw!==raw||old.pos!==pos)setRow.run(kind,id,pos,pack(raw))});for(const id of existing)delRow.run(kind,id)}db.exec('COMMIT');cache.clear();for(const [k,v] of pending)cache.set(k,v);return true}catch(err){db.exec('ROLLBACK');throw err}}
 function load(){const meta=getMeta.get('workspace');if(!meta)return null;const s=JSON.parse(unpack(meta.payload));
  const storedDrafts = getMeta.get('formDrafts');
  if (storedDrafts) {
   s.formDrafts = JSON.parse(unpack(storedDrafts.payload));
  }
  const active=getMeta.get('active');if(active)s.active=JSON.parse(unpack(active.payload));cache.clear();for(const kind of collections)s[kind]=selectRows.all(kind).map(row=>{const raw=unpack(row.payload);cache.set(kind+'\0'+row.id,{raw,pos:row.position});return JSON.parse(raw)});return s}
 // Keep original V1 row intact; migration commits only after all entities and assets are written.
 if(!getMeta.get('workspace')){const legacy=db.prepare('SELECT payload FROM workspace WHERE id=1').get();if(legacy){try{save(JSON.parse(legacy.payload))}catch(err){db.close();throw Error('V1 数据迁移失败，旧数据已保留：'+err.message)}}}
 function saveActive(s){const raw=JSON.stringify(s.active??null);if(Buffer.byteLength(raw)>LIMIT)throw Error('考试数据超限');setMeta.run('active',pack(raw));return true}
 function saveFormDrafts(drafts) {
  const raw = JSON.stringify(drafts);
  if (Buffer.byteLength(raw) > LIMIT) {
   throw Error('录题草稿超过 256 MB，请保存或丢弃不再使用的草稿');
  }
  setMeta.run('formDrafts', pack(raw));
 }
 return {load,save,saveActive,saveFormDrafts,close(){db.close()}};
}
module.exports={openStore,validateState};
