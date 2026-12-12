"""Optional Chromium in-memory smoke test (requires Python Playwright + Chromium).
Not a substitute for macOS Electron testing. No dependencies are downloaded.
"""
from pathlib import Path
import os
import json
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]/'src/renderer'
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'],headless=True)
    page=browser.new_page(viewport={'width':1440,'height':900});errors=[]
    page.on('pageerror',lambda err:errors.append(str(err)))
    page.set_content('<html lang="zh-CN"><head><meta charset="utf-8"></head><body><div id="app"></div><div id="overlay"></div><div class="toast hidden" id="toast"></div></body></html>')
    page.add_style_tag(content=(ROOT/'styles.css').read_text())
    page.add_style_tag(content=(ROOT/'code-theme.css').read_text())
    page.evaluate('''()=>{const data=new Map();Object.defineProperty(window,'localStorage',{value:{getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)}})}''')
    for f in ['math-config.js','vendor/mathjax.js','../shared/sections.js','../shared/exam-timing.js','../shared/form-drafts.js','../shared/grading.js','../shared/submission.js','protocol.js','../shared/question-model.js','../shared/paper-order.js','latex-suite-snippets.js','snippet-engine.js','editor-tools.js','vendor/marked.js','vendor/prism.js','code-highlighter.js','markdown.js','editor-ui.js','exam-save.js','library-tools.js','paper-tools.js','papers-ui.js','attempts-ui.js','app.js']:
        page.add_script_tag(content=(ROOT/f).read_text())
    page.wait_for_timeout(300)
    page.locator('[data-page="library"]').click()
    assert page.locator('.qrow').count()==9
    assert page.locator('mjx-container').count()>0
    assert page.locator('.sidebar-bottom').count() == 0
    print('PASS startup, formulas and compact sidebar')
    # Create a composite question with two independent parts.
    page.locator('[data-a="newQuestion"]').click();page.locator('#newTitle').fill('V2 综合题测试')
    page.locator('#questionEditor [data-mode="source"]').click();page.locator('#questionEditor .source').fill('共享背景：$X\\sim N(0,1)$。')
    page.locator('#newType').select_option('综合题');page.locator('#addPart').click();page.locator('#addPart').click()
    page.locator('[data-part="0"][data-key="stem"]').fill('推导第一问。');page.locator('[data-part="0"][data-key="score"]').fill('7')
    page.locator('[data-part="1"][data-key="stem"]').fill('计算第二问。');page.locator('[data-part="1"][data-key="score"]').fill('3')
    page.locator('#modalOK').click();page.wait_for_timeout(100)
    assert page.locator('.detailtitle h2').inner_text()=='V2 综合题测试'
    assert page.locator('.detailcontent').inner_text().count('小问')>=2
    page.locator('[data-a="practiceOne"]').click();assert page.locator('.ansnum').count()==2
    assert page.locator('.ansnum').first.inner_text()=='1.1'
    # Write math via source and edit rendered formula in place, with Tab shortcut.
    page.locator('#answerEditor [data-mode="source"]').click();page.locator('#answerEditor .source').fill('由定义，$x^2$。')
    page.locator('#answerEditor [data-mode="rich"]').click();page.locator('#answerEditor [data-math]').click()
    widget=page.locator('#answerEditor [aria-label="编辑 LaTeX 公式"]');widget.fill('frac');widget.press('End');widget.press('Tab');assert widget.input_value()==r'\frac{a}{b}'
    widget.fill(r'\frac{1}{2}');page.get_by_role('button',name='完成',exact=True).click()
    # Draft separate from official answer, navigate and mark second part paper.
    page.locator('[data-a="draftView:draft"]').click();page.locator('#draftEditor [data-mode="source"]').click();page.locator('#draftEditor .source').fill('仅草稿')
    page.locator('[data-a="jump:1"]').first.click();page.locator('[data-a="answerMode:paper"]').click()
    page.locator('[data-a="submitExam"]').click();page.locator('#modalOK').click();page.wait_for_timeout(100);assert page.locator('#uploadTimer').count()==1
    with page.expect_file_chooser() as f:page.locator('[data-a="attach:1"]').click()
    f.value.set_files({'name':'handwritten.png','mimeType':'image/png','buffer':__import__('base64').b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/8mQAAAAASUVORK5CYII=')})
    page.wait_for_timeout(100);assert page.locator('.attach').count()==1
    page.locator('[data-a="rotateAttach:1:0"]').click();page.locator('[data-a="finalize"]').click();page.wait_for_timeout(100)
    state=page.evaluate("JSON.parse(localStorage.getItem('paperdesk-v1'))")
    assert state['active'] is None
    a=state['attempts'][-1];assert '\\frac{1}{2}' in a['answers'][0],a['answers'][0];assert '仅草稿' in a['drafts'][0];assert a['answers'][1]=='';assert a['modes'][1]=='paper';assert a['attachments'][1][0]['rotation']==90
    assert page.locator('.contentpage').inner_text().find('外部批改报告')>=0
    print('PASS composite question, formula editing, draft separation, paper upload and archive')
    # create ordered paper, modify score and section
    page.locator('[data-page="papers"]').click();page.locator('[data-a="newPaper"]').click();page.locator('#paperTitle').fill('新试卷 UI 测试')
    page.locator('[data-add-question="STAT-001"]').click();page.locator('[data-add-question="PROB-002"]').click()
    page.locator('[data-score="0"]').fill('12');page.locator('[data-section="0"]').fill('统计');page.locator('[data-move="1:-1"]').click();page.locator('#modalOK').click();page.wait_for_timeout(100)
    state=page.evaluate("JSON.parse(localStorage.getItem('paperdesk-v1'))");paper=state['papers'][0];assert paper['ids']==['PROB-002','STAT-001'];assert paper['questions'][1]['score']==12;assert paper['questions'][1]['section']=='统计'
    print('PASS paper creation, order, per-paper score and section')
    # batch soft delete, restore via recycle bin
    page.locator('[data-page="library"]').click();page.locator('[data-a="toggleBatch"]').click();page.locator('[data-batch-id="STAT-001"]').check();page.locator('[data-a="batchDelete"]').click();page.locator('#modalOK').click();page.wait_for_timeout(100)
    assert page.locator('[data-q="STAT-001"]').count()==0
    page.locator('[data-page="settings"]').click();page.locator('[data-a="trash"]').click();page.locator('[data-a="restoreQuestion:STAT-001"]').click();page.locator('[data-page="library"]').click();assert page.locator('[data-q="STAT-001"]').count()==1
    print('PASS batch delete and recycle bin restore')
    assert not errors,errors
    print('PASS no unhandled renderer exceptions')
    browser.close()
