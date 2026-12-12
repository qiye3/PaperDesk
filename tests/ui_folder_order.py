"""验证目录拖动排序、层级移动、保存失败重试和笔记节点保留。"""
from pathlib import Path
import json
import os

from playwright.sync_api import expect, sync_playwright
from ui_continuity import BRIDGE
from ui_papers import question, state

PROJECT = Path(__file__).resolve().parents[1]
ENTRY = (PROJECT / 'src/renderer/index.html').as_uri()


def fixture():
    question_folders = [
        ('note-q', '代码练习/算法'),
        ('read-q', '代码阅读/语法'),
        ('deep-q', '机器学习/深度学习'),
        ('stat-q', '机器学习/统计学习'),
        ('inbox-q', '待整理'),
    ]
    questions = []
    for identifier, folder in question_folders:
        item = question(identifier, '目录排序时保留的原题干。')
        item.update(folder=folder, note='原有笔记')
        questions.append(item)
    return {
        'questions': questions,
        'papers': [],
        'attempts': [],
        'folders': [
            '代码练习', '代码练习/算法', '代码练习/实现', '代码阅读', '代码阅读/语法',
            '机器学习/深度学习', '机器学习/统计学习', '量化研究/市场微观结构', '绿皮书',
        ],
        'settings': {'dailyQuestion': {'folder': '代码阅读/语法'}},
        'active': None,
        'formDrafts': {
            'new-question': {
                'fields': {'#newFolder': {'value': '代码阅读/语法'}},
                'editors': {'questionEditor': {'value': '移动前保留的录题草稿', 'mode': 'source'}},
            },
        },
    }


def paths(page, parent=''):
    return page.locator('[data-folder-node]').evaluate_all('''(rows, parent) => rows.map(row => row.dataset.folderNode)
        .filter(path => path.split('/').slice(0, -1).join('/') === parent)''', parent)


def drag(page, source, target, position='inside'):
    source_row = page.locator(f'[data-folder-node="{source}"]')
    target_row = page.locator(f'[data-folder-node="{target}"]')
    target_row.scroll_into_view_if_needed()
    bounds = target_row.bounding_box()
    height = bounds['height'] / 2
    if position == 'before':
        height = 2
    elif position == 'after':
        height = bounds['height'] - 2
    source_row.drag_to(target_row, target_position={'x': bounds['width'] / 2, 'y': height})


def verify_reorder(page):
    page.locator('[data-page="library"]').click()
    page.locator('[data-q="note-q"]').click()
    page.locator('[data-tab="笔记"]').click()
    page.locator('#noteEditor [data-mode="source"]').click()
    page.locator('#noteEditor .source').fill('拖动排序时保留的笔记和撤销记录')
    page.evaluate('''() => {
        window.originalNoteNode = document.querySelector('#noteEditor .source');
        window.originalNoteNode.setSelectionRange(4, 4);
    }''')
    before = state(page)
    drag(page, '绿皮书', '代码练习', 'before')
    assert paths(page)[0] == '绿皮书'
    assert state(page)['questions'] == before['questions']
    assert page.evaluate('window.originalNoteNode === document.querySelector("#noteEditor .source")')
    assert page.locator('#noteEditor .source').evaluate('element => element.selectionStart') == 4
    drag(page, '机器学习', '代码阅读', 'after')
    assert paths(page).index('机器学习') == paths(page).index('代码阅读') + 1
    assert paths(page, '机器学习') == ['机器学习/深度学习', '机器学习/统计学习']
    drag(page, '机器学习/统计学习', '机器学习/深度学习', 'before')
    assert paths(page, '机器学习') == ['机器学习/统计学习', '机器学习/深度学习']
    drag(page, '待整理', '绿皮书', 'before')
    assert paths(page)[0] == '待整理'
    before = state(page)
    drag(page, '待整理', '机器学习')
    assert state(page)['folderOrder'] == before['folderOrder']
    assert next(item for item in state(page)['questions'] if item['id'] == 'inbox-q')['folder'] == '待整理'


def verify_moves_and_rename(page):
    drag(page, '代码阅读/语法', '代码练习/算法', 'before')
    practice_children = paths(page, '代码练习')
    assert practice_children.index('代码练习/语法') + 1 == practice_children.index('代码练习/算法')
    assert next(item for item in state(page)['questions'] if item['id'] == 'read-q')['folder'] == '代码练习/语法'
    assert state(page)['settings']['dailyQuestion']['folder'] == '代码练习/语法'
    drag(page, '机器学习/统计学习', '量化研究')
    assert next(item for item in state(page)['questions'] if item['id'] == 'stat-q')['folder'] == '量化研究/统计学习'
    before = paths(page)
    page.locator('[data-folder-node="代码练习"]').click(button='right')
    page.get_by_role('menuitem', name='重命名', exact=True).click()
    page.locator('.folder-inline-input').fill('代码练习新版')
    page.locator('.folder-inline-input').press('Enter')
    assert paths(page).index('代码练习新版') == before.index('代码练习')
    assert paths(page, '代码练习新版') == [path.replace('代码练习/', '代码练习新版/', 1) for path in practice_children]
    page.locator('[data-folder-node="代码阅读"]').click(button='right')
    page.get_by_role('menuitem', name='删除目录…', exact=True).click()
    page.locator('#modalOK').click()
    assert '代码阅读' not in paths(page)
    assert not any(path.startswith('代码阅读') for path in state(page)['folderOrder'])


def verify_failure_and_reload(page):
    before = state(page)['folderOrder']
    page.evaluate('window.failWorkspaceWrite = true')
    drag(page, '绿皮书', '待整理', 'before')
    assert state(page)['folderOrder'] == before
    assert paths(page)[0] == '待整理'
    page.evaluate('window.failWorkspaceWrite = false')
    drag(page, '绿皮书', '待整理', 'before')
    assert paths(page)[0] == '绿皮书'
    expected = paths(page)
    page.reload()
    assert paths(page) == expected


def verify_indicator(page):
    page.evaluate('''() => {
        const source = [...document.querySelectorAll('[data-folder-node]')].find(row => row.dataset.folderNode === '绿皮书');
        const target = [...document.querySelectorAll('[data-folder-node]')].find(row => row.dataset.folderNode === '待整理');
        window.folderTransfer = new DataTransfer();
        source.dispatchEvent(new DragEvent('dragstart', {bubbles:true, dataTransfer:window.folderTransfer}));
        const bounds = target.getBoundingClientRect();
        target.dispatchEvent(new DragEvent('dragover', {bubbles:true, cancelable:true, dataTransfer:window.folderTransfer, clientY:bounds.top + 2}));
    }''')
    expect(page.locator('[data-folder-node="待整理"]')).to_have_class('folder-tree-row folder-drop-before')
    page.screenshot(path='/private/tmp/paperdesk-folder-sort-preview.png')
    page.evaluate('document.querySelector(".drag-source").dispatchEvent(new DragEvent("dragend", {bubbles:true}))')
    expect(page.locator('.folder-drop-before')).to_have_count(0)


def main():
    initializer = BRIDGE + ';if (!localStorage.getItem("continuity-persisted")) localStorage.setItem("continuity-persisted", JSON.stringify(' + json.dumps(fixture(), ensure_ascii=False) + '));'
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'), headless=True)
        page = browser.new_page(viewport={'width': 1440, 'height': 1000})
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.add_init_script(initializer)
        page.goto(ENTRY)
        verify_reorder(page)
        verify_moves_and_rename(page)
        verify_failure_and_reload(page)
        verify_indicator(page)
        assert not errors, errors
        browser.close()
    print('PASS folder order, hierarchy drops, notes, rename, save failure and reload')


if __name__ == '__main__':
    main()
