"""验证标签栏、快捷打标、拖动批量、筛选管理以及复盘收录。"""

from pathlib import Path
import json
import os

from playwright.sync_api import expect, sync_playwright
from ui_corrections import fixture as correction_fixture
from ui_papers import BRIDGE, ENTRY, question, state

PROJECT = Path(__file__).resolve().parents[1]
OUTPUT = PROJECT / 'dist/tags-review'


def fixture():
    data = correction_fixture()
    for identifier, folder, tags in [
        ('qa', '数学', ['递推']),
        ('qb', '数学', ['递推', '条件期望']),
        ('qc', '数学/概率', ['条件期望']),
        ('outside', '其他', ['递推']),
    ]:
        item = question(identifier)
        item.update(folder=folder, tags=tags, stem='例题正文\n\n' * 60)
        data['questions'].append(item)
    data['folders'] += ['数学/概率', '其他']
    return data


def select_tag(page, name):
    page.locator('.tag-sidebar [data-tag-name]').filter(has_text=name).get_by_text(name, exact=True).click()


def edit_tags(page, name):
    page.locator('[data-tag-edit]').click()
    search = page.get_by_role('textbox', name='搜索或新建标签', exact=True)
    search.fill(name)
    search.press('Enter')
    expect(page.locator('.tag-picker-option').filter(has_text=name)).to_have_attribute('aria-checked', 'true')
    search.press('Escape')


def tag_menu(page, name, action):
    row = page.locator('[data-tag-name]').filter(has=page.get_by_text(name, exact=True))
    row.click(button='right')
    page.get_by_role('menuitem', name=action, exact=True).click()


def verify_filters(page):
    page.locator('[data-page="library"]').click()
    page.locator('[data-folder="数学"]').click()
    select_tag(page, '递推')
    expect(page.locator('.qrow')).to_have_count(2)
    select_tag(page, '条件期望')
    expect(page.locator('.qrow')).to_have_count(1)
    expect(page.locator('.qrow')).to_have_attribute('data-q', 'qb')
    page.locator('[data-tag-match]').select_option('any')
    expect(page.locator('.qrow')).to_have_count(3)
    page.locator('[data-folder="其他"]').click()
    expect(page.locator('.qrow')).to_have_count(1)
    page.locator('[data-folder="all"]').click()
    expect(page.locator('.qrow')).to_have_count(4)
    page.locator('#qSearch').fill('不存在的正文')
    expect(page.locator('.qrow')).to_have_count(0)
    page.locator('#qSearch').fill('')
    page.locator('.library-search-filters summary').click()
    page.locator('[data-a="saveFilter"]').click()
    page.locator('#filterName').fill('解法组合')
    page.locator('#modalOK').click()
    saved = state(page)['settings']['savedFilters'][0]
    assert saved['tags'] == ['递推', '条件期望']
    assert saved['tagMode'] == 'any'
    page.locator('[data-tag-clear]').click()
    expect(page.locator('.qrow')).to_have_count(5)
    page.locator('.library-search-filters summary').click()
    page.locator('[data-a="useFilter:0"]').click()
    expect(page.locator('.qrow')).to_have_count(4)
    page.reload()
    page.locator('[data-page="library"]').click()
    expect(page.locator('[data-tag-match]')).to_have_value('any')
    page.locator('[data-tag-clear]').click()


def verify_inline_and_layout(page):
    page.locator('[data-q="qa"]').click()
    page.locator('[data-tab="笔记"]').click()
    page.locator('#noteEditor [data-mode="source"]').click()
    editor = page.locator('#noteEditor .source')
    editor.fill('保留输入和撤销记录')
    page.evaluate('window.originalNoteNode = document.querySelector("#noteEditor .source")')
    edit_tags(page, '生成函数')
    assert page.evaluate('window.originalNoteNode === document.querySelector("#noteEditor .source")')
    expect(editor).to_have_value('保留输入和撤销记录')
    assert '生成函数' in next(item for item in state(page)['questions'] if item['id'] == 'qa')['tags']
    page.locator('[data-tag-edit]').click()
    search = page.get_by_role('textbox', name='搜索或新建标签', exact=True)
    search.fill('失败后重试')
    page.evaluate('window.failWorkspaceWrite = true')
    search.press('Enter')
    assert '失败后重试' not in next(item for item in state(page)['questions'] if item['id'] == 'qa')['tags']
    expect(page.locator('[data-picker-name="失败后重试"]')).to_have_attribute('aria-checked', 'false')
    page.evaluate('window.failWorkspaceWrite = false')
    search.press('Enter')
    expect(page.locator('[data-picker-name="失败后重试"]')).to_have_attribute('aria-checked', 'true')
    search.press('Escape')
    page.locator('[data-tag-toggle]').click()
    expect(page.locator('.tag-sidebar-list')).to_be_hidden()
    page.locator('[data-tag-toggle]').click()
    handle = page.get_by_role('separator', name='调整标签栏高度')
    handle.focus()
    handle.press('ArrowUp')
    assert state(page)['settings']['tagsHeight'] >= 240
    OUTPUT.mkdir(parents=True, exist_ok=True)
    page.screenshot(path=str(OUTPUT / 'tags-light.png'))
    page.locator('[data-theme-toggle]').click()
    page.locator('[data-tag-edit]').click()
    page.screenshot(path=str(OUTPUT / 'tags-dark.png'))
    page.keyboard.press('Escape')
    page.locator('[data-theme-toggle]').click()


def verify_drag_batch_and_management(page):
    page.locator('.tag-sidebar-heading').click(button='right')
    page.get_by_role('menuitem', name='新建标签', exact=True).click()
    page.locator('#tagName').fill('待复盘')
    page.locator('#modalOK').click()
    page.locator('[data-a="toggleBatch"]').click()
    page.locator('[data-batch-id="qa"]').check()
    page.locator('[data-batch-id="qb"]').check()
    page.locator('[data-q="qa"]').drag_to(page.locator('[data-tag-name="待复盘"]'))
    for identifier in ['qa', 'qb']:
        item = next(item for item in state(page)['questions'] if item['id'] == identifier)
        assert '待复盘' in item['tags']
        assert item['folder'] == '数学'
    page.locator('[data-a="batchTags"]').click()
    page.locator('[data-picker-operation]').select_option('remove')
    page.get_by_role('textbox', name='搜索或新建标签', exact=True).fill('待复盘')
    page.locator('[data-picker-name="待复盘"]').click()
    page.locator('[data-picker-apply]').click()
    for item in state(page)['questions']:
        assert '待复盘' not in item['tags']
    page.locator('[data-a="toggleBatch"]').click()
    select_tag(page, '递推')
    tag_menu(page, '递推', '重命名')
    page.locator('#tagName').fill('递推法')
    page.locator('#modalOK').click()
    expect(page.locator('#libraryTagFilter')).to_contain_text('递推法')
    expect(page.locator('.qrow')).to_have_count(3)
    assert state(page)['settings']['savedFilters'][0]['tags'] == ['递推法', '条件期望']
    tag_menu(page, '递推法', '合并到…')
    page.locator('#tagName').select_option('条件期望')
    page.locator('#modalOK').click()
    expect(page.locator('[data-tag-name="递推法"]')).to_have_count(0)
    expect(page.locator('#libraryTagFilter')).to_contain_text('条件期望')
    count = len(state(page)['questions'])
    tag_menu(page, '条件期望', '删除标签…')
    page.locator('#modalOK').click()
    expect(page.locator('[data-tag-name="条件期望"]')).to_have_count(0)
    assert len(state(page)['questions']) == count


def verify_review_collection(page):
    before = state(page)['attempts'][0]
    page.locator('[data-page="history"]').click()
    page.locator('[data-a="correctAttempt:A1"]').click()
    page.locator('[data-review-question="1"]').click()
    edit_tags(page, '独立性')
    page.locator('[data-a="collectQuestion:A1:1"]').click()
    saved = state(page)
    collected = next(item for item in saved['questions'] if any(origin.get('partId') == 'b' for origin in item.get('paperOrigins', [])))
    assert '独立性' in collected['tags']
    assert saved['attempts'][0]['answers'] == before['answers']
    assert saved['attempts'][0]['questionGrades'] == before['questionGrades']
    page.locator('[data-page="library"]').click()
    page.locator(f'[data-q="{collected["id"]}"]').click()
    edit_tags(page, '已归纳')
    page.locator('[data-page="history"]').click()
    page.locator('[data-a="viewHistory:A1"]').click()
    page.locator('[data-review-question="1"]').click()
    expect(page.locator('.question-tags')).to_contain_text('已归纳')


def verify_exam_labels_hidden(page):
    page.locator('[data-page="papers"]').click()
    page.locator('[data-a="startPaper:P1"]').click()
    page.locator('#fullToggle').uncheck()
    page.locator('#modalOK').click()
    expect(page.locator('#examTimer')).to_be_visible()
    expect(page.locator('.question-tags, .tag-sidebar, .tag-picker')).to_have_count(0)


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
        verify_filters(page)
        verify_inline_and_layout(page)
        verify_drag_batch_and_management(page)
        verify_review_collection(page)
        verify_exam_labels_hidden(page)
        assert not errors, errors
        browser.close()
    print('PASS tag management, filters, drag and review collection')


if __name__ == '__main__':
    main()
