"""验证目录管理、录题目录选择，以及常用筛选的保存、重置和应用。"""

from pathlib import Path
import os

from playwright.sync_api import sync_playwright, expect

from ui_design import open_filters

PROJECT = Path(__file__).resolve().parents[1]


def workspace_state(page):
    return page.evaluate("() => window.paperdesk ? window.paperdesk.load() : JSON.parse(localStorage.getItem('paperdesk-v1'))")


def choose_folder(page, picker_id, path, search_text):
    picker = page.locator(f'[data-picker="{picker_id}"]')
    picker.locator('[data-picker-open]').click()
    picker.locator('[data-picker-search]').fill(search_text)
    picker.locator(f'[data-picker-path="{path}"]').click()
    expect(page.locator('#' + picker_id)).to_have_value(path)


def create_folder_in_picker(page, picker_id, path):
    picker = page.locator(f'[data-picker="{picker_id}"]')
    picker.locator('[data-picker-open]').click()
    picker.locator('[data-picker-new]').fill(path)
    picker.locator('[data-picker-create]').click()
    expect(page.locator('#' + picker_id)).to_have_value(path)


def rename_directory(page, path, name):
    page.locator(f'[data-folder-node="{path}"]').click(button='right')
    page.get_by_role('menuitem', name='重命名', exact=True).click()
    page.locator('.folder-inline-input').fill(name)
    page.locator('.folder-inline-input').press('Enter')


def verify_directory_management(page):
    rename_directory(page, '数学', '数学基础')
    state = workspace_state(page)
    assert next(question for question in state['questions'] if question['id'] == 'STAT-001')['folder'] == '数学基础/数理统计'
    assert state['papers'][0]['questions'][0]['folder'].startswith('数学/')

    page.locator('[data-folder-node="数学基础"]').click(button='right')
    page.get_by_role('menuitem', name='新建子目录', exact=True).click()
    page.locator('.folder-inline-input').fill('测度论')
    page.locator('.folder-inline-input').press('Enter')
    page.locator('[data-folder-node="数学基础/测度论"]').drag_to(page.locator('[data-folder-node="机器学习"]'))
    assert '机器学习/测度论' in workspace_state(page)['folders']

    page.locator('.collection-root').click(button='right')
    page.get_by_role('menuitem', name='新建目录', exact=True).click()
    page.locator('.folder-inline-input').fill('机器学习')
    page.locator('.folder-inline-input').press('Enter')
    expect(page.locator('#toast')).to_contain_text('已存在')
    expect(page.locator('.folder-inline-input')).to_be_visible()
    page.locator('.folder-inline-input').press('Escape')


def verify_question_folder_picker(page):
    page.locator('[data-a="newQuestion"]').click()
    expect(page.locator('#newFolder')).to_have_value('机器学习/测度论')
    page.locator('#newTitle').fill('目录录题验证')
    page.locator('#questionEditor [data-mode="source"]').click()
    page.locator('#questionEditor .source').fill('目录选择和新建后仍然保留的题干。')
    page.evaluate("window.questionDraftBeforePicker = document.querySelector('#questionEditor .source')")
    choose_folder(page, 'newFolder', '数学基础/数理统计', '数理')
    create_folder_in_picker(page, 'newFolder', '自定义/案例')
    assert page.evaluate("window.questionDraftBeforePicker === document.querySelector('#questionEditor .source')")
    expect(page.locator('#questionEditor .source')).to_have_value('目录选择和新建后仍然保留的题干。')
    page.locator('#modalOK').click()
    expect(page.locator('.detailtitle h2')).to_have_text('目录录题验证')
    page.locator('[data-a="editQuestion"]').first.click()
    page.locator('#newTitle').fill('目录录题验证已修改')
    create_folder_in_picker(page, 'newFolder', '自定义/编辑中创建')
    page.locator('#modalOK').click()
    saved = next(question for question in workspace_state(page)['questions'] if question['title'] == '目录录题验证已修改')
    assert saved['folder'] == '自定义/编辑中创建'
    assert saved['stem'] == '目录选择和新建后仍然保留的题干。'

    page.locator('[data-folder="自定义/案例"]').click()
    page.locator('[data-a="quickQuestion"]').click()
    expect(page.locator('#quickFolder')).to_have_value('自定义/案例')
    page.locator('#quickTitle').fill('快速录题选父目录')
    page.locator('#quickEditor [data-mode="source"]').click()
    page.locator('#quickEditor .source').fill('选择之前只有子目录的父级分类。')
    choose_folder(page, 'quickFolder', '自定义', '自定义')
    page.locator('#modalOK').click()
    assert next(question for question in workspace_state(page)['questions'] if question['title'] == '快速录题选父目录')['folder'] == '自定义'

    page.locator('[data-a="quickQuestion"]').click()
    expect(page.locator('#quickFolder')).to_have_value('自定义')
    page.locator('[data-picker="quickFolder"] [data-picker-open]').click()
    page.keyboard.press('Escape')
    expect(page.locator('.modal')).to_be_visible()
    expect(page.locator('[data-picker="quickFolder"] .folder-picker-panel')).to_be_hidden()
    page.locator('#modalCancel').click()


def verify_common_filters(page):
    page.locator('[data-reading-toggle]').click()
    page.locator('#qSearch').fill('极大似然')
    expect(page.locator('#qSearch')).to_be_focused()
    expect(page.locator('.listpane')).to_be_visible()
    page.locator('[data-folder="all"]').click()
    open_filters(page)
    expect(page.locator('[data-a="saveFilter"]')).to_be_disabled()
    page.locator('#qSearch').fill('极大似然')
    page.locator('#levelFilter').select_option('3')
    page.locator('#statusFilter').select_option('未掌握')
    expect(page.locator('[data-a="saveFilter"]')).to_be_enabled()
    page.locator('[data-a="saveFilter"]').click()
    expect(page.locator('.filter-save-summary')).to_contain_text('搜索：极大似然')
    expect(page.locator('.filter-save-summary')).to_contain_text('难度：L3')
    page.locator('#filterName').fill('统计未掌握')
    page.locator('#modalOK').click()
    open_filters(page)
    expect(page.locator('.search-filter-popover [data-a="useFilter:0"]')).to_have_text('统计未掌握')
    page.locator('[data-reset-filters]').click()
    expect(page.locator('#qSearch')).to_have_value('')
    expect(page.locator('#levelFilter')).to_have_value('all')
    expect(page.locator('#statusFilter')).to_have_value('all')
    open_filters(page)
    page.locator('[data-a="useFilter:0"]').click()
    expect(page.locator('#qSearch')).to_have_value('极大似然')
    expect(page.locator('#statusFilter')).to_have_value('未掌握')

    page.locator('[data-folder="数学基础/数理统计"]').click()
    open_filters(page)
    page.locator('[data-a="saveFilter"]').click()
    page.locator('#filterName').fill('统计目录')
    page.locator('#modalOK').click()
    rename_directory(page, '数学基础', '数学')
    open_filters(page)
    page.locator('[data-a="useFilter:1"]').click()
    expect(page.locator('[data-folder="数学/数理统计"]')).to_have_class('folder active')
    assert workspace_state(page)['settings']['savedFilters'][1]['folder'] == '数学/数理统计'


def verify_delete_preserves_questions(page):
    page.locator('[data-folder-node="自定义/编辑中创建"]').click(button='right')
    page.get_by_role('menuitem', name='删除目录…', exact=True).click()
    expect(page.locator('.modalbody')).to_contain_text('题目内容和历史作答会保留')
    page.locator('#modalOK').click()
    state = workspace_state(page)
    assert '自定义/编辑中创建' not in state['folders']
    question = next(question for question in state['questions'] if question['title'] == '目录录题验证已修改')
    assert question['folder'] == '待整理'
    assert question['stem'] == '目录选择和新建后仍然保留的题干。'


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
        verify_directory_management(page)
        verify_question_folder_picker(page)
        verify_common_filters(page)
        verify_delete_preserves_questions(page)
        assert not errors, errors
        browser.close()
    print('PASS custom directories, draft-safe folder picker, common filters and preserving questions')


if __name__ == '__main__':
    main()
