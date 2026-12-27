/* Offline GFM/CommonMark rendering using vendored Marked 4.0.19 (MIT).
 * Raw HTML and external resources are displayed as inert content. The DOM serializer
 * supports the editable subset; unchanged Markdown is retained verbatim by editor-ui.
 */
window.PaperdeskMarkdown={create(esc){
let mathChain=Promise.resolve();
function mathTypeset(root=document.body){const run=()=>{if(!root.isConnected||!window.MathJax?.tex2svgPromise)return;mathChain=mathChain.then(async()=>{for(let el of (root.matches('[data-math]')?[root]:root.querySelectorAll('[data-math]'))){if(!el.isConnected||el.dataset.rendered==='1')continue;try{const raw=el.dataset.math;const svg=await MathJax.tex2svgPromise(raw,{display:el.dataset.block==='1'});if(el.isConnected&&raw===el.dataset.math){svg.querySelectorAll('a').forEach(a=>{a.removeAttribute('href');a.removeAttribute('xlink:href')});el.replaceChildren(svg);el.dataset.rendered='1';el.setAttribute('aria-label',el.dataset.math)}}catch{}}}).catch(()=>{})};if(window.MathJax?.startup?.promise)MathJax.startup.promise.then(run).catch(()=>{});else if(document.readyState==='complete')run();else window.addEventListener('load',run,{once:true})}
function formula(raw,block){const tag=block?'div':'span';return `<${tag} class="formula-${block?'block':'inline'}" data-math="${esc(raw)}" data-block="${block?1:0}" contenteditable="false">${block?'\\[':'\\('}${esc(raw)}${block?'\\]':'\\)'}</${tag}>`}
const renderer=new marked.Renderer();
const imageOK=/^data:image\/(?:png|jpeg|gif|webp);base64,[A-Za-z0-9+/=]+$/i;
const inert=(raw,block=false,label=raw)=>`<${block?'div':'span'} class="md-inert" contenteditable="false" data-markdown="${esc(raw)}">${esc(label)}</${block?'div':'span'}>`;
renderer.html=raw=>inert(raw,true);
renderer.link=(href,title,text)=>`<span class="md-link" data-link="${esc(href)}" data-link-title="${esc(title||'')}">${text}</span>`;
renderer.image=(href,title,text)=>imageOK.test(href)?`<img src="${esc(href)}" alt="${esc(text)}" title="${esc(title||'')}">`:inert(`![${text}](${href}${title?' "'+title+'"':''})`,false,`[图片：${text||href}]`);
renderer.code=(text,info)=>PaperdeskCode.render(text,info||'');
renderer.heading=(text,level)=>`<h${level}>${text}</h${level}>`;
renderer.checkbox=checked=>`<span class="md-task" contenteditable="false" data-task="${checked?'x':' '}">${checked?'☑':'☐'}</span> `;
marked.use({extensions: [
    {
        name: 'displayMath',
        level: 'block',
        start(source) {
            const index = source.search(/^ {0,3}(?:\$\$|\\\[)/m);
            return index < 0 ? undefined : index;
        },
        tokenizer(source) {
            const match = /^ {0,3}\$\$([\s\S]*?)\$\$[ \t]*(?:\n|$)/.exec(source)
                || /^ {0,3}\\\[([\s\S]*?)\\\][ \t]*(?:\n|$)/.exec(source);
            if (match) {
                return {type: 'displayMath', raw: match[0], text: match[1].trim()};
            }
        },
        renderer(token) {
            return formula(token.text, true) + '\n';
        },
    },
    {
        name: 'inlineMath',
        level: 'inline',
        start(source) {
            const index = source.search(/(?<!\\)(?:\$|\\\()/);
            return index < 0 ? undefined : index;
        },
        tokenizer(source) {
            const match = /^\$(?!\$)([^\n$]+?)\$(?!\$)/.exec(source)
                || /^\\\(([^\n]+?)\\\)/.exec(source);
            if (match) {
                return {type: 'inlineMath', raw: match[0], text: match[1]};
            }
        },
        renderer(token) {
            return formula(token.text, false);
        },
    },
]});
// 四个空格是普通缩进，显式围栏仍交给代码高亮器。
const tokenizer = new marked.Tokenizer();
tokenizer.code = () => undefined;
renderer.paragraph = body => '<p' + (body.includes('    ') ? ' class="text-indent"' : '') + '>' + body + '</p>';
function mdHTML(raw = '', {breaks = false} = {}) {
    if (/^ {4,}$/.test(raw)) return '<p class="text-indent">' + raw + '</p>';
    try {
        return marked.parse(String(raw), {renderer, tokenizer, gfm: true, breaks, mangle: false, headerIds: false});
    } catch {
        return '<pre>' + esc(raw) + '</pre>';
    }
}
// Avoid interpreting literal punctuation as newly typed Markdown on round-trip.
const escapeText=s=>s.replace(/[\\`*_~\[\]$<>]/g,'\\$&');
const inlineCode=s=>{const n=Math.max(0,...(s.match(/`+/g)||[]).map(x=>x.length))+1,f='`'.repeat(n);return f+(/^`|`$|^ | $/.test(s)?' '+s+' ':s)+f};
// 保留用户输入的空格，只移除块级元素产生的首尾换行。
const trimBlock = value => value.replace(/^[\r\n]+|[\r\n]+$/g, '');
function htmlMD(root){
 function children(parent) {
    let markdown = '';
    for (const child of parent.childNodes) {
        const content = rec(child);
        if (!content) {
            continue;
        }
        // 空白编辑器首次回车时，Chromium 只给第二行套 div，第一行没有段落结束符。
        const paragraph = child.nodeName === 'DIV' || child.nodeName === 'P';
        if (paragraph && markdown && !markdown.endsWith('\n') && !content.startsWith('\n')) {
            markdown += '\n\n';
        }
        markdown += content;
    }
    return markdown;
 }
 function rec(n){if(n.nodeType===3)return escapeText(n.nodeValue.replace(/\u00a0/g,' '));if(n.nodeType!==1)return '';if(n.hasAttribute('data-editor-ui'))return '';if(n.dataset.markdown!==undefined)return n.dataset.markdown;if(n.dataset.math!==undefined)return n.dataset.block==='1'?'\n\n$$\n'+n.dataset.math+'\n$$\n\n':'$'+n.dataset.math+'$';if(n.dataset.task!==undefined)return '['+n.dataset.task+'] ';let t=n.tagName.toLowerCase();if(t==='mjx-container')return '';if(t==='img'){const src=n.getAttribute('src'),title=n.getAttribute('title');return imageOK.test(src)?`![${escapeText(n.alt||'图片')}](${src}${title?' "'+title.replaceAll('"','\\"')+'"':''})`:'[图片]'}if(n.dataset.link!==undefined){return `[${children(n)}](<${n.dataset.link.replace(/[\n<>]/g,c=>encodeURIComponent(c))}>${n.dataset.linkTitle?' "'+n.dataset.linkTitle.replaceAll('"','\\"')+'"':''})`}
 if(t==='pre'){const code=n.querySelector('code'),raw=code?.textContent??n.textContent,fence='`'.repeat(Math.max(2,...(raw.match(/`+/g)||[]).map(x=>x.length))+1);return '\n\n'+fence+(code?.dataset.lang||'')+'\n'+raw+'\n'+fence+'\n\n'}
 if(t==='code')return inlineCode(n.textContent);if(t==='br')return '  \n';if(t==='hr')return '\n\n---\n\n';
 if(t==='ul'||t==='ol'){let start=Number(n.getAttribute('start')||1);return '\n\n'+Array.from(n.children).filter(li=>li.tagName==='LI').map((li,i)=>{const prefix=t==='ol'?`${start+i}. `:'- ';const parts=trimBlock(Array.from(li.childNodes).map(rec).join(''));return prefix+parts.split('\n').map((line,j)=>j?' '.repeat(prefix.length)+line:line).join('\n')}).join('\n')+'\n\n'}
 if(t==='table'){const rows=Array.from(n.querySelectorAll('tr'));if(!rows.length)return '';const cells=tr=>Array.from(tr.cells).map(td=>children(td).trim().replace(/(?<!\\)\|/g,'\\|').replace(/\n+/g,' '));const head=cells(rows[0]),align=Array.from(rows[0].cells).map(td=>({left:':---',right:'---:',center:':---:'})[td.getAttribute('align')||td.style.textAlign]||'---');return '\n\n| '+head.join(' | ')+' |\n| '+align.join(' | ')+' |\n'+rows.slice(1).map(r=>'| '+cells(r).join(' | ')+' |').join('\n')+'\n\n'}
 const x=children(n);if(/^h[1-6]$/.test(t))return '\n\n'+'#'.repeat(+t[1])+' '+x+'\n\n';if(t==='strong'||t==='b')return '**'+x+'**';if(t==='em'||t==='i')return '*'+x+'*';if(t==='s'||t==='strike'||t==='del')return '~~'+x+'~~';if(t==='blockquote')return '\n\n'+x.trim().split('\n').map(l=>'> '+l).join('\n')+'\n\n';if(t==='p'||t==='div')return x+'\n\n';return x;
 }
 // Do not collapse internal blank lines of code blocks or formula environments.
 return trimBlock(children(root));
}
return {mdHTML,htmlMD,formula,mathTypeset};
}};
