const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {openStore}=require('../src/main/storage.cjs');
const {createExamService}=require('../src/main/exam.cjs');
const {encodeBackup,decodeBackup,safetyBackup,validateRestorableState}=require('../src/main/backup.cjs');
const {guardedClock}=require('../src/main/clock.cjs');
const {readZip,writeZip,paperEntries}=require('../src/main/archive.cjs');
const Sections=require('../src/shared/sections.js'),lib=require('../src/renderer/library-tools.js'),editor=require('../src/renderer/editor-tools.js'),transport=require('../src/renderer/exam-save.js'),protocol=require('../src/renderer/protocol.js');
const image='data:image/png;base64,iVBORw0KGgo=';
const q=(id='q1',section='A')=>({id,section,title:'参数估计 '+id,stem:'数学题 $x^2$。',solution:'无偏估计',explain:'统计推断',note:'方差估计',score:10,type:'解答题',tags:['概率','估计'],folder:'数学/统计',level:3,minutes:10,status:'未练习',fav:false});
const base=()=>({questions:[q()],papers:[],attempts:[],folders:['数学/统计'],settings:{uploadMinutes:2},active:null});
const exam=(questions=[q()],minutes=3,sectionTiming=[])=>({id:'A1',title:'Test',questions,sectionTiming,minutes,practice:false,strict:true,stage:'exam',start:0,deadline:minutes*60000,answers:questions.map(()=>''),modes:questions.map(()=>'electronic'),marks:questions.map(()=>false),times:questions.map(()=>0),drafts:questions.map(()=>''),attachments:questions.map(()=>[]),events:[],index:0,date:'2026-11-28'});
function temp(fn){const d=fs.mkdtempSync(path.join(os.tmpdir(),'pd-v3-'));try{return fn(d,path.join(d,'exam.sqlite'))}finally{fs.rmSync(d,{recursive:true,force:true})}}
function delta(a,revision,fields={}){return {id:a.id,stage:a.stage,sectionIndex:a.sectionIndex,revision,...fields}}
test('V3 durable revisions reject stale overwrites; restart preserves the latest acknowledgement',()=>temp((d,f)=>{let now=1000000,db=openStore(f),svc=createExamService(db,()=>now);const s=base();s.active=exam();svc.commit(s);let a=svc.get().active;assert.ok(svc.commitActive(delta(a,2,{answers:['latest']})).accepted);assert.ok(svc.commitActive(delta(a,1,{answers:['stale']})).accepted);assert.equal(svc.get().active.answers[0],'latest');db.close();db=openStore(f);svc=createExamService(db,()=>now);assert.equal(svc.get().active.revision,2);assert.equal(svc.get().active.answers[0],'latest');now+=180000;assert.equal(svc.commitActive(delta(a,3,{answers:['late']})).accepted,false);assert.equal(svc.get().attempts[0].answers[0],'latest');db.close()}));
test('timed sections lock previous and future answers, refuse late edits, allow early transition, and archive once',()=>temp((d,f)=>{let now=1000000,db=openStore(f),svc=createExamService(db,()=>now);const s=base();s.active=exam([q('a','A'),q('b','B'),q('c','C')],3,[{name:'A',minutes:1},{name:'B',minutes:1},{name:'C',minutes:1}]);svc.commit(s);let a=svc.get().active;assert.equal(a.sectionDeadline,1060000);svc.commitActive(delta(a,1,{answers:['first','too soon','too soon'],index:2}));assert.deepEqual(svc.get().active.answers,['first','','']);assert.equal(svc.get().active.index,0);now+=20000;svc.transitionSection(a.id,0);a=svc.get().active;assert.equal(a.sectionIndex,1);assert.equal(a.sectionDeadline,1080000);assert.equal(a.deadline,1140000);assert.equal(a.index,1);assert.equal(svc.commitActive({...delta(a,2,{answers:['overwrite','late','']}),sectionIndex:0}).accepted,false);svc.commitActive(delta(a,3,{answers:['overwrite','second','too soon']}));assert.deepEqual(svc.get().active.answers,['first','second','']);now=1080001;assert.equal(svc.tick(),true);assert.equal(svc.get().active.sectionIndex,2);db.close();db=openStore(f);now=1140001;svc=createExamService(db,()=>now);assert.equal(svc.get().active,null);assert.equal(svc.get().attempts.length,1);assert.deepEqual(svc.get().attempts[0].sectionHistory.map(x=>x.reason),['manual','timeout','timeout']);assert.deepEqual(svc.get().attempts[0].answers,['first','second','']);svc.transitionSection('A1',2);assert.equal(svc.get().attempts.length,1);db.close()}));
test('restart may advance multiple timed sections and paper upload starts from the true deadline',()=>temp((d,f)=>{let now=2000000,db=openStore(f),svc=createExamService(db,()=>now);const s=base();s.active=exam([q('a','A'),q('b','B')],2,[{name:'A',minutes:1},{name:'B',minutes:1}]);svc.commit(s);svc.commitActive(delta(svc.get().active,1,{modes:['paper','electronic']}));db.close();now=2123000;db=openStore(f);svc=createExamService(db,()=>now);assert.equal(svc.get().active.stage,'upload');assert.equal(svc.get().active.uploadDeadline,2240000);assert.equal(svc.get().active.sectionHistory.length,2);svc.commitActive(delta(svc.get().active,2,{attachments:[[{name:'a.png',data:image}],[]]}));now=2240000;svc.tick();assert.equal(svc.get().attempts.length,1);assert.equal(svc.get().attempts[0].attachments[0].length,1);db.close()}));
test('section config rejects ambiguous grouping and invalid total; V2 manifest preserves optional V3 section timing',()=>{const qs=[q('a','A'),q('b','B'),q('c','A')];assert.throws(()=>Sections.plan(qs,[{name:'A',minutes:1},{name:'B',minutes:1},{name:'A',minutes:1}],3));assert.throws(()=>Sections.plan(qs.slice(0,2),[{name:'A',minutes:1},{name:'B',minutes:1}],3));const p={id:'P1',title:'Timed',questions:qs.slice(0,2),minutes:2,strict:true,sectionTiming:[{name:'A',minutes:1},{name:'B',minutes:1}]};const files=[...readZip(writeZip(paperEntries(p)))].map(([name,data])=>({name,text:data.toString()}));assert.deepEqual(protocol.readExam(files).section_timing,p.sectionTiming)});
test('backup deduplicates assets, includes version history, verifies checksums and restores exact V2 state',()=>temp((d,f)=>{const s=base();s.questions[0].stem+=`\n![a](${image})`;s.questionVersions={q1:[{time:'2026-11-28',question:structuredClone(s.questions[0])}]};s.papers=[{id:'p1',title:'paper',questions:structuredClone(s.questions),minutes:10}];const zip=encodeBackup(s),files=readZip(zip);assert.equal([...files.keys()].filter(x=>x.startsWith('assets/')).length,1);assert.ok(!files.get('workspace.json').toString().includes('base64'));assert.deepEqual(decodeBackup(zip),s);let bad=Buffer.from(zip);bad[80]^=1;assert.throws(()=>decodeBackup(bad));let db=openStore(f);db.save(s);const backupPath=safetyBackup(d,db.load());assert.deepEqual(decodeBackup(fs.readFileSync(backupPath)),s);db.close();assert.throws(()=>validateRestorableState({...s,questions:[{id:'broken'}]}));}));
test('restore input must contain checksums and referenced binary files',()=>{const s=base();s.questions[0].stem+=`![a](${image})`;const files=[...readZip(encodeBackup(s))].filter(([name])=>name!=='checksums.json');assert.throws(()=>decodeBackup(writeZip(files.map(([name,data])=>({name,data})))));assert.throws(()=>encodeBackup({...s,active:exam()}))});
test('async transport acknowledges newest snapshot despite out-of-order replies',async()=>{const resolver=new Map(),statuses=[],writes=[];const t=transport.create({send:d=>{writes.push(d);return new Promise(resolve=>resolver.set(d.revision,resolve))},onStatus:s=>statuses.push(s)});t.reset(4);const p1=t.push({id:'a',answers:['old']}),p2=t.push({id:'a',answers:['new']});await Promise.resolve();assert.deepEqual(writes.map(d=>d.revision),[5,6]);resolver.get(6)({accepted:true});await p2;assert.equal(t.status,'saved');resolver.get(5)({accepted:true});await p1;assert.equal(await t.flush(),true);assert.equal(t.latest.answers[0],'new');assert.equal(statuses.at(-1),'saved')});
test('async transport retains unsaved recovery on failure; retry clears failure only after acknowledgement',async()=>{let fail=true,seen;const t=transport.create({send:async()=>{if(fail)throw Error('disk full');return {accepted:true}},onError:x=>seen=x});await t.push({id:'a',answers:['draft']});assert.equal(t.status,'error');assert.equal(await t.flush(),false);assert.equal(seen.snapshot.answers[0],'draft');fail=false;await t.push({id:'a',answers:['draft']});assert.equal(await t.flush(),true);assert.equal(t.status,'saved')});
test('disk write failure never mutates authoritative answer state',()=>{let stored=base();const fake={load:()=>structuredClone(stored),save:s=>{stored=structuredClone(s)},saveActive:()=>{throw Error('disk full')}};const svc=createExamService(fake,()=>1000),s=base();s.active=exam();svc.commit(s);assert.throws(()=>svc.commitActive(delta(svc.get().active,1,{answers:['unsaved']})));assert.equal(svc.get().active.answers[0],'');assert.equal(stored.active.answers[0],'')});
test('effective clock continues during backward wall jumps and counts forward jumps',()=>{let wall=10000,mono=100,jumps=[];const c=guardedClock(()=>wall,()=>mono,x=>jumps.push(x));wall+=1000;mono+=1000;assert.equal(c(),11000);wall-=8000;mono+=1000;assert.equal(c(),12000);wall+=12000;mono+=1000;assert.equal(c(),15000);assert.equal(jumps.length,2)});
test('10000 questions: storage, cached search over answers/notes, multi-term filter and pagination',()=>temp((d,f)=>{const s=base();s.questions=Array.from({length:10000},(_,i)=>({...q('q'+i),title:'样例 '+i,stem:'求解随机变量 '+i,solution:i===9999?'唯一答案标记':'答案',note:i===9999?'诊断笔记':'',tags:['统计']}));const db=openStore(f);db.save(s);const loaded=db.load();const index=new Map();let rows=lib.filter(loaded.questions,{query:'唯一答案标记 诊断笔记',index});assert.equal(rows.length,1);assert.equal(rows[0].id,'q9999');assert.equal(index.size,10000);const page=lib.pageOf(loaded.questions,99,100);assert.equal(page.rows.length,100);assert.equal(page.rows.at(-1).id,'q9999');db.close()}));
test('formula placeholders are parsed into ordered ranges; question snapshots avoid inherited keys',()=>{const f=editor.expand('frac',4,4);assert.equal(f.text,'\\frac{a}{b}');assert.deepEqual(f.slots.map(s=>f.text.slice(s.start,s.end)),['a','b']);const versions={};lib.snapshot(versions,q('__proto__'));assert.equal(versions['__proto__'].length,1);assert.equal(Object.getPrototypeOf(versions),Object.prototype);lib.snapshot(versions,q('__proto__'));assert.equal(versions['__proto__'].length,1)});

test('图片和手写附件按需读取，保存偏好和切换考试阶段不读取无关附件', () => temp((dir, file) => {
    const state = base();
    const question = {...q(), stem: '看图 ![图](' + image + ')'};
    state.papers.push({id: 'p1', title: '试卷', minutes: 5, questions: [question]});
    const pdf = 'data:application/pdf;base64,JVBERg==';
    state.attempts.push({...exam(), id: 'old', stage: 'done', attachments: [[{name: 'a.pdf', data: pdf}]]});
    const store = openStore(file);
    try {
        store.save(state);
        const service = createExamService(store, () => 1000);
        const preview = store.preview(service.get());
        assert.equal(preview.fields.length, 2);
        assert.ok(!JSON.stringify(preview).includes('base64'));
        assert.throws(() => store.resolveField('../exam.sqlite'));
        const assets = path.join(dir, 'assets');
        fs.renameSync(assets, assets + '-offline');
        service.commitPreferences({uploadMinutes: 3}, 0);
        assert.throws(() => service.commitPreferences({}, 1));
        const start = service.startExam(exam(), service.get().settings, undefined, 0);
        assert.equal(start.state.active.id, 'A1');
        assert.throws(() => service.commitPreferences({}, 0));
        service.transition('A1', 'exam');
        fs.renameSync(assets + '-offline', assets);
        assert.equal(store.resolveField(preview.fields[0].token), question.stem);
        assert.equal(store.resolveField(preview.fields[1].token), pdf);
        const restored = store.load();
        assert.equal(restored.settings.uploadMinutes, 3);
        assert.equal(restored.attempts.length, 2);
        assert.equal(restored.attempts[0].attachments[0][0].data, pdf);
        assert.equal(restored.papers[0].questions[0].stem, question.stem);
        assert.deepEqual(decodeBackup(encodeBackup(restored)), structuredClone(restored));
        restored.papers[0].questions[0].stem = '已编辑';
        store.save(restored);
        assert.equal(store.load().papers[0].questions[0].stem, '已编辑');
    } finally {
        store.close();
    }
}));
