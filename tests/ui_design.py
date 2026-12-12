"""验证单一顶部搜索、紧凑布局及不打断编辑和考试的主题切换。"""

from pathlib import Path
import os
import re

from playwright.sync_api import sync_playwright, expect

PROJECT = Path(__file__).resolve().parents[1]
SCREENSHOTS = PROJECT / 'dist/design-review'


def open_filters(page):
    if page.locator('.library-search-filters').get_attribute('open') is None:
        page.locator('.library-search-filters summary').click()


def workspace_state(page):
    return page.evaluate("() => window.paperdesk ? window.paperdesk.load() : JSON.parse(localStorage.getItem('paperdesk-v1'))")


def verify_single_search(page):
    expect(page.locator('.titlebar #qSearch')).to_have_count(1)
    expect(page.locator('.listpane #qSearch, .listpane .filters')).to_have_count(0)
    expect(page.locator('.sidebar-bottom, .brandmeta, .directory-help')).to_have_count(0)
    assert '本地模式' not in page.locator('.titlebar').inner_text()
    assert '作答说明' not in page.locator('.detailcontent').inner_text()
    assert page.locator('.listtop').bounding_box()['height'] < 55
    assert page.locator('.library-toolbar').bounding_box()['height'] < 55
    page.locator('[data-reading-toggle]').click()
    page.locator('#qSearch').fill('随机游走')
    expect(page.locator('.listpane')).to_be_visible()
    expect(page.locator('.qrow')).to_have_count(1)
    expect(page.locator('.qrow.selected')).to_have_attribute('data-q', 'PROB-002')
    open_filters(page)
    page.locator('#levelFilter').select_option('4')
    expect(page.locator('#activeFilterCount')).to_have_text('1')
    page.locator('[data-a="saveFilter"]').click()
    page.locator('#filterName').fill('概率复习')
    page.locator('#modalOK').click()
    open_filters(page)
    expect(page.locator('.search-filter-popover [data-a="useFilter:0"]')).to_have_text('概率复习')
    page.locator('[data-reset-filters]').click()
    expect(page.locator('#qSearch')).to_have_value('')
    expect(page.locator('.qrow')).to_have_count(9)
    expect(page.locator('#activeFilterCount')).to_be_hidden()


def verify_editing_and_theme(page):
    page.locator('[data-q="STAT-001"]').click()
    page.locator('[data-tab="笔记"]').click()
    page.locator('#noteEditor [data-mode="source"]').click()
    page.locator('#noteEditor .source').fill('主题与搜索切换时保留的笔记')
    page.evaluate("window.editorBeforeDesignActions = document.querySelector('#noteEditor .source')")
    page.locator('#qSearch').fill('STAT-001')
    assert page.evaluate("window.editorBeforeDesignActions === document.querySelector('#noteEditor .source')")
    page.locator('[data-theme-toggle]').click()
    expect(page.locator('body')).to_have_class(re.compile(r'\bdark\b'))
    assert page.evaluate("window.editorBeforeDesignActions === document.querySelector('#noteEditor .source')")
    expect(page.locator('#noteEditor .source')).to_have_value('主题与搜索切换时保留的笔记')
    page.locator('[data-theme-toggle]').click()
    expect(page.locator('body')).not_to_have_class(re.compile(r'\bdark\b'))
    page.locator('[data-theme-toggle]').click()
    page.reload()
    page.locator('[data-page="library"]').click()
    expect(page.locator('body')).to_have_class(re.compile(r'\bdark\b'))
    expect(page.locator('#noteEditor .source')).to_have_value('主题与搜索切换时保留的笔记')
    page.locator('[data-a="clearSearch"]').click()
    page.locator('[data-tab="题目"]').click()
    page.screenshot(path=str(SCREENSHOTS / 'dark-library.png'))


def verify_narrow_layout(page):
    page.set_viewport_size({'width': 900, 'height': 620})
    assert page.locator('#qSearch').bounding_box()['width'] > 140
    toggle_box = page.locator('[data-theme-toggle]').bounding_box()
    assert toggle_box['x'] + toggle_box['width'] <= 900
    open_filters(page)
    popover = page.locator('.search-filter-popover').bounding_box()
    assert popover['x'] >= 0 and popover['x'] + popover['width'] <= 900
    page.screenshot(path=str(SCREENSHOTS / 'narrow-filters.png'))
    page.keyboard.press('Escape')
    expect(page.locator('.search-filter-popover')).to_be_hidden()
    page.set_viewport_size({'width': 1440, 'height': 940})


def verify_exam_theme(page):
    page.locator('[data-a="practiceOne"]').click()
    page.locator('#answerEditor [data-mode="source"]').click()
    page.locator('#answerEditor .source').fill('主题切换保留的实际答案')
    expect(page.locator('#savedText')).to_have_text('已保存')
    before = workspace_state(page)['active']
    page.locator('[data-theme-toggle]').click()
    expect(page.locator('body')).not_to_have_class(re.compile(r'\bdark\b'))
    after = workspace_state(page)['active']
    assert after['id'] == before['id']
    assert after['answers'] == before['answers']
    page.reload()
    expect(page.locator('#examTimer')).to_be_visible()
    expect(page.locator('body')).not_to_have_class(re.compile(r'\bdark\b'))
    page.locator('#answerEditor [data-mode="source"]').click()
    expect(page.locator('#answerEditor .source')).to_have_value('主题切换保留的实际答案')
    page.locator('[data-a="submitExam"]').click()
    page.locator('#modalOK').click()
    page.wait_for_function("() => window.paperdesk ? window.paperdesk.load().active === null : JSON.parse(localStorage.getItem('paperdesk-v1')).active === null")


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
        verify_single_search(page)
        verify_editing_and_theme(page)
        verify_narrow_layout(page)
        verify_exam_theme(page)
        assert not errors, errors
        browser.close()
    print('PASS unified search, uncluttered layout, editing preservation and exam-safe theme switching')


if __name__ == '__main__':
    main()
