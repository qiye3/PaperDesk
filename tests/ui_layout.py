"""验证侧栏布局、状态记忆和纯黑主题；使用独立浏览器存储。"""

from pathlib import Path
import os

from playwright.sync_api import sync_playwright, expect

PROJECT = Path(__file__).resolve().parents[1]
SCREENSHOTS = PROJECT / 'dist/layout-preview'


def background(page, selector):
    return page.locator(selector).first.evaluate('element => getComputedStyle(element).backgroundColor')


def verify_panel_layout(page):
    sidebar = page.locator('#navigationSidebar')
    detail = page.locator('#qDetail')
    listpane = page.locator('.listpane')
    left_toggle = page.locator('[data-panel-toggle="sidebar"]')
    right_toggle = page.locator('[data-panel-toggle="detail"]')
    initial_list_width = listpane.bounding_box()['width']
    initial_detail_width = detail.bounding_box()['width']

    page.locator('[data-tab="笔记"]').click()
    page.locator('#noteEditor [data-mode="source"]').click()
    page.locator('#noteEditor .source').fill('收起侧栏后保留的笔记 $x^2$')
    page.evaluate("window.originalNoteEditor = document.querySelector('#noteEditor .source')")
    left_toggle.click()
    expect(sidebar).to_be_hidden()
    assert detail.bounding_box()['width'] > initial_detail_width
    right_toggle.click()
    expect(detail).to_be_hidden()
    expect(page.locator('#listResize')).to_be_hidden()
    assert listpane.bounding_box()['width'] > initial_list_width
    expect(right_toggle).to_have_attribute('aria-expanded', 'false')

    # 再展开时应复用同一编辑器节点，避免丢失光标和撤销历史。
    right_toggle.click()
    expect(page.locator('#noteEditor .source')).to_have_value('收起侧栏后保留的笔记 $x^2$')
    assert page.evaluate("window.originalNoteEditor === document.querySelector('#noteEditor .source')")
    assert abs(listpane.bounding_box()['width'] - initial_list_width) < 1
    left_toggle.focus()
    page.keyboard.press('Enter')
    expect(sidebar).to_be_visible()
    expect(left_toggle).to_have_attribute('aria-expanded', 'true')


def verify_reading_layout(page):
    metadata = page.locator('#questionMetadata')
    header_button = page.locator('[data-question-header]')
    expect(metadata).to_be_hidden()
    compact_height = page.locator('.detailtop').bounding_box()['height']
    assert compact_height < 100
    header_button.click()
    expect(metadata).to_be_visible()
    assert page.locator('.detailtop').bounding_box()['height'] > compact_height + 40
    header_button.click()

    detail_width = page.locator('#qDetail').bounding_box()['width']
    page.locator('[data-panel-toggle="list"]').click()
    expect(page.locator('.listpane')).to_be_hidden()
    assert page.locator('#qDetail').bounding_box()['width'] > detail_width
    page.locator('[data-panel-toggle="detail"]').click()
    expect(page.locator('.listpane')).to_be_visible()
    expect(page.locator('#qDetail')).to_be_hidden()
    page.locator('[data-panel-toggle="list"]').click()
    expect(page.locator('#qDetail')).to_be_visible()

    # 专注阅读及折叠信息栏均不重建笔记编辑器。
    page.locator('[data-reading-toggle]').click()
    expect(page.locator('#navigationSidebar')).to_be_hidden()
    expect(page.locator('.listpane')).to_be_hidden()
    expect(page.locator('.pagehead')).to_be_hidden()
    expect(page.locator('.detailfooter')).to_be_hidden()
    expect(page.locator('#qDetail')).to_be_visible()
    expect(page.locator('#noteEditor .source')).to_have_value('收起侧栏后保留的笔记 $x^2$')
    assert page.evaluate("window.originalNoteEditor === document.querySelector('#noteEditor .source')")
    page.keyboard.press('Escape')
    expect(page.locator('#navigationSidebar')).to_be_visible()
    expect(page.locator('.listpane')).to_be_hidden()
    expect(page.locator('.pagehead')).to_be_visible()

    page.reload()
    page.locator('[data-a="goLibrary"]').click()
    expect(page.locator('.listpane')).to_be_hidden()
    expect(metadata).to_be_hidden()
    page.locator('[data-panel-toggle="list"]').click()
    expect(page.locator('.listpane')).to_be_visible()
    page.keyboard.press('Control+Shift+f')
    expect(page.locator('.pagehead')).to_be_hidden()
    page.keyboard.press('Escape')
    expect(page.locator('.pagehead')).to_be_visible()


def verify_black_theme(page):
    page.locator('[data-page="settings"]').click()
    page.locator('#darkToggle').check()
    assert background(page, 'body') == 'rgb(0, 0, 0)'
    assert background(page, '.panel') == 'rgb(11, 11, 12)'
    page.locator('[data-page="library"]').click()
    assert background(page, '#navigationSidebar') == 'rgb(5, 5, 6)'
    assert background(page, '#qDetail') == 'rgb(11, 11, 12)'
    page.screenshot(path=str(SCREENSHOTS / 'black-expanded.png'))

    page.locator('[data-panel-toggle="sidebar"]').click()
    page.locator('[data-panel-toggle="detail"]').click()
    page.reload()
    page.locator('[data-a="goLibrary"]').click()
    expect(page.locator('#navigationSidebar')).to_be_hidden()
    expect(page.locator('#qDetail')).to_be_hidden()
    assert background(page, 'body') == 'rgb(0, 0, 0)'
    page.screenshot(path=str(SCREENSHOTS / 'black-collapsed.png'))

    page.locator('[data-panel-toggle="sidebar"]').click()
    page.locator('[data-page="settings"]').click()
    expect(page.locator('[data-panel-toggle="detail"]')).to_have_count(0)
    page.locator('#darkToggle').uncheck()
    assert background(page, '.panel') == 'rgb(255, 255, 255)'
    page.locator('#darkToggle').check()
    page.locator('[data-page="library"]').click()
    expect(page.locator('#qDetail')).to_be_hidden()
    page.locator('[data-panel-toggle="detail"]').click()


def verify_dark_editor(page):
    page.locator('[data-a="practiceOne"]').click()
    assert background(page, '.examnav') == 'rgb(5, 5, 6)'
    assert background(page, '.examanswer') == 'rgb(5, 5, 6)'
    page.locator('#answerEditor [data-mode="source"]').click()
    assert background(page, '#answerEditor .source') == 'rgb(11, 11, 12)'
    page.locator('#answerEditor .source').fill('黑色模式作答 $x^2$')
    page.locator('#answerEditor [data-mode="rich"]').click()
    page.locator('#answerEditor [data-math]').click()
    formula = page.locator('[aria-label="编辑 LaTeX 公式"]')
    expect(formula).to_be_visible()
    assert background(page, '.inline-math-edit textarea') == 'rgb(11, 11, 12)'
    page.screenshot(path=str(SCREENSHOTS / 'black-editor.png'))


def main():
    SCREENSHOTS.mkdir(parents=True, exist_ok=True)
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
        verify_panel_layout(page)
        verify_reading_layout(page)
        verify_black_theme(page)
        verify_dark_editor(page)
        assert not errors, errors
        browser.close()
    print('PASS collapsible panels, editor preservation, layout persistence and black theme')


if __name__ == '__main__':
    main()
