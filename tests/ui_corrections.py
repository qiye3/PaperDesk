"""验证对照订正、自动保存、双向笔记关联、失败恢复和公式图片输入。"""

from copy import deepcopy
from pathlib import Path
import json
import os

from playwright.sync_api import expect, sync_playwright
from ui_papers import BRIDGE, ENTRY, paper, question, state
from ui_math_upload import IMAGE, paste_image

PROJECT = Path(__file__).resolve().parents[1]
OUTPUT = PROJECT / 'dist/corrections-review'


def fixture():
    parts = [question('a', '求期望', 4), question('b', '求方差', 6)]
    parent = question('joint', '共享背景：独立同分布样本', 10)
    parent.update(type='综合题', subquestions=parts)
    exam = paper('P1', 'source-probability', [parent, question('solo', '正确题目', 5)])
    snapshots = []
    for index, part in enumerate(parts):
        snapshot = deepcopy(part)
        snapshot.update(id='joint--' + part['id'], sourceQuestionId='joint', partId=part['id'],
                        number='1.' + str(index + 1), stem=parent['stem'] + '\n\n' + part['stem'],
                        solution='参考答案：$E[X]=np$。', explain='参考题解：利用线性性质。')
        snapshots.append(snapshot)
    snapshots.append({**question('solo', '正确题目', 5), 'sourceQuestionId': 'solo', 'number': '2'})
    record = {
        'id': 'A1', 'paperId': 'P1', 'sourcePaperId': 'source-probability', 'title': '概率订正测试',
        'date': '2026-12-02', 'start': 1, 'stage': 'done', 'elapsed': 300,
        'questions': snapshots, 'answers': ['我的原答案\n\n' * 50, '方差答案', '正确答案'],
        'modes': ['mixed', 'electronic', 'electronic'], 'times': [100, 100, 100], 'events': [],
        'attachments': [[{'name': '原答案.png', 'data': 'data:image/png;base64,' + IMAGE}], [], []],
        'questionGrades': {
            'joint--a': {'score': 2, 'comment': '扣分原因：缺少条件'},
            'joint--b': {'score': 0, 'comment': '批改：推导错误'},
            'solo': {'score': 5, 'comment': '正确'},
        },
        'grade': {'score': 7, 'total': 15},
    }
    collected = question('Q1', snapshots[0]['stem'], 4)
    collected.update(note='已有个人笔记', paperOrigins=[{
        'paperKey': 'source-probability', 'questionId': 'joint', 'partId': 'a',
    }])
    return {
        'questions': [collected], 'papers': [exam], 'attempts': [record], 'folders': ['数学'],
        'settings': {}, 'formDrafts': {}, 'active': None,
    }


def open_correction(page):
    page.locator('[data-page="history"]').click()
    page.locator('[data-a="correctAttempt:A1"]').click()
    expect(page.locator('.review-correction-pane')).to_be_visible()


def source_editor(page):
    root = page.locator('.correction-editor').first
    root.locator('[data-mode="source"]').click()
    return root.locator('.source')


def verify_correction(page):
    original = deepcopy(state(page)['attempts'])
    open_correction(page)
    expect(page.locator('[data-correction-filter]')).to_have_value('all')
    expect(page.locator('[data-review-question]')).to_have_count(3)
    page.locator('[data-correction-filter]').select_option('mistakes')
    expect(page.locator('[data-review-question]')).to_have_count(2)
    expect(page.locator('.review-answer-pane')).to_contain_text('缺少条件')
    expect(page.locator('.review-answer-pane')).to_contain_text('参考题解')
    expect(page.locator('.review-image img')).to_have_attribute('alt', '原答案.png')
    left = page.locator('.review-answer-pane')
    assert left.evaluate('node => node.scrollHeight > node.clientHeight')
    left.hover()
    page.mouse.wheel(0, 350)
    expect(left).not_to_have_js_property('scrollTop', 0)
    editor = source_editor(page)
    editor.fill('第一问的订正初稿')
    page.locator('[data-review-question="1"]').click()
    assert state(page)['corrections'][0]['content'] == '第一问的订正初稿'
    source_editor(page).fill('第二问的订正')
    page.locator('[data-correction-action="complete"]').click()
    expect(page.locator('#correctionProgress')).to_have_text('错题订正 1/2')
    page.locator('[data-review-action="nextCorrection"]').click()
    expect(page.locator('.review-question-heading')).to_contain_text('a')
    source_editor(page).fill('第一问最终订正')
    page.locator('[data-correction-action="complete"]').click()
    expect(page.locator('#correctionProgress')).to_have_text('错题订正 2/2')
    handle = page.locator('.correction-resize')
    handle.focus()
    handle.press('ArrowRight')
    expect(handle).to_have_attribute('aria-valuenow', '52')
    page.locator('[data-correction-filter]').select_option('all')
    expect(page.locator('[data-review-question]')).to_have_count(3)
    expect(page.locator('.correction-resize')).to_have_attribute('aria-valuenow', '52')
    page.screenshot(path=str(OUTPUT / 'correction-side-by-side.png'))
    assert state(page)['attempts'] == original


def verify_linked_notes(page):
    page.locator('[data-page="library"]').click()
    page.locator('[data-tab="笔记"]').click()
    expect(page.locator('#noteEditor .editable')).to_have_text('已有个人笔记')
    expect(page.locator('.library-correction')).to_contain_text('第一问最终订正')
    source_editor(page).fill('从题库笔记更新的订正')
    open_correction(page)
    expect(page.locator('.correction-editor .editable')).to_contain_text('从题库笔记更新的订正')
    assert len(state(page)['corrections']) == 2
    page.locator('[data-review-question="1"]').click()
    page.locator('[data-a="collectQuestion:A1:1"]').click()
    page.locator('[data-page="library"]').click()
    collected = next(item for item in state(page)['questions'] if item['id'] != 'Q1')
    page.locator(f'[data-q="{collected["id"]}"]').click()
    page.locator('[data-tab="笔记"]').click()
    expect(page.locator('.library-correction')).to_contain_text('第二问的订正')
    page.screenshot(path=str(OUTPUT / 'correction-library-notes.png'))


def verify_recovery_and_input(page):
    open_correction(page)
    page.locator('[data-review-question="0"]').click()
    editor = source_editor(page)
    page.evaluate('window.failWorkspaceWrite = true; window.failDraftWrite = true')
    editor.fill('失败后恢复的订正')
    page.locator('[data-review-question="1"]').click()
    page.reload()
    open_correction(page)
    expect(source_editor(page)).to_have_value('失败后恢复的订正')
    page.locator('[data-correction-action="retry"]').click()
    expect(page.locator('.correction-save-status')).to_have_text('已保存')
    editor = page.locator('.correction-editor .source')
    editor.fill('')
    editor.press('ControlOrMeta+m')
    expect(editor).to_have_value('$$\n\n$$')
    editor.press_sequentially('frac')
    expect(editor).to_have_value('$$\n\\frac{a}{b}\n$$')
    page.locator('.correction-editor [data-mode="rich"]').click()
    rich = page.locator('.correction-editor .editable')
    rich.click()
    paste_image(page, '.correction-editor .editable')
    expect(rich.locator('img')).to_have_count(1)
    source_editor(page)
    paste_image(page, '.correction-editor .source')
    page.wait_for_function("() => document.querySelector('.correction-editor .source').value.split('data:image/').length === 3")
    page.locator('.correction-editor [data-tool="undo"]').click()
    page.wait_for_function("() => document.querySelector('.correction-editor .source').value.split('data:image/').length === 2")
    page.locator('.correction-editor [data-tool="redo"]').click()
    page.locator('[data-review-mode="grading"]').click()
    expect(page.locator('#questionScore')).to_have_value('2')
    page.locator('[data-review-mode="correction"]').click()
    expect(page.locator('.correction-editor .editable img')).to_have_count(2)
    page.reload()
    open_correction(page)
    expect(page.locator('.correction-editor .editable img')).to_have_count(2)
    assert not state(page)['formDrafts']


def verify_consecutive_formula_carets(page):
    open_correction(page)
    page.locator('[data-review-question="0"]').click()
    first_formula = 'Pr(X_{1} = 1) * Pr(X_{3} = 1)'
    second_formula = 'Pr(X_{1}=1, X_{3} = 1)'
    source_editor(page).fill('第三问：计算\n\n$$\n' + first_formula + '\n$$')
    page.locator('.correction-editor [data-mode="rich"]').click()
    rich = page.locator('.correction-editor .editable')
    rich.locator('p').last.click()
    page.keyboard.insert_text('以及')
    rich.press('ControlOrMeta+m')
    formula = rich.locator('[data-editor-ui="formula"] textarea')
    formula.fill(second_formula)
    formula.press('ControlOrMeta+Enter')
    assert rich.locator('p').last.bounding_box()['height'] > 0
    page.keyboard.insert_text('第二个公式后文')
    assert '第二个公式后文' not in rich.locator('p').filter(has_text='以及').inner_text()
    formula_values = rich.locator('[data-math]').evaluate_all('nodes => nodes.map(node => node.dataset.math)')
    assert formula_values == [first_formula, second_formula]
    source = source_editor(page)
    assert source.input_value().endswith('第二个公式后文')
    assert source.input_value().index(second_formula) < source.input_value().index('第二个公式后文')

    page.locator('.correction-editor [data-mode="rich"]').click()
    rich.locator('p').last.click()
    rich.press('End')
    rich.press('ControlOrMeta+m')
    formula.fill('a=2')
    formula.press('ControlOrMeta+Enter')
    assert rich.locator('p').last.bounding_box()['height'] > 0
    rich.locator('p').last.click()
    page.keyboard.insert_text('第三个公式后文')
    assert source_editor(page).input_value().endswith('第三个公式后文')
    page.locator('[data-review-mode="grading"]').click()
    page.reload()
    open_correction(page)
    expect(rich).to_contain_text('第三个公式后文')
    assert rich.locator('[data-math]').count() == 3


def main():
    OUTPUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            executable_path=os.environ.get('CHROMIUM_PATH', '/usr/bin/chromium'), headless=True,
        )
        page = browser.new_page(viewport={'width': 1470, 'height': 920})
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        seed = json.dumps(fixture(), ensure_ascii=False)
        page.add_init_script(BRIDGE + ';\nif (!localStorage.getItem("continuity-persisted")) localStorage.setItem("continuity-persisted", ' + json.dumps(seed) + ');')
        page.goto(ENTRY)
        try:
            verify_correction(page)
            verify_linked_notes(page)
            verify_recovery_and_input(page)
            verify_consecutive_formula_carets(page)
        except AssertionError:
            print('UI errors:', errors)
            page.screenshot(path=str(OUTPUT / 'failure.png'))
            raise
        assert not errors, errors
        browser.close()
    print('PASS correction comparison, per-part progress, note links, recovery, formula and pasted images')


if __name__ == '__main__':
    main()
