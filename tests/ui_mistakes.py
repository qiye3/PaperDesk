"""验证自动未分类、错因管理、手动记录、订正联动和题库历史。"""

from copy import deepcopy
from pathlib import Path
import json
import os

from playwright.sync_api import expect, sync_playwright
from ui_corrections import fixture as correction_fixture
from ui_papers import BRIDGE, ENTRY, state


def fixture():
    data = correction_fixture()
    retake = deepcopy(data['attempts'][0])
    retake.update(id='A2', date='2026-12-03', start=2)
    retake['questionGrades']['joint--a']['score'] = 0
    retake['questionGrades']['joint--b']['score'] = 6
    retake['grade']['score'] = 11
    data['attempts'].append(retake)
    return data


def record_id(attempt_id, question_id):
    return 'mistake:' + json.dumps([attempt_id, question_id], separators=(',', ':'))


def row(page, identifier):
    return page.locator(f"[data-mistake-row='{identifier}']")


def save_causes(page, categories, note):
    for category in categories:
        page.locator(f'.mistake-category-options input[value="{category}"]').check()
    page.locator('#mistakeNote').fill(note)
    page.locator('#modalOK').click()
    expect(page.locator('.modal')).to_have_count(0)


def verify_classification_and_filters(page):
    page.locator('[data-page="mistakes"]').click()
    expect(page.locator('.mistake-records .mistake-row')).to_have_count(3)
    page.locator('[data-mistake-category="none"]').click()
    expect(page.locator('.mistake-records .mistake-row')).to_have_count(3)
    page.locator('[data-panel-toggle="mistakeCategories"]').click()
    expect(page.locator('#mistakeCategoriesPane')).to_be_hidden()
    page.locator('[data-panel-toggle="mistakeCategories"]').click()
    identifier = record_id('A1', 'joint--a')
    row(page, identifier).locator('[data-mistake-edit-id]').click()
    save_causes(page, ['cause-conditions', 'cause-calculation'], '没有检查定理的适用条件')
    page.locator('[data-mistake-category="cause-conditions"]').click()
    expect(page.locator('.mistake-records .mistake-row')).to_have_count(1)
    expect(row(page, identifier)).to_contain_text('没有检查定理的适用条件')
    page.locator('#mistakeQuery').fill('适用条件')
    expect(page.locator('.mistake-records .mistake-row')).to_have_count(1)
    page.locator('[data-mistake-filter="from"]').fill('2026-12-03')
    expect(page.locator('.mistake-records .mistake-row')).to_have_count(0)
    page.locator('[data-mistake-filter="from"]').fill('')
    page.locator('[data-mistake-filter="source"]').select_option('reading')
    expect(page.locator('.mistake-records .mistake-row')).to_have_count(0)
    page.locator('[data-mistake-filter="source"]').select_option('paper:P1')
    expect(page.locator('.mistake-records .mistake-row')).to_have_count(1)
    page.locator('[data-mistake-reset]').click()
    row(page, record_id('A1', 'joint--b')).drag_to(page.locator('[data-mistake-category="cause-calculation"]'))
    expect(row(page, record_id('A1', 'joint--b'))).to_contain_text('推导计算')


def verify_review_link(page):
    identifier = record_id('A1', 'joint--a')
    row(page, identifier).get_by_role('button', name='订正', exact=True).click()
    expect(page.locator('.review-question-chip.active')).to_have_attribute('data-review-question', '0')
    expect(page.locator('.mistake-strip')).to_contain_text('条件遗漏')
    page.locator('.correction-editor [data-mode="source"]').click()
    page.locator('.correction-editor .source').fill('核对条件后重新证明')
    page.locator('[data-correction-action="complete"]').click()
    page.locator('[data-page="mistakes"]').click()
    expect(page.locator('.mistake-records .mistake-row')).to_have_count(2)
    page.locator('[data-mistake-filter="progress"]').select_option('completed')
    expect(page.locator('.mistake-records .mistake-row')).to_have_count(1)
    expect(row(page, identifier)).to_contain_text('已订正')
    row(page, identifier).get_by_role('button', name='订正', exact=True).click()
    page.locator('[data-a="collectQuestion:A1:0"]').click()
    page.locator('[data-page="library"]').click()
    page.locator('[data-q="Q1"]').click()
    page.locator('[data-tab="历史"]').click()
    expect(page.locator('.question-mistake-history .mistake-row')).to_have_count(2)


def verify_manual_record(page):
    page.locator('[data-tab="笔记"]').click()
    page.locator('#noteEditor [data-mode="source"]').click()
    page.locator('#noteEditor .source').fill('记录错因时保留的个人笔记')
    page.evaluate('window.mistakeNoteNode = document.querySelector("#noteEditor .source")')
    page.locator('[data-mistake-edit]').click()
    page.locator('.mistake-category-options input[value="cause-understanding"]').check()
    page.locator('#mistakeNote').fill('把条件独立误当成独立')
    previous = len(state(page)['mistakes'])
    page.evaluate('window.failWorkspaceWrite = true')
    page.locator('#modalOK').click()
    expect(page.locator('.modal')).to_be_visible()
    assert len(state(page)['mistakes']) == previous
    page.evaluate('window.failWorkspaceWrite = false')
    page.locator('#modalOK').click()
    assert page.evaluate('window.mistakeNoteNode === document.querySelector("#noteEditor .source")')
    record = next(record for record in state(page)['mistakes'] if record['kind'] == 'manual')
    page.locator('[data-mistake-edit]').click()
    save_causes(page, [], '另一条阅读错误')
    other = next(item for item in state(page)['mistakes'] if item['kind'] == 'manual' and item['id'] != record['id'])
    page.locator('[data-mistake-question="Q1"]').click()
    expect(page.locator('.question-mistake-history .mistake-row')).to_have_count(4)
    row(page, other['id']).locator('[data-mistake-edit-id]').click()
    page.locator('[data-mistake-delete]').click()
    expect(page.locator('.question-mistake-history .mistake-row')).to_have_count(3)
    row(page, record['id']).get_by_role('button', name='订正', exact=True).click()
    correction_id = 'correction:' + json.dumps([record['attemptId'], 'Q1'], separators=(',', ':'))
    root = page.locator(f"[data-correction-id='{correction_id}']")
    expect(root).to_be_visible()
    root.locator('[data-mode="source"]').click()
    root.locator('.source').fill('阅读后补充的订正过程')
    root.locator('[data-correction-action="complete"]').click()
    page.locator('[data-page="mistakes"]').click()
    page.locator('[data-mistake-filter="source"]').select_option('reading')
    page.locator('[data-mistake-filter="progress"]').select_option('completed')
    expect(page.locator('.mistake-records .mistake-row')).to_have_count(1)
    expect(row(page, record['id'])).to_contain_text('已订正')
    page.locator('[data-mistake-filter="progress"]').select_option('pending')
    expect(page.locator('.mistake-records .mistake-row')).to_have_count(0)
    page.locator('[data-mistake-reset]').click()
    page.locator('[data-mistake-filter="progress"]').select_option('all')
    return record['id']


def category_menu(page, identifier, action):
    page.locator(f'[data-mistake-category="{identifier}"]').click(button='right')
    page.get_by_role('menuitem', name=action, exact=True).click()


def verify_category_management(page, manual_id):
    page.locator('#mistakeCategoriesPane .navlabel').click(button='right')
    page.get_by_role('menuitem', name='新建分类', exact=True).click()
    page.locator('#mistakeCategoryName').fill('公式使用')
    page.locator('#modalOK').click()
    custom = next(category['id'] for category in state(page)['mistakeCategories'] if category['name'] == '公式使用')
    category_menu(page, 'cause-understanding', '重命名')
    page.locator('#mistakeCategoryName').fill('理解偏差')
    page.locator('#modalOK').click()
    expect(row(page, manual_id)).to_contain_text('理解偏差')
    category_menu(page, 'cause-understanding', '合并到…')
    page.locator('#mistakeCategoryName').select_option(custom)
    page.locator('#modalOK').click()
    expect(row(page, manual_id)).to_contain_text('公式使用')
    category_menu(page, custom, '删除分类…')
    page.locator('#modalOK').click()
    expect(row(page, manual_id)).to_contain_text('未分类')
    assert next(record for record in state(page)['mistakes'] if record['id'] == manual_id)['note'] == '把条件独立误当成独立'
    page.locator('[data-theme-toggle]').click()
    assert row(page, manual_id).evaluate('element => getComputedStyle(element).backgroundColor') == 'rgb(11, 11, 12)'
    page.screenshot(path='/private/tmp/paperdesk-mistakes-preview.png')
    page.locator('[data-theme-toggle]').click()
    page.reload()
    page.locator('[data-page="mistakes"]').click()
    page.locator('[data-mistake-filter="progress"]').select_option('all')
    expect(row(page, manual_id)).to_contain_text('把条件独立误当成独立')


def main():
    seed = json.dumps(fixture(), ensure_ascii=False)
    initializer = f""";
        if (!localStorage.getItem('continuity-persisted')) {{
            localStorage.setItem('continuity-persisted', JSON.stringify({seed}));
        }}
    """
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH', '/usr/bin/chromium'), headless=True)
        page = browser.new_page(viewport={'width': 1470, 'height': 920})
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.add_init_script(BRIDGE + initializer)
        page.goto(ENTRY)
        verify_classification_and_filters(page)
        verify_review_link(page)
        manual_id = verify_manual_record(page)
        verify_category_management(page, manual_id)
        assert not errors, errors
        browser.close()
    print('PASS mistake categories, filters, review links, manual corrections and persistence')


if __name__ == '__main__':
    main()
