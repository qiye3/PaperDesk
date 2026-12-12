"""验证阅读位置恢复、并排笔记与阅读外观设置。"""

from pathlib import Path
import os

from playwright.sync_api import sync_playwright, expect

from ui_scrolling import seed_long_question, wheel_over, expect_scrolled, FINAL_NOTE

PROJECT = Path(__file__).resolve().parents[1]


def scroll_position(page, selector):
    return page.locator(selector).evaluate('element => element.scrollTop')


def verify_reading_recovery(page):
    page.locator('[data-q="PROB-002"]').click()
    seed_long_question(page)
    wheel_over(page, '.detailcontent', 650)
    expect_scrolled(page, '.detailcontent')
    page.reload()
    page.locator('[data-page="library"]').click()
    expect(page.locator('.qrow.selected')).to_have_attribute('data-q', 'PROB-002')
    expect_scrolled(page, '.detailcontent')
    expect(page.locator('[data-tab="题目"]')).to_have_class('tab active')

    page.locator('[data-tab="笔记"]').click()
    page.locator('#noteEditor [data-mode="source"]').click()
    wheel_over(page, '#noteEditor .source', 500)
    expect_scrolled(page, '#noteEditor .source')
    page.reload()
    page.locator('[data-page="library"]').click()
    expect(page.locator('[data-tab="笔记"]')).to_have_class('tab active')
    expect(page.locator('#noteEditor .source')).to_be_visible()
    expect_scrolled(page, '#noteEditor .source')
    assert FINAL_NOTE in page.locator('#noteEditor .source').input_value()


def verify_reading_preferences(page):
    page.locator('.reading-appearance summary').click()
    font_slider = page.locator('#readingFontSize')
    font_slider.focus()
    for _ in range(4):
        page.keyboard.press('ArrowRight')
    expect(page.locator('#readingFontValue')).to_have_text('18px')
    page.locator('#readingLineHeight').focus()
    page.keyboard.press('ArrowRight')
    page.keyboard.press('ArrowRight')
    expect(page.locator('#readingLineValue')).to_have_text('2.1')
    page.locator('.reading-appearance summary').click()
    assert page.locator('#noteEditor .source').evaluate('element => getComputedStyle(element).fontSize') == '18px'


def verify_side_notes(page):
    expect(page.locator('.panel-toggles [data-panel-toggle]')).to_have_count(3)
    panels = page.locator('.panel-toggles [data-panel-toggle]').evaluate_all(
        'buttons => buttons.map(button => button.dataset.panelToggle)'
    )
    assert panels == ['sidebar', 'list', 'detail']
    page.evaluate("window.savedNoteEditor = document.querySelector('#noteEditor .source')")
    page.locator('[data-notes-toggle]').click()
    expect(page.locator('.question-reading-pane')).to_be_visible()
    expect(page.locator('.side-notes-pane')).to_be_visible()
    expect(page.locator('.listpane')).to_be_hidden()
    assert page.evaluate("window.savedNoteEditor === document.querySelector('#noteEditor .source')")
    question_box = page.locator('.question-reading-pane').bounding_box()
    notes_box = page.locator('.side-notes-pane').bounding_box()
    assert question_box['x'] < notes_box['x']
    assert abs(question_box['y'] - notes_box['y']) < 1

    note_source = page.locator('#noteEditor .source')
    note_source.fill(note_source.input_value() + '\n\n并排编辑保存验证')
    wheel_over(page, '.question-reading-pane', 500)
    expect_scrolled(page, '.question-reading-pane')
    wheel_over(page, '#noteEditor .source', -20000)
    page.wait_for_function("() => document.querySelector('#noteEditor .source').scrollTop === 0")
    wheel_over(page, '#noteEditor .source', 500)
    expect_scrolled(page, '#noteEditor .source')
    question_scroll = scroll_position(page, '.question-reading-pane')
    page.reload()
    page.locator('[data-page="library"]').click()
    expect(page.locator('.side-notes-pane')).to_be_visible()
    expect_scrolled(page, '.question-reading-pane')
    expect_scrolled(page, '#noteEditor .source')
    assert abs(scroll_position(page, '.question-reading-pane') - question_scroll) < 5
    assert '并排编辑保存验证' in page.locator('#noteEditor .source').input_value()
    assert page.locator('.question-reading-pane .doc').evaluate('element => getComputedStyle(element).fontSize') == '18px'
    assert page.locator('#noteEditor .source').evaluate('element => getComputedStyle(element).lineHeight') == '37.8px'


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
        verify_reading_recovery(page)
        verify_reading_preferences(page)
        verify_side_notes(page)
        page.locator('[data-reading-toggle]').click()
        page.screenshot(path=str(PROJECT / 'dist/reading-notes-preview.png'))
        assert not errors, errors
        browser.close()
    print('PASS restored reading position, source notes, grouped controls and saved typography')


if __name__ == '__main__':
    main()
