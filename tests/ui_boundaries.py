"""验证批量/导入失败回滚、恢复隔离、公式与输入法边界。"""

from pathlib import Path
import json
import os

from playwright.sync_api import sync_playwright, expect

from ui_reliability import NATIVE_MOCK, select_middle_text
from ui_folders_filters import choose_folder

PROJECT = Path(__file__).resolve().parents[1]
ENTRY = (PROJECT / 'src/renderer/index.html').as_uri()


def upload(page, action, payload):
    with page.expect_file_chooser() as chooser:
        page.locator(f'[data-a="{action}"]').click()
    chooser.value.set_files({
        'name': 'boundary-input.json',
        'mimeType': 'application/json',
        'buffer': json.dumps(payload, ensure_ascii=False).encode(),
    })


def persisted(page):
    return page.evaluate("window.auditPersisted || (window.paperdesk ? window.paperdesk.load() : JSON.parse(localStorage.getItem('paperdesk-v1')))")


def verify_failed_batch(page, action):
    original = persisted(page)
    page.locator('[data-a="toggleBatch"]').click()
    page.locator('[data-batch-id="STAT-001"]').check()
    page.locator(f'[data-a="batch{action}"]').click()
    if action == 'Move':
        choose_folder(page, 'batchFolder', '待整理', '待整理')
    elif action == 'Edit':
        page.locator('#batchTags').fill('等待写入的批量标签')
    page.evaluate('window.auditRejectSaves = true')
    page.locator('#modalOK').click()
    expect(page.locator('.modal')).to_be_visible()
    expect(page.locator('#toast')).to_contain_text('保存失败')
    assert persisted(page)['questions'] == original['questions']
    expect(page.locator('#listFoot')).to_have_text('已选 1 道')
    page.evaluate('window.auditRejectSaves = false')
    page.locator('#modalCancel').click()
    page.locator('[data-theme-toggle]').click()
    assert persisted(page)['questions'] == original['questions']
    page.locator(f'[data-a="batch{action}"]').click()
    if action == 'Move':
        choose_folder(page, 'batchFolder', '待整理', '待整理')
    elif action == 'Edit':
        page.locator('#batchTags').fill('确认保存的标签')
    page.locator('#modalOK').click()
    expect(page.locator('.modal')).to_have_count(0)
    state = persisted(page)
    if action == 'Delete':
        assert len(state['questions']) == 8
        assert state['trash'][0]['id'] == 'STAT-001'
    else:
        question = next(item for item in state['questions'] if item['id'] == 'STAT-001')
        if action == 'Move':
            assert question['folder'] == '待整理'
        else:
            assert '确认保存的标签' in question['tags']


def verify_failed_import(page):
    original = persisted(page)
    question = dict(original['questions'][0], id='RETRY-IMPORT', title='失败后重试导入', stem='需要原子提交的导入内容')
    page.evaluate('window.auditRejectSaves = true')
    upload(page, 'importQuestions', [question])
    expect(page.locator('#modalTitle')).to_have_text('导入尚未保存')
    expect(page.locator('.qrow')).to_have_count(9)
    assert len(persisted(page)['questions']) == 9
    page.evaluate('window.auditRejectSaves = false')
    page.locator('#modalOK').click()
    expect(page.locator('[data-q="RETRY-IMPORT"]')).to_be_visible()
    assert len(persisted(page)['questions']) == 10


def verify_import_errors(page):
    template = persisted(page)['questions'][0]
    valid = dict(template, id='VALID-ROW', stem='有效题目的独特正文')
    invalid = dict(template, id='INVALID-ROW', stem='错误题目的独特正文', subquestions=[None])
    upload(page, 'importQuestions', [valid, invalid])
    expect(page.locator('#modalTitle')).to_have_text('导入结果')
    expect(page.locator('.modalbody')).to_contain_text('新增 1 道 · 重复 0 道 · 失败 1 项')
    expect(page.locator('.import-issues')).to_contain_text('第 2 条')
    expect(page.locator('.import-issues')).to_contain_text('INVALID-ROW')
    expect(page.locator('.import-issues')).to_contain_text('题目必须是对象')
    assert len(persisted(page)['questions']) == 10


def verify_restore_isolation(page):
    original = persisted(page)
    restored = dict(original, questions=[dict(original['questions'][0], title='恢复后的新标题')], papers=[])
    restored.pop('formDrafts', None)
    page.locator('[data-a="editQuestion"]').click()
    page.locator('#newTitle').fill('不属于恢复后工作区的旧草稿')
    page.locator('#modalCancel').click()
    page.locator('#qSearch').fill('旧工作区的关键词')
    page.locator('[data-page="settings"]').click()
    upload(page, 'restore', restored)
    page.locator('#modalOK').click()
    expect(page.locator('#qSearch')).to_have_value('')
    expect(page.locator('.qrow')).to_have_count(1)
    expect(page.locator('.detailtitle h2')).to_have_text('恢复后的新标题')
    page.locator('[data-a="editQuestion"]').click()
    expect(page.locator('#newTitle')).to_have_value('恢复后的新标题')
    page.locator('#modalCancel').click()
    page.reload()
    page.locator('[data-page="library"]').click()
    expect(page.locator('.qrow')).to_have_count(1)
    expect(page.locator('#qSearch')).to_have_value('')


def verify_hidden_selection(page):
    page.locator('[data-a="toggleBatch"]').click()
    page.locator('[data-batch-id="STAT-001"]').check()
    page.locator('#qSearch').fill('PROB-002')
    expect(page.locator('.batchCheck:checked')).to_have_count(0)
    expect(page.locator('#listFoot')).to_contain_text('隐藏 1')
    page.locator('[data-a="batchDelete"]').click()
    expect(page.locator('.batch-selection-preview')).to_contain_text('其中 1 道不在当前页')
    expect(page.locator('.batch-selection-preview')).to_contain_text('STAT-001')
    expect(page.locator('.batch-selection-preview')).to_contain_text('指数分布的参数估计')
    page.locator('#modalCancel').click()
    assert len(persisted(page)['questions']) == 9


def verify_nested_formula_and_ime(page):
    page.locator('.collection-root').click(button='right')
    page.get_by_role('menuitem', name='新建目录', exact=True).click()
    folder = page.locator('.folder-inline-input')
    folder.fill('zhong')
    folder.dispatch_event('keydown', {'key': 'Enter', 'isComposing': True, 'bubbles': True})
    expect(folder).to_be_visible()
    assert 'zhong' not in persisted(page)['folders']
    folder.fill('中文输入目录')
    folder.press('Enter')
    assert '中文输入目录' in persisted(page)['folders']

    page.locator('[data-a="newQuestion"]').click()
    page.locator('#questionEditor .editable').fill('abcdef')
    page.locator('#newTitle').dispatch_event('keydown', {'key': 'Escape', 'isComposing': True, 'bubbles': True})
    expect(page.locator('#newTitle')).to_be_visible()
    select_middle_text(page, '#questionEditor .editable')
    page.locator('#questionEditor [data-tool="math"]').click()
    page.locator('#formulaInput').fill('y')
    page.locator('#modalOK').click()
    page.locator('#questionEditor [data-mode="source"]').click()
    expect(page.locator('#questionEditor .source')).to_have_value('a$y$def')


def main():
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            executable_path=os.environ.get('CHROMIUM_PATH', '/usr/bin/chromium'), headless=True,
        )
        checks = [(verify_failed_batch, action) for action in ['Delete', 'Move', 'Edit']]
        for check in [
            verify_failed_import,
            verify_import_errors,
            verify_restore_isolation,
            verify_hidden_selection,
            verify_nested_formula_and_ime,
        ]:
            checks.append((check, None))
        for check, action in checks:
            page = browser.new_page(viewport={'width': 1440, 'height': 940})
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            if check in [verify_failed_batch, verify_failed_import]:
                page.add_init_script(NATIVE_MOCK)
            page.goto(ENTRY)
            page.locator('[data-page="library"]').click()
            page.wait_for_selector('.qrow')
            if action:
                check(page, action)
            else:
                check(page)
            assert not errors, errors
            page.context.close()
        browser.close()
    print('PASS workspace rollback, import retry/details, restore isolation, hidden selection, formula and IME')


if __name__ == '__main__':
    main()
