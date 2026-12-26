"""验证数学快捷键、自动缩写，以及补交图片的粘贴和题目归属。"""

from pathlib import Path
import json
import os

from playwright.sync_api import expect, sync_playwright

from ui_continuity import BRIDGE

PROJECT = Path(__file__).resolve().parents[1]
ENTRY = (PROJECT / 'src/renderer/index.html').as_uri()
IMAGE = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/8mQAAAAASUVORK5CYII='
SNIPPETS = {
    'jjj': '\\begin{aligned}\n&${1:}\n\\end{aligned}${2:}',
    'mathbb': '\\mathbb{${1:}}',
    '^': '^{${1:}}${2:}',
    'duli': '\\perp\\!\\!\\!\\perp',
}


def state(page):
    return page.evaluate("window.paperdesk ? window.paperdesk.load() : JSON.parse(localStorage.getItem('paperdesk-v1'))")


def verify_tab_indent(page):
    page.locator('[data-a="newQuestion"]').click()
    editor = page.locator('#questionEditor')
    rich = editor.locator('.editable')
    source = editor.locator('.source')
    rich.click()
    rich.press('Tab')
    expect(rich).to_be_focused()
    page.keyboard.insert_text('段落')
    editor.locator('[data-mode="source"]').click()
    assert source.input_value() == '    段落'
    editor.locator('[data-mode="rich"]').click()
    expect(rich.locator('pre')).to_have_count(0)
    assert rich.locator('p').text_content() == '    段落'
    editor.locator('[data-mode="source"]').click()
    source.fill('甲\n\n乙')
    source.select_text()
    source.press('Tab')
    assert source.input_value() == '    甲\n    \n    乙'
    source.press('Shift+Tab')
    assert source.input_value() == '甲\n\n乙'
    editor.locator('[data-mode="rich"]').click()
    rich.evaluate('el => getSelection().selectAllChildren(el)')
    rich.press('Tab')
    assert rich.locator('p').all_text_contents() == ['    甲', '    乙']
    rich.press('Shift+Tab')
    assert rich.locator('p').all_text_contents() == ['甲', '乙']



def verify_source_math(page):
    page.locator('[data-a="newQuestion"]').click()
    page.locator('#questionEditor [data-mode="source"]').click()
    source = page.locator('#questionEditor .source')
    source.press('ControlOrMeta+m')
    expect(source).to_have_value('$$\n\n$$')
    assert source.evaluate('input => input.selectionStart') == 3
    source.press_sequentially('mat')
    expect(source).to_have_value('$$\nmat\n$$')
    source.press_sequentially('hbb')
    expect(source).to_have_value('$$\n\\mathbb{}\n$$')
    source.press('R')
    source.press('Tab')
    source.press_sequentially('+frac')
    expect(source).to_have_value('$$\n\\mathbb{R}+\\frac{a}{b}\n$$')
    source.press_sequentially('mathbb')
    source.press('N')
    source.press('Tab')
    selected = source.evaluate('input => input.value.slice(input.selectionStart, input.selectionEnd)')
    assert selected == 'b', selected
    source.press('n')
    source.press('Tab')
    source.press('ControlOrMeta+m')
    source.press_sequentially('普通文字 jjj')
    expect(source).to_have_value('$$\n\\mathbb{R}+\\frac{\\mathbb{N}}{n}\n$$\n\n普通文字 jjj')
    source.press('ControlOrMeta+z')
    assert source.input_value().endswith('jj')


def verify_rich_math(page):
    page.locator('[data-tab="笔记"]').click()
    rich = page.locator('#noteEditor .editable')
    rich.click()
    rich.press('ControlOrMeta+m')
    formula = page.locator('#noteEditor [data-editor-ui="formula"] textarea')
    expect(formula).to_be_focused()
    formula.press_sequentially('jjj')
    expect(formula).to_have_value('\\begin{aligned}\n&\n\\end{aligned}')
    formula.press_sequentially('x=frac')
    formula.press('1')
    formula.press('Tab')
    formula.press('2')
    formula.press('Tab')
    formula.press('ControlOrMeta+Enter')
    expect(page.locator('#noteEditor [data-editor-ui="formula"]')).to_have_count(0)
    expect(rich).to_be_focused()
    note = state(page)['questions'][0]['note']
    assert '$$\n\\begin{aligned}\n&x=\\frac{1}{2}\n\\end{aligned}\n$$' in note, note
    page.locator('#noteEditor [data-mode="source"]').click()
    expect(page.locator('#noteEditor .source')).to_have_value(note)
    page.reload()
    page.locator('[data-page="library"]').click()
    expect(page.locator('#noteEditor .source')).to_have_value(note)


def verify_fill_math(page):
    page.locator('[data-q="PROB-008"]').click()
    page.locator('[data-a="practiceOne"]').click()
    answer = page.locator('#fillAnswer')
    answer.click()
    answer.press('ControlOrMeta+m')
    answer.press_sequentially('mathbb')
    answer.press('R')
    answer.press('Tab')
    expect(answer).to_have_value('$$\n\\mathbb{R}\n$$')
    assert state(page)['active']['answers'] == ['$$\n\\mathbb{R}\n$$']


def paste_image(page, selector):
    page.locator(selector).evaluate('''(target, base64) => {
        const bytes = Uint8Array.from(atob(base64), character => character.charCodeAt(0));
        const data = new DataTransfer();
        data.items.add(new File([bytes], '粘贴图片.png', {type: 'image/png'}));
        target.dispatchEvent(new ClipboardEvent('paste', {bubbles: true, cancelable: true, clipboardData: data}));
    }''', IMAGE)


def verify_upload_clipboard(page, native_paste=None):
    page.locator('[data-page="papers"]').click()
    page.locator('[data-a="startPaper:PASTE-EXAM"]').click()
    page.locator('#fullToggle').uncheck()
    page.locator('#modalOK').click()
    rich = page.locator('#answerEditor .editable')
    rich.click()
    rich.press('ControlOrMeta+m')
    formula = page.locator('#answerEditor [data-editor-ui="formula"] textarea')
    formula.press_sequentially('mathbb')
    formula.press('R')
    formula.press('ControlOrMeta+Enter')
    paste_image(page, '#answerEditor .editable')
    expect(page.locator('#toast')).to_contain_text('严格考试')
    expect(page.locator('#answerEditor .editable img')).to_have_count(0)
    page.locator('[data-a="answerMode:mixed"]').click()
    page.locator('.ansnum[data-a="jump:1"]').click()
    page.locator('[data-a="answerMode:paper"]').click()
    page.locator('[data-a="submitExam"]').click()
    page.locator('#modalOK').click()
    expect(page.locator('[data-upload-question]')).to_have_count(2)
    paste_image(page, '[data-upload-question="0"]')
    expect(page.locator('[data-upload-question="0"] .attach')).to_have_count(1)
    expect(page.locator('[data-upload-question="1"] .attach')).to_have_count(0)
    page.locator('[data-upload-question="1"]').click()
    paste_image(page, 'body')
    expect(page.locator('[data-upload-question="1"] .attach')).to_have_count(1)
    if native_paste:
        page.locator('[data-upload-question="1"]').focus()
        native_paste(page)
        expect(page.locator('[data-upload-question="1"] .attach')).to_have_count(2)
    page.locator('[data-a="pasteAttach:1"]').click()
    expected_count = 3 if native_paste else 2
    expect(page.locator('[data-upload-question="1"] .attach')).to_have_count(expected_count)
    page.locator('[data-a="finalize"]').click()
    page.wait_for_function('() => window.paperdesk.load().active === null')
    attempt = state(page)['attempts'][-1]
    assert [len(files) for files in attempt['attachments']] == [1, expected_count]
    assert '\\mathbb{R}' in attempt['answers'][0]
    assert attempt['attachments'][1][-1]['name'].startswith('剪贴板')


def main():
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            executable_path=os.environ.get('CHROMIUM_PATH', '/usr/bin/chromium'), headless=True,
        )
        for check in [verify_tab_indent, verify_source_math, verify_rich_math, verify_fill_math, verify_upload_clipboard]:
            page = browser.new_page(viewport={'width': 1440, 'height': 940})
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.add_init_script('''(() => {
                const seed = localStorage.getItem('math-upload-seed');
                if (seed) {
                    const data = JSON.parse(seed);
                    localStorage.setItem(data.key, data.value);
                    localStorage.removeItem('math-upload-seed');
                }
            })()''')
            if check is verify_upload_clipboard:
                page.add_init_script(BRIDGE + ''';
                (() => {
                    window.paperdesk.clipboardImage = async () => ({
                        name: '剪贴板.png', bytes: Uint8Array.from(atob(''' + json.dumps(IMAGE) + '''), character => character.charCodeAt(0)),
                    });
                })()''')
            page.goto(ENTRY)
            page.locator('[data-page="library"]').click()
            page.wait_for_selector('.qrow')
            assert not errors, errors
            initial = state(page)
            initial['settings']['snippets'] = SNIPPETS
            if check is verify_upload_clipboard:
                questions = initial['questions'][:2]
                initial['papers'] = [{
                    'id': 'PASTE-EXAM', 'title': '图片补交验证', 'questions': questions,
                    'ids': [question['id'] for question in questions], 'minutes': 10, 'strict': True,
                }]
                storage_key = 'continuity-persisted'
            else:
                storage_key = 'paperdesk-v1'
            page.evaluate("seed => localStorage.setItem('math-upload-seed', JSON.stringify(seed))", {
                'key': storage_key, 'value': json.dumps(initial, ensure_ascii=False),
            })
            page.reload()
            page.locator('[data-page="library"]').click()
            check(page)
            assert not errors, errors
            page.context.close()
        browser.close()
    print('PASS math shortcut, automatic nested snippets, strict paste boundary and clipboard attachment targets')


if __name__ == '__main__':
    main()
