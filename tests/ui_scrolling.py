"""使用真实滚轮事件验证长题干和长笔记在右侧面板内可完整浏览。"""

from pathlib import Path
import os

from playwright.sync_api import sync_playwright, expect

PROJECT = Path(__file__).resolve().parents[1]
FINAL_PARAGRAPH = '题干最后一段：应能完整滚动到这里。'
FINAL_NOTE = '笔记最后一段：应能完整滚动到这里。'


def wheel_over(page, selector, distance):
    page.locator(selector).hover()
    page.mouse.wheel(0, distance)


def expect_scrolled(page, selector):
    page.wait_for_function(
        'selector => document.querySelector(selector).scrollTop > 0',
        arg=selector,
        timeout=3000,
    )


def seed_long_question(page):
    paragraphs = [f'第 {index + 1} 段推导：对随机变量进行分析。' for index in range(80)]
    question = '\n\n'.join(paragraphs) + '\n\n' + FINAL_PARAGRAPH
    note = '\n\n'.join(paragraphs) + '\n\n' + FINAL_NOTE
    page.locator('[data-a="editQuestion"]').first.click()
    page.locator('#questionEditor [data-mode="source"]').click()
    page.locator('#questionEditor .source').fill(question)
    page.locator('#modalOK').click()
    page.locator('[data-tab="笔记"]').click()
    page.locator('#noteEditor [data-mode="source"]').click()
    page.locator('#noteEditor .source').fill(note)
    page.locator('[data-tab="题目"]').click()


def verify_question_scroll(page):
    header_top = page.locator('.detailtop').bounding_box()['y']
    footer_top = page.locator('.detailfooter').bounding_box()['y']
    wheel_over(page, '.detailcontent', 500)
    expect_scrolled(page, '.detailcontent')
    assert abs(page.locator('.detailtop').bounding_box()['y'] - header_top) < 1
    assert abs(page.locator('.detailfooter').bounding_box()['y'] - footer_top) < 1
    wheel_over(page, '.detailcontent', 20000)
    expect(page.get_by_text(FINAL_PARAGRAPH, exact=True)).to_be_in_viewport()
    wheel_over(page, '.detailcontent', -20000)
    page.wait_for_function("() => document.querySelector('.detailcontent').scrollTop === 0")


def verify_note_scroll(page):
    page.locator('[data-tab="笔记"]').click()
    page.locator('#noteEditor [data-mode="rich"]').click()
    wheel_over(page, '#noteEditor .editable', 500)
    expect_scrolled(page, '#noteEditor .editable')
    wheel_over(page, '#noteEditor .editable', 20000)
    expect(page.get_by_text(FINAL_NOTE, exact=True)).to_be_in_viewport()
    page.locator('#noteEditor [data-mode="source"]').click()
    wheel_over(page, '#noteEditor .source', -20000)
    wheel_over(page, '#noteEditor .source', 500)
    expect_scrolled(page, '#noteEditor .source')
    expect(page.locator('#noteEditor .editfooter')).to_be_in_viewport()
    expect(page.locator('.detailfooter')).to_be_in_viewport()


def main():
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            executable_path=os.environ.get('CHROMIUM_PATH', '/usr/bin/chromium'),
            headless=True,
        )
        page = browser.new_page(viewport={'width': 1100, 'height': 700})
        page.goto((PROJECT / 'src/renderer/index.html').as_uri())
        page.locator('[data-page="library"]').click()
        expect(page.locator('.qrow').first).to_be_visible()
        seed_long_question(page)
        verify_question_scroll(page)
        verify_note_scroll(page)
        page.set_viewport_size({'width': 900, 'height': 620})
        page.locator('[data-tab="题目"]').click()
        verify_question_scroll(page)
        verify_note_scroll(page)
        browser.close()
    print('PASS wheel scrolling to the end of long questions and rich/source notes')


if __name__ == '__main__':
    main()
