"""验证 Zotero 式目录树拖动、右键、行内编辑及题目数据保留。"""

from pathlib import Path
import os

from playwright.sync_api import sync_playwright, expect

from ui_folders_filters import workspace_state

PROJECT = Path(__file__).resolve().parents[1]


def folder_node(page, path):
    return page.locator(f'[data-folder-node="{path}"]')


def verify_collection_dragging(page):
    expect(page.locator('[data-directory-manager]')).to_have_count(0)
    expect(page.locator('.collection-root .ib')).to_have_count(0)
    for path in ['机器学习', '量化研究']:
        page.locator(f'[data-collapse="{path}"]').click()
    folder_node(page, '数学').drag_to(folder_node(page, '量化研究'))
    state = workspace_state(page)
    assert all(question['folder'].startswith('量化研究/数学/') for question in state['questions'] if question['id'].startswith(('STAT-', 'PROB-', 'MATH-')))
    assert state['papers'][0]['questions'][0]['folder'].startswith('数学/')
    folder_node(page, '量化研究/数学').drag_to(page.locator('.collection-root'))
    state = workspace_state(page)
    assert next(question for question in state['questions'] if question['id'] == 'STAT-001')['folder'] == '数学/数理统计'

    # 验证整个目录不能移入自己的子目录。
    before = workspace_state(page)['folders']
    folder_node(page, '数学').drag_to(folder_node(page, '数学/数理统计'))
    assert workspace_state(page)['folders'] == before

    page.locator('.collection-root').click(button='right')
    page.get_by_role('menuitem', name='新建目录', exact=True).click()
    page.locator('.folder-inline-input').fill('数理统计')
    page.locator('.folder-inline-input').press('Enter')
    before = workspace_state(page)['folders']
    folder_node(page, '数学/数理统计').drag_to(page.locator('.collection-root'))
    assert workspace_state(page)['folders'] == before

    page.locator('[data-folder="数学"]').click()
    page.locator('[data-q="STAT-001"]').drag_to(folder_node(page, '机器学习'))
    state = workspace_state(page)
    assert next(question for question in state['questions'] if question['id'] == 'STAT-001')['folder'] == '机器学习'
    assert len(state['questions']) == 9


def verify_inline_tree_operations(page):
    page.locator('[data-folder="数学"]').click()
    page.locator('[data-q="PROB-002"]').click()
    page.locator('[data-tab="笔记"]').click()
    page.locator('#noteEditor [data-mode="source"]').click()
    page.locator('#noteEditor .source').fill('操作目录树时保留的笔记')
    page.evaluate("window.noteWhileManagingTree = document.querySelector('#noteEditor .source')")
    folder_node(page, '数学').locator('[data-folder]').focus()
    page.keyboard.press('F2')
    page.locator('.folder-inline-input').fill('取消的改名')
    page.locator('.folder-inline-input').press('Escape')
    expect(folder_node(page, '数学')).to_be_visible()
    page.locator('[data-collapse="数学"]').click()
    assert page.evaluate("window.noteWhileManagingTree === document.querySelector('#noteEditor .source')")
    expect(page.locator('#noteEditor .source')).to_have_value('操作目录树时保留的笔记')

    page.locator('.collection-root').click(button='right')
    page.get_by_role('menuitem', name='新建目录', exact=True).click()
    page.locator('.folder-inline-input').fill('新建后取消')
    page.locator('.folder-inline-input').press('Escape')
    assert '新建后取消' not in workspace_state(page)['folders']
    folder_node(page, '数理统计').click(button='right')
    page.get_by_role('menuitem', name='重命名', exact=True).click()
    page.locator('.folder-inline-input').fill('自定义统计')
    page.locator('.folder-inline-input').press('Enter')
    expect(folder_node(page, '自定义统计')).to_be_visible()
    page.reload()
    expect(folder_node(page, '自定义统计')).to_be_visible()
    assert next(question for question in workspace_state(page)['questions'] if question['id'] == 'STAT-001')['folder'] == '机器学习'


def main():
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            executable_path=os.environ.get('CHROMIUM_PATH', '/usr/bin/chromium'),
            headless=True,
        )
        page = browser.new_page(viewport={'width': 1440, 'height': 940})
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto((PROJECT / 'src/renderer/index.html').as_uri())
        page.locator('[data-page="library"]').click()
        expect(page.locator('.qrow').first).to_be_visible()
        verify_collection_dragging(page)
        verify_inline_tree_operations(page)
        assert not errors, errors
        browser.close()
    print('PASS collection tree dragging, root moves, cycle/collision rejection and inline editing')


if __name__ == '__main__':
    main()
