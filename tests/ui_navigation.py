"""验证筛选内切题、跨页切题、笔记保留及两栏宽度调整。"""

from pathlib import Path
import json
import os

from playwright.sync_api import sync_playwright, expect

PROJECT = Path(__file__).resolve().parents[1]
ENTRY = (PROJECT / 'src/renderer/index.html').as_uri()


def selected_question(page):
    return page.locator('.qrow.selected').get_attribute('data-q')


def verify_question_navigation(page):
    previous = page.get_by_role('button', name='上一题', exact=True)
    following = page.get_by_role('button', name='下一题', exact=True)
    expect(previous).to_be_disabled()
    expect(page.locator('.question-navigation .smallmuted')).to_have_text('1 / 9')
    following.click()
    assert selected_question(page) == 'PROB-002'
    page.locator('[data-notes-toggle]').click()
    page.locator('#noteEditor [data-mode="source"]').click()
    page.locator('#noteEditor .source').fill('切题前保存的个人笔记')
    following.click()
    assert selected_question(page) == 'STAT-003'
    previous.click()
    page.locator('#noteEditor [data-mode="source"]').click()
    expect(page.locator('#noteEditor .source')).to_have_value('切题前保存的个人笔记')
    page.keyboard.press('Alt+ArrowRight')
    assert selected_question(page) == 'PROB-002'

    page.locator('[data-folder="fav"]').click()
    expect(page.locator('.question-navigation .smallmuted')).to_have_text('2 / 3')
    following.click()
    assert selected_question(page) == 'QR-006'
    expect(following).to_be_disabled()
    page.locator('.detailtitle h2').click()
    page.keyboard.press('Alt+ArrowLeft')
    assert selected_question(page) == 'PROB-002'
    page.locator('[data-reading-toggle]').click()
    following.click()
    assert selected_question(page) == 'QR-006'
    expect(page.locator('.pagehead')).to_be_hidden()
    page.keyboard.press('Escape')
    page.locator('[data-a="newQuestion"]').click()
    page.keyboard.press('Alt+ArrowLeft')
    assert selected_question(page) == 'QR-006'
    page.locator('#modalCancel').click()


def drag_separator(page, delta):
    handle = page.locator('#notesResize')
    bounds = handle.bounding_box()
    start_x = bounds['x'] + bounds['width'] / 2
    start_y = bounds['y'] + bounds['height'] / 2
    page.mouse.move(start_x, start_y)
    page.mouse.down()
    page.mouse.move(start_x + delta, start_y, steps=10)
    page.mouse.up()


def verify_notes_resize(page):
    handle = page.locator('#notesResize')
    expect(handle).to_be_visible()
    page.locator('#noteEditor [data-mode="source"]').click()
    page.locator('#noteEditor .source').fill('调整宽度时保留的笔记')
    page.evaluate("window.noteBeforeResize = document.querySelector('#noteEditor .source')")
    initial_width = page.locator('.question-reading-pane').bounding_box()['width']
    drag_separator(page, 160)
    ratio = float(handle.get_attribute('aria-valuenow'))
    assert ratio > 50
    assert page.locator('.question-reading-pane').bounding_box()['width'] > initial_width + 100
    assert page.evaluate("window.noteBeforeResize === document.querySelector('#noteEditor .source')")
    expect(page.locator('#noteEditor .source')).to_have_value('调整宽度时保留的笔记')
    page.reload()
    page.locator('[data-page="library"]').click()
    expect(handle).to_have_attribute('aria-valuenow', str(ratio).removesuffix('.0'))
    expect(page.locator('#noteEditor .source')).to_have_value('调整宽度时保留的笔记')
    handle.focus()
    page.keyboard.press('Home')
    expect(handle).to_have_attribute('aria-valuenow', '25')
    page.keyboard.press('End')
    expect(handle).to_have_attribute('aria-valuenow', '75')
    page.keyboard.press('ArrowLeft')
    expect(handle).to_have_attribute('aria-valuenow', '73')
    handle.dblclick()
    expect(handle).to_have_attribute('aria-valuenow', '50')
    page.set_viewport_size({'width': 900, 'height': 620})
    page.locator('[data-panel-toggle="list"]').click()
    expect(handle).to_be_hidden()
    expect(page.locator('.side-notes-pane')).to_be_visible()


def verify_cross_page_navigation(browser, state):
    template = state['questions'][0]
    state['questions'] = [dict(template, id=f'PAGE-{index:03}', title=f'分页题目 {index}') for index in range(105)]
    state['papers'] = []
    state['settings'] = {}
    page = browser.new_page(viewport={'width': 1440, 'height': 940})
    page.add_init_script("localStorage.setItem('paperdesk-v1', JSON.stringify(" + json.dumps(state) + '))')
    page.goto(ENTRY)
    page.locator('[data-page="library"]').click()
    page.locator('[data-a="listPage:1"]').click()
    assert selected_question(page) == 'PAGE-100'
    page.get_by_role('button', name='上一题', exact=True).click()
    assert selected_question(page) == 'PAGE-099'
    expect(page.locator('#listPagination')).to_contain_text('1 / 2')
    page.locator('.detailtitle h2').click()
    page.keyboard.press('Alt+ArrowRight')
    assert selected_question(page) == 'PAGE-100'
    expect(page.locator('#listPagination')).to_contain_text('2 / 2')
    page.close()


def main():
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            executable_path=os.environ.get('CHROMIUM_PATH', '/usr/bin/chromium'),
            headless=True,
        )
        page = browser.new_page(viewport={'width': 1440, 'height': 940})
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto(ENTRY)
        page.locator('[data-page="library"]').click()
        expect(page.locator('.qrow').first).to_be_visible()
        original_state = page.evaluate("JSON.parse(localStorage.getItem('paperdesk-v1'))")
        verify_question_navigation(page)
        verify_notes_resize(page)
        verify_cross_page_navigation(browser, original_state)
        assert not errors, errors
        browser.close()
    print('PASS filtered and cross-page navigation, editing-safe shortcuts, saved resizable notes')


if __name__ == '__main__':
    main()
