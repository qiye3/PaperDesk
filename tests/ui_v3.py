"""V3 UI regression suite. Chromium, plus an explicitly mocked native bridge.
Node tests separately exercise the actual SQLite and main-process service logic.
"""
from pathlib import Path
import os,json,time
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]/'src/renderer'
SCRIPTS=['math-config.js','vendor/mathjax.js','../shared/sections.js','../shared/exam-timing.js','../shared/form-drafts.js','../shared/grading.js','../shared/submission.js','protocol.js','../shared/question-model.js','../shared/paper-order.js','latex-suite-snippets.js','snippet-engine.js','editor-tools.js','vendor/marked.js','vendor/prism.js','code-highlighter.js','markdown.js','editor-ui.js','exam-save.js','library-tools.js','paper-tools.js','papers-ui.js','attempts-ui.js','app.js']
def boot(browser,seed=None,bridge=None):
    page=browser.new_page(viewport={'width':1440,'height':920}); errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_content('<html lang="zh-CN"><head><meta charset="utf-8"></head><body><div id="app"></div><div id="overlay"></div><div class="toast hidden" id="toast"></div></body></html>')
    page.add_style_tag(content=(ROOT/'styles.css').read_text())
    page.add_style_tag(content=(ROOT/'code-theme.css').read_text())
    page.evaluate('''seed=>{const data=new Map(seed?[['paperdesk-v1',JSON.stringify(seed)]]:[]);Object.defineProperty(window,'localStorage',{value:{getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)}})}''',seed)
    if bridge:page.evaluate(bridge)
    for f in SCRIPTS:page.add_script_tag(content=(ROOT/f).read_text())
    page.wait_for_timeout(200)
    page.locator('[data-page="library"]').click()
    return page,errors
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'],headless=True)
    page,errors=boot(b)
    page.locator('[data-a="quickQuestion"]').click();page.locator('#quickTitle').fill('V3 编辑器检查')
    page.locator('#quickEditor [data-mode="source"]').click()
    raw='## 数学题\n\n- 第一项\n  - 子项\n\n| A | B |\n| :--- | ---: |\n| 1 | 2 |\n\n[来源](https://example.com)\n\n`$not_math$`\n\n```python\nx = "$literal$"\n```\n\n$$\\begin{aligned}a&=b+c\\\\&=d\\end{aligned}$$\n\n<script>alert(1)</script>\n'
    page.locator('#quickEditor .source').fill(raw);page.locator('#quickEditor [data-mode="rich"]').click()
    assert page.locator('#quickEditor .editable ul ul').count()==1
    assert page.locator('#quickEditor .editable table').count()==1
    assert page.locator('#quickEditor .editable [data-math]').count()==1
    assert page.locator('#quickEditor .editable [data-link]').count()==1
    assert page.locator('#quickEditor .editable script').count()==0
    page.locator('#quickEditor [data-mode="source"]').click();assert page.locator('#quickEditor .source').input_value()==raw
    page.locator('#modalOK').click();page.wait_for_timeout(100)
    assert page.locator('.detailtitle h2').inner_text()=='V3 编辑器检查'
    print('PASS complex Markdown, literal HTML safety, exact no-edit mode round-trip, quick capture')
    # Edit and restore prior content.
    page.locator('[data-a="editQuestion"]').first.click();page.locator('#newTitle').fill('V3 修改后标题');page.locator('#modalOK').click()
    page.locator('[data-tab="属性"]').click();page.locator('[data-a="questionVersions"]').click();assert page.locator('[data-a="restoreVersion:0"]').count()==1
    page.locator('[data-a="restoreVersion:0"]').click();page.locator('#modalOK').click();assert page.locator('.detailtitle h2').inner_text()=='V3 编辑器检查'
    print('PASS explicit question version restore')
    # Test formula placeholder navigation and undo.
    page.locator('[data-a="practiceOne"]').click();page.locator('#answerEditor [data-mode="source"]').click();src=page.locator('#answerEditor .source');src.fill('$frac');src.press('End');src.press('Tab')
    assert src.input_value()==r'$\frac{a}{b}'
    assert page.evaluate('''()=>{const a=document.querySelector('#answerEditor .source');return a.value.slice(a.selectionStart,a.selectionEnd)}''')=='a'
    src.press('3');src.press('Tab');assert page.evaluate('''()=>{const a=document.querySelector('#answerEditor .source');return a.value.slice(a.selectionStart,a.selectionEnd)}''')=='b'
    src.press('4');src.press('Tab');src.press('$');assert src.input_value()==r'$\frac{3}{4}$',src.input_value()
    page.locator('#answerEditor [data-tool="undo"]').click();assert src.input_value()==r'$\frac{3}{4}'
    page.locator('#answerEditor [data-tool="redo"]').click();assert src.input_value()==r'$\frac{3}{4}$'
    page.locator('[data-a="submitExam"]').click();page.locator('#modalOK').click();print('PASS formula placeholders Tab navigation, undo/redo')
    # Saved filter, batch update, folder rename.
    page.locator('[data-page="library"]').click();page.locator('[data-folder="all"]').click();page.locator('#qSearch').fill('无偏估计');assert page.locator('.qrow').count()>=1
    page.locator('.library-search-filters summary').click()
    page.locator('[data-a="saveFilter"]').click();page.locator('#filterName').fill('无偏估计检索');page.locator('#modalOK').click()
    page.locator('[data-folder="all"]').click();page.locator('.library-search-filters summary').click();page.locator('[data-a="useFilter:0"]').click();assert page.locator('#qSearch').input_value()=='无偏估计'
    page.locator('[data-a="toggleBatch"]').click();page.locator('[data-batch-id="STAT-001"]').check();page.locator('[data-a="batchEdit"]').click();page.locator('#batchTags').fill('V3标签');page.locator('#batchLevel').select_option('4');page.locator('#modalOK').click();state=page.evaluate("JSON.parse(localStorage.getItem('paperdesk-v1'))");q=next(x for x in state['questions'] if x['id']=='STAT-001');assert q['level']==4 and 'V3标签' in q['tags'];print('PASS full-text answer search, saved filter and batch metadata editing')
    # Timed paper.
    page.locator('[data-page="papers"]').click();page.locator('[data-a="newPaper"]').click();page.locator('#paperTitle').fill('分区计时测试');page.locator('#paperMinutes').fill('2');page.locator('[data-add-question="STAT-001"]').click();page.locator('[data-add-question="PROB-002"]').click();page.locator('[data-section="0"]').fill('统计');page.locator('[data-section="1"]').fill('概率');page.locator('#sectionToggle').check();page.locator('[data-section-time="0"]').fill('1');page.locator('[data-section-time="1"]').fill('1');page.locator('#modalOK').click();state=page.evaluate("JSON.parse(localStorage.getItem('paperdesk-v1'))");paper=state['papers'][0];assert paper['sectionTiming']==[{'name':'统计','minutes':1},{'name':'概率','minutes':1}]
    page.locator(f'[data-a="startPaper:{paper["id"]}"]').click();page.locator('#fullToggle').uncheck();page.locator('#modalOK').click();assert page.locator('.ansnum').nth(1).is_disabled();page.locator('#answerEditor [data-mode="source"]').click();page.locator('#answerEditor .source').fill('统计答案');page.locator('[data-a="endSection"]').click();page.locator('#modalOK').click();assert page.locator('.ansnum').nth(0).is_disabled();assert page.locator('.ansnum.current').inner_text()=='2';page.locator('#answerEditor [data-mode="source"]').click();page.locator('#answerEditor .source').fill('概率答案');page.locator('[data-a="submitExam"]').click();page.locator('#modalOK').click();state=page.evaluate("JSON.parse(localStorage.getItem('paperdesk-v1'))");assert state['attempts'][-1]['answers']==['统计答案','概率答案'];assert len(state['attempts'][-1]['sectionHistory'])==2;assert not errors,errors
    print('PASS independent timed sections, locked navigation, and complete archived answers');page.close()
    # Actual 10k DOM benchmark (not merely pure filter test).
    questions=[{'id':f'q{i}','title':f'题目 {i}','stem':f'随机变量 {i}','solution':'终点标记' if i==9999 else '', 'explain':'','note':'','tags':['统计'],'folder':'数学','type':'解答题','level':3,'score':10,'minutes':10,'status':'未练习','fav':False,'source':''} for i in range(10000)]
    seed={'questions':questions,'folders':['数学'],'papers':[],'attempts':[],'settings':{},'active':None}
    t=time.perf_counter();page,errors=boot(b,seed);assert page.locator('.qrow').count()==100;assert '10000' in page.locator('#listCount').inner_text();page.locator('[data-a="listPage:1"]').click();assert page.locator('.qrow').first.get_attribute('data-q')=='q100';page.locator('#qSearch').fill('终点标记');assert page.locator('.qrow').count()==1;assert page.locator('.qrow').first.get_attribute('data-q')=='q9999';assert not errors,errors;print(f'PASS 10000-question Chromium UI pagination/search ({time.perf_counter()-t:.2f}s including page setup)');page.close()
    # Desktop async bridge simulation: deliberately fail once and verify acknowledgement UI + retry.
    bridge='''()=>{let state=null;window.mockFail=false;window.mockDelay=120;window.paperdesk={load:()=>null,save:s=>{state=structuredClone(s);if(state.active){state.active.revision=0;return {accepted:true,state:structuredClone(state)}}return {accepted:true}},saveActive:async d=>{await new Promise(r=>setTimeout(r,window.mockDelay));if(window.mockFail)throw Error('simulated disk full');if(!state.active||d.id!==state.active.id||d.stage!==state.active.stage)return {accepted:false,state:structuredClone(state)};if(d.revision>(state.active.revision||0))Object.assign(state.active,structuredClone(d));return {accepted:true,revision:state.active.revision}},transition:async()=>{const a=state.active;a.stage='done';a.finishTime=new Date().toISOString();a.report='';state.attempts.push(a);state.active=null;return structuredClone(state)},workspace:()=>'/mock',onExamEvent:()=>{},onExamState:()=>{},onSaveError:()=>{},onClock:()=>{},setFullscreen:async()=>true,saveActiveSync:()=>({accepted:true})};window.mockState=()=>structuredClone(state)}'''
    page,errors=boot(b,bridge=bridge);page.locator('[data-a="practiceOne"]').click();page.evaluate('window.mockFail=true');page.locator('#answerEditor [data-mode="source"]').click();page.locator('#answerEditor .source').fill('未确认的答案');page.wait_for_timeout(200);assert '保存失败' in page.locator('#savedText').inner_text();assert page.locator('#exportRecoveryExam').is_visible();page.evaluate('window.mockFail=false');page.locator('#saveRecovery').click();page.wait_for_timeout(200);assert page.locator('#savedText').inner_text()=='已保存';page.locator('[data-a="submitExam"]').click();page.locator('#modalOK').click();page.wait_for_timeout(400);state=page.evaluate('window.mockState()');assert state['attempts'][-1]['answers']==['未确认的答案'];assert not errors,errors;print('PASS simulated async native save failure, recovery export control, retry, and confirmed submission');page.close()
    # Container Chromium blocks file navigation; statically verify the actual entrypoint.
    from html.parser import HTMLParser
    class Resources(HTMLParser):
        def __init__(self):
            super().__init__();self.scripts=[];self.styles=[];self.csp=''
        def handle_starttag(self,tag,attrs):
            a=dict(attrs)
            if tag=='script' and 'src' in a:self.scripts.append(a['src'])
            if tag=='link' and a.get('rel')=='stylesheet':self.styles.append(a['href'])
            if tag=='meta' and a.get('http-equiv','').lower()=='content-security-policy':self.csp=a.get('content','')
    r=Resources();r.feed((ROOT/'index.html').read_text());assert r.scripts==SCRIPTS;assert r.styles==['styles.css','code-theme.css'];assert "connect-src 'none'" in r.csp
    for f in r.scripts+r.styles:assert (ROOT/f).is_file(),f
    print('PASS static index: CSP present; local script order and stylesheet paths resolve (real file navigation not tested)')
    b.close()
