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
 let cache = new Map();
 function pack(json){return json.replace(dataPattern,(_,mime,b64)=>{const bytes=Buffer.from(b64,'base64');const hash=crypto.createHash('sha256').update(bytes).digest('hex');const f=path.join(assets,hash);if(!fs.existsSync(f)){const tmp=f+'.tmp-'+process.pid;fs.writeFileSync(tmp,bytes,{mode:0o600});fs.renameSync(tmp,f)}return `pdasset:v2:${hash}:${mime}:end`})}
 function unpack(json){return json.replace(refPattern,(_,hash,mime)=>{const data=fs.readFileSync(path.join(assets,hash));return `data:${mime};base64,${data.toString('base64')}`})}
 const getMeta=db.prepare('SELECT payload FROM metadata WHERE key=?'),setMeta=db.prepare('INSERT INTO metadata(key,payload) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET payload=excluded.payload WHERE payload<>excluded.payload');
 const deleteMeta=db.prepare('DELETE FROM metadata WHERE key=?');
 const selectRows=db.prepare('SELECT id,position,payload FROM entities WHERE kind=? ORDER BY position');
 const setRow=db.prepare('INSERT INTO entities(kind,id,position,payload) VALUES(?,?,?,?) ON CONFLICT(kind,id) DO UPDATE SET position=excluded.position,payload=excluded.payload WHERE position<>excluded.position OR payload<>excluded.payload');
 const delRow=db.prepare('DELETE FROM entities WHERE kind=? AND id=?');
 // 只在访问对应字段时读取附件。缓存和桌面首屏都使用 SQLite 中的短引用。
 const previews = [];
 const fieldTokens = new Map();
 function decodeEntity(payload, paths) {
  const entity = JSON.parse(payload);
  function visit(object, prefix) {
   for (const key of Object.keys(object)) {
    const value = object[key];
    if (value && typeof value === 'object') {
     visit(value, [...prefix, key]);
    } else if (typeof value === 'string' && value.includes('pdasset:v2:')) {
     paths.push([...prefix, key]);
     Object.defineProperty(object, key, {
      enumerable: true, configurable: true,
      get: () => unpack(value),
      set(next) {
       Object.defineProperty(this, key, {value: next, writable: true, enumerable: true, configurable: true});
      },
     });
    }
   }
  }
  visit(entity, []);
  return entity;
 }

 function preview(state) {
  const fields = [];
  const snapshot = {...state};
  for (const kind of ['papers', 'attempts']) {
   snapshot[kind] = state[kind].map((item, index) => {
    const row = cache.get(kind + '\0' + item.id);
    if (!row?.paths?.length) {
     return item;
    }
    const compact = JSON.parse(row.payload);
    for (const path of row.paths) {
     const value = path.reduce((value, key) => value[key], compact);
     if (!fieldTokens.has(value)) {
      fieldTokens.set(value, previews.length);
      previews.push(value);
     }
     const token = fieldTokens.get(value);
     fields.push({path: [kind, index, ...path], token});
    }
    return compact;
   });
  }
  return {snapshot, fields};
 }

 function resolveField(token) {
  if (!Number.isInteger(token) || !Object.hasOwn(previews, token)) {
   throw Error('附件引用已过期，请重新打开工作区');
  }
  return unpack(previews[token]);
 }

 function metadata(state) {
  return Object.fromEntries(Object.entries(state).filter(([key]) =>
   !collections.includes(key) && key !== 'active' && key !== 'formDrafts'));
 }

 function checkSize(bytes) {
  if (bytes > LIMIT) {
   throw Error('工作区超过 256 MB，请先导出备份');
  }
 }

 // 计算展开后的 UTF-8 字节数，不把完整工作区拼成一个巨型字符串。
 function expandedSize(payload) {
  let bytes = Buffer.byteLength(payload);
  for (const [ref, hash, mime] of payload.matchAll(refPattern)) {
   const size = fs.statSync(path.join(assets, hash)).size;
   bytes += 4 * Math.ceil(size / 3) + ('data:' + mime + ';base64,').length - ref.length;
  }
  return bytes;
 }

 function baseSize(state) {
  const skeleton = {...state};
  for (const kind of collections) {
   skeleton[kind] = [];
  }
  return Buffer.byteLength(JSON.stringify(skeleton)) +
   collections.reduce((size, kind) => size + Math.max(0, state[kind].length - 1), 0);
 }

 function savePreferences(state) {
  let bytes = baseSize(state);
  for (const row of cache.values()) {
   bytes += row.bytes;
  }
  checkSize(bytes);
  setMeta.run('workspace', pack(JSON.stringify(metadata(state))));
 }

 const selectIds = db.prepare('SELECT id FROM entities WHERE kind=?');
 function save(state, previousExamState) {
  validateState(state);
  let bytes = baseSize(state);
  checkSize(bytes);
  const pending = new Map();
  db.exec('BEGIN IMMEDIATE');
  try {
   setMeta.run('workspace', pack(JSON.stringify(metadata(state))));
   if (Object.hasOwn(state, 'formDrafts')) {
    saveFormDrafts(state.formDrafts);
   } else {
    deleteMeta.run('formDrafts');
   }
   setMeta.run('active', pack(JSON.stringify(state.active ?? null)));
   for (const kind of collections) {
    const existing = new Set(selectIds.all(kind).map(row => row.id));
    state[kind].forEach((item, pos) => {
     const id = kind === 'folders' ? item : item.id;
     const key = kind + '\0' + id;
     existing.delete(id);
     // 考试状态切换只替换 active 或在历史末尾追加，旧记录未被编辑。
     const old = cache.get(key);
     if (old && old.pos === pos && previousExamState?.[kind][pos] === item) {
      pending.set(key, old);
      bytes += old.bytes;
      checkSize(bytes);
      return;
     }
     const raw = JSON.stringify(item);
     const length = Buffer.byteLength(raw);
     bytes += length;
     checkSize(bytes);
     const payload = raw.includes('data:') ? pack(raw) : raw;
     if (!old || old.payload !== payload || old.pos !== pos) {
      setRow.run(kind, id, pos, payload);
     }
     const row = {payload, pos, bytes: length};
     if (old?.payload === payload) {
      row.paths = old.paths;
     } else if ((kind === 'papers' || kind === 'attempts') && payload.includes('pdasset:v2:')) {
      row.paths = [];
      decodeEntity(payload, row.paths);
     }
     pending.set(key, row);
    });
    for (const id of existing) {
     delRow.run(kind, id);
    }
   }
   db.exec('COMMIT');
   cache = pending;
   return true;
  } catch (error) {
   db.exec('ROLLBACK');
   throw error;
  }
 }

 function load() {
  const meta = getMeta.get('workspace');
  if (!meta) {
   return null;
  }
  const state = JSON.parse(unpack(meta.payload));
  for (const key of ['formDrafts', 'active']) {
   const row = getMeta.get(key);
   if (row) {
    state[key] = JSON.parse(unpack(row.payload));
   }
  }
  cache.clear();
  for (const kind of collections) {
   state[kind] = [];
   for (const {id, position, payload} of selectRows.iterate(kind)) {
    const row = {payload, pos: position, bytes: expandedSize(payload)};
    cache.set(kind + '\0' + id, row);
    if ((kind === 'papers' || kind === 'attempts') && payload.includes('pdasset:v2:')) {
     row.paths = [];
     state[kind].push(decodeEntity(payload, row.paths));
    } else {
     state[kind].push(JSON.parse(unpack(payload)));
    }
   }
  }
  return state;
 }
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
 return {load, preview, resolveField, savePreferences, save, saveActive,saveFormDrafts,close(){db.close()}};
}
module.exports={openStore,validateState};
