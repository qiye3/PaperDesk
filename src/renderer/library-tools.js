/* Search/index and version helpers. No dependency on DOM. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.PaperdeskLibrary=api})(globalThis,()=>{
 const norm=v=>String(v??'').normalize('NFKC').toLocaleLowerCase();
 function corpus(q){return norm([q.id,q.title,q.folder,q.type,q.source,...(q.tags||[]),q.stem,q.solution,q.explain,q.note,...(q.options||[]),...(q.subquestions||[]).map(corpus)].filter(x=>x!==undefined).join(' ').replace(/data:(?:image\/[^;,]+|application\/pdf);base64,[A-Za-z0-9+/=]+/g,'[附件]'))}
 const tagTools = typeof module === 'object' && module.exports ? require('../shared/tags.js') : globalThis.PaperdeskTags;
 function filter(questions, {folder = 'all', query = '', level = 'all', type = 'all', status = 'all', sort = 'default', index = null, tags = [], tagMode = 'all'} = {}, attempts = []) {
    const terms = norm(query).trim().split(/\s+/).filter(Boolean);
    const practiced = new Set();
    if (folder === 'unpracticed') {
        for (const attempt of attempts) {
            for (const question of attempt.questions || []) {
                practiced.add(question.sourceQuestionId || question.id);
            }
        }
    }
    const results = questions.filter(question => {
        const inFolder = folder === 'all' || folder === 'fav' && question.fav
            || folder === 'unpracticed' && !practiced.has(question.id)
            || folder === 'redo' && question.status === '值得重做'
            || question.folder === folder || question.folder.startsWith(folder + '/');
        if (question.deletedAt || !inFolder || level !== 'all' && String(question.level) !== level
            || type !== 'all' && question.type !== type || status !== 'all' && question.status !== status) {
            return false;
        }
        if (!tagTools.matches(question, tags, tagMode)) {
            return false;
        }
        if (!terms.length) {
            return true;
        }
        let text = index?.get(question.id);
        if (text === undefined) {
            text = corpus(question);
            index?.set(question.id, text);
        }
        return terms.every(term => text.includes(term));
    });
    if (sort === 'level') {
        results.sort((left, right) => right.level - left.level);
    } else if (sort === 'title') {
        results.sort((left, right) => left.title.localeCompare(right.title, 'zh'));
    } else if (sort === 'recent') {
        results.sort((left, right) => String(right.updatedAt || right.createdAt || '').localeCompare(String(left.updatedAt || left.createdAt || '')));
    }
    return results;
 }
 function snapshot(versions,q,date=new Date().toISOString()){if(!Object.hasOwn(versions,q.id))Object.defineProperty(versions,q.id,{value:[],writable:true,enumerable:true,configurable:true});const v=versions[q.id];const last=v.at(-1);if(!last||JSON.stringify(last.question)!==JSON.stringify(q))v.push({time:date,question:structuredClone(q)});if(v.length>30)v.splice(0,v.length-30);return v}
 function pageOf(arr,requested,size=100){const pages=Math.max(1,Math.ceil(arr.length/size)),page=Math.min(pages-1,Math.max(0,requested));return {page,pages,rows:arr.slice(page*size,(page+1)*size),total:arr.length}}
 return {corpus,filter,snapshot,pageOf};
});
