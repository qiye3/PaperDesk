"""验证代码题录入、编辑、独立语言草稿、运行面板及原文提交。"""
from pathlib import Path
import json
import os

from playwright.sync_api import expect, sync_playwright
from ui_continuity import BRIDGE
from ui_papers import attempt, paper, question, state

PROJECT = Path(__file__).resolve().parents[1]
ENTRY = (PROJECT / 'src/renderer/index.html').as_uri()


def fixture():
    coding = question('code-q', '读取两个整数，输出它们的和。')
    coding.update(type='代码题', title='两数相加', coding={
        'category': 'algorithm', 'language': 'python',
        'starter': {'python': 'a, b = map(int, input().split())\nprint(a + b)\n'},
        'samples': [{'input': '2 3\n', 'output': '5\n'}], 'sqlSetup': '',
    })
    return {'questions': [coding, question('ordinary')], 'papers': [], 'attempts': [],
            'folders': ['数学'], 'settings': {}, 'active': None, 'formDrafts': {}}


def set_source(page, source):
    editor = page.locator('.code-editor-host .cm-content')
    editor.click()
    editor.press('Meta+a')
    page.keyboard.insert_text(source)


def verify_question_form(page):
    page.locator('[data-page="library"]').click()
    page.locator('[data-a="newQuestion"]').click()
    page.locator('#newType').select_option('代码题')
    expect(page.locator('#codingFields')).to_be_visible()
    page.locator('#newTitle').fill('代码题录入验证')
    page.locator('#questionEditor [data-mode="source"]').click()
    page.locator('#questionEditor .source').fill('写一个完整程序，输出输入的整数。')
    page.locator('#codingLanguage').select_option('cpp')
    page.locator('#codingFields details').first.locator('summary').click()
    page.locator('#codingStarter').fill('#include <iostream>\nint main() { int x; std::cin >> x; std::cout << x; }')
    page.locator('#codingAddSample').click()
    page.locator('#codingInput0').fill('4')
    page.locator('#codingOutput0').fill('4')
    page.locator('#modalOK').click()
    expect(page.locator('.modal')).to_have_count(0)
    created = next(item for item in state(page)['questions'] if item['title'] == '代码题录入验证')
    assert created['coding']['language'] == 'cpp'
    assert created['coding']['samples'] == [{'input': '4', 'output': '4'}]
    assert 'std::cout' in created['coding']['starter']['cpp']


def verify_editor(page):
    page.locator('[data-q="code-q"]').click()
    page.locator('[data-a="practiceOne"]').click()
    expect(page.locator('.code-editor-host .cm-content')).to_be_visible()
    source = 'xx = "1/ $x$ ```"\nprint(xx)\n'
    set_source(page, source)
    page.wait_for_function('source => window.paperdesk.load().active.codeAnswers[0].sources.python === source', arg=source)
    assert state(page)['active']['answers'][0].startswith('````python')
    page.locator('[data-code-language]').select_option('cpp')
    expect(page.locator('.cm-content')).to_contain_text('#include')
    cpp = '#include <iostream>\nint main() { std::cout << 5; }'
    set_source(page, cpp)
    page.locator('[data-code-language]').select_option('python')
    expect(page.locator('.cm-content')).to_contain_text('print(xx)')
    assert state(page)['active']['codeAnswers'][0]['sources']['cpp'] == cpp
    editor = page.locator('.cm-content')
    editor.click()
    editor.press('Meta+End')
    page.keyboard.insert_text('# undo marker')
    wrap = page.locator('[data-code-action="wrap"]')
    expect(wrap).to_have_attribute('aria-pressed', 'false')
    expect(editor).to_have_css('text-wrap-mode', 'nowrap')
    wrap.click()
    expect(wrap).to_have_attribute('aria-pressed', 'true')
    expect(editor).to_have_css('text-wrap-mode', 'wrap')
    assert '# undo marker' in state(page)['active']['codeAnswers'][0]['sources']['python']
    wrap.click()
    expect(wrap).to_have_attribute('aria-pressed', 'false')
    expect(editor).to_have_css('text-wrap-mode', 'nowrap')
    editor.press('Meta+z')
    assert '# undo marker' not in state(page)['active']['codeAnswers'][0]['sources']['python']
    return source


def verify_run_and_submit(page, source):
    page.locator('[data-code-action="run"]').click()
    expect(page.locator('[data-code-result]')).to_contain_text('与样例输出一致')
    expect(page.locator('.code-console')).to_have_attribute('open', '')
    page.locator('[data-code-input]').fill('8 9')
    expect(page.locator('[data-code-sample]')).to_have_value('-1')
    expect(page.locator('[data-code-result]')).to_contain_text('输入已修改')
    page.evaluate('window.testCodeDelay = 500')
    page.locator('[data-code-action="run"]').click()
    page.locator('[data-theme-toggle]').click()
    expect(page.locator('[data-code-result]')).to_contain_text('运行完成')
    expect(page.locator('[data-code-action="run"]')).to_be_enabled()
    assert state(page)['active']['codeAnswers'][0]['sources']['python'] == source
    page.locator('[data-a="submitExam"]').click()
    page.locator('#modalOK').click()
    expect(page.locator('.attempt-review')).to_be_visible()
    expect(page.locator('.review-electronic-answer code')).to_contain_text('xx = "1/ $x$ ```"')
    archived = state(page)['attempts'][-1]
    assert archived['codeAnswers'][0]['sources']['python'] == source
    assert archived['codeAnswers'][0]['stdin'] == '8 9'
    page.screenshot(path='/private/tmp/paperdesk-code-review.png')


def review_fixture():
    seed = fixture()
    coding = seed['questions'][0]
    prefix = 'def check_solution(fn):\n    print(fn(2))\n\n'
    suffix = '\n\ncheck_solution(solve)\n'
    template = prefix + 'def solve(n):\n    # TODO\n    pass' + suffix
    questions = [{**coding, 'id': name, 'coding': {**coding['coding'], 'starter': {'python': template}}}
                 for name in ['focused', 'modified']]
    record = attempt(paper('P1', 'source', questions), 'CODE-OLD', 1)
    source = prefix + 'def solve(n):\n    return n * 3' + suffix
    record['answers'] = ['```python\n' + code + '```' for code in [source, source.replace('fn(2)', 'fn(7)')]]
    record['questionGrades'] = {q['id']: {'score': 2, 'comment': '待订正'} for q in questions}
    seed['attempts'].append(record)
    return seed


def verify_code_review(page):
    page.locator('[data-page="history"]').click()
    page.locator('[data-a="viewHistory:CODE-OLD"]').click()
    code = page.locator('.review-electronic-answer code')
    expect(code.locator('.token.function')).to_have_text('solve')
    expect(code).not_to_contain_text('check_solution')
    page.locator('[data-review-scope]').click()
    expect(code).to_contain_text('check_solution(solve)')
    page.locator('[data-review-mode="correction"]').click()
    expect(code).not_to_contain_text('check_solution')
    page.locator('[data-correction-action="importCode"]').click()
    correction = page.locator('.correction-editor .editable code')
    expect(correction.locator('.token.function')).to_have_text('solve')
    expect(correction).not_to_contain_text('check_solution')
    expect(page.locator('.correction-save-status')).to_have_text('已保存')
    page.locator('[data-review-question="1"]').click()
    expect(code).to_contain_text('fn(7)')
    expect(page.locator('[data-review-scope]')).to_have_count(0)
    page.locator('[data-review-question="0"]').click()
    expect(correction).to_contain_text('return n * 3')
    expect(page.locator('[data-correction-action="importCode"]')).to_have_count(0)
    assert 'fn(2)' in state(page)['attempts'][0]['answers'][0]


def main():
    initializer = BRIDGE + ''';
window.paperdesk.onWindowFocus = () => {};
window.paperdesk.runCode = async request => {
    const entry = window.paperdesk.load().active.codeAnswers[request.index];
    await new Promise(resolve => setTimeout(resolve, window.testCodeDelay || 0));
    return {status:'success', phase:'run', stdout:'5\\n', stderr:'', exitCode:0, durationMs:10,
            source:entry.sources[entry.language], input:entry.stdin, language:entry.language};
};
window.paperdesk.stopCode = async () => {};
'''
    initializer += "localStorage.setItem('continuity-persisted', JSON.stringify(" + json.dumps(review_fixture(), ensure_ascii=False) + '));'
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'), headless=True)
        page = browser.new_page(viewport={'width': 1450, 'height': 980})
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.add_init_script(initializer)
        page.goto(ENTRY)
        verify_code_review(page)
        verify_question_form(page)
        source = verify_editor(page)
        page.screenshot(path='/private/tmp/paperdesk-code-editor.png')
        verify_run_and_submit(page, source)
        assert not errors, errors
        browser.close()
    print('PASS coding question form, editor, language drafts, run panel and archived source')


if __name__ == '__main__':
    main()
