"""验证原始答案的换行、订正筛选与长卷切题。"""

import json
import os

from playwright.sync_api import expect, sync_playwright
from ui_papers import ENTRY, attempt, paper, question


def long_paper():
    questions = [question(f'Q{number}') for number in range(1, 38)]
    exam = paper('P1', 'navigation', questions)
    record = attempt(exam, 'A1', 1)
    record['aiGrading'] = {'id': 'test-grading', 'status': 'done', 'model': 'test', 'effort': 'medium'}
    record['questionGrades'] = {
        item['id']: {'score': 6, 'comment': '部分正确'} for item in questions
    }
    record['questionGrades']['Q2'] = {'score': 10, 'comment': '正确'}
    record['answers'][0] = '第一行\n第二行'
    return {
        'papers': [exam], 'attempts': [record], 'questions': [], 'folders': ['数学'],
        'settings': {}, 'active': None, 'formDrafts': {},
    }


def verify_first_paragraph(page):
    page.goto(ENTRY)
    page.locator('[data-page="library"]').click()
    page.locator('[data-a="practiceOne"]').first.click()
    page.locator('#answerEditor .editable').click()
    page.keyboard.insert_text('第一行')
    page.keyboard.press('Enter')
    page.keyboard.insert_text('第二行')
    page.keyboard.press('Enter')
    page.keyboard.insert_text('第三行')
    page.locator('#answerEditor [data-mode="source"]').click()
    expect(page.locator('#answerEditor .source')).to_have_value('第一行\n\n第二行\n\n第三行')
    page.locator('[data-a="submitExam"]').click()
    page.locator('#modalOK').click()
    page.wait_for_function("JSON.parse(localStorage.getItem('paperdesk-v1')).active === null")
    answer = page.evaluate("JSON.parse(localStorage.getItem('paperdesk-v1')).attempts.at(-1).answers[0]")
    assert answer == '第一行\n\n第二行\n\n第三行'


def verify_filter(page):
    dropdown = page.locator('[data-correction-filter]')
    expect(dropdown).to_have_value('all')
    expect(page.locator('[data-review-question]')).to_have_count(37)
    assert page.locator('.review-electronic-answer').inner_text() == '第一行\n第二行'
    dropdown.select_option('mistakes')
    expect(page.locator('[data-review-question]')).to_have_count(36)
    page.locator('[data-review-question="2"]').click()
    expect(dropdown).to_have_value('mistakes')
    page.locator('[data-review-mode="grading"]').click()
    page.locator('[data-review-mode="correction"]').click()
    expect(dropdown).to_have_value('all')
    expect(page.locator('[data-review-question="2"]')).to_have_attribute('aria-pressed', 'true')


def verify_selection(page, mode):
    page.locator(f'[data-review-mode="{mode}"]').click()
    expect(page.locator('.attempt-review .ai-job')).to_have_count(0)
    expect(page.locator('#reviewProgress')).to_have_text('37/37 题已批')
    navigation = page.locator('.review-question-nav')
    navigation.evaluate('nav => { nav.scrollLeft = 480 }')
    for index in (13, 10):
        chip = navigation.locator(f'[data-review-question="{index}"]')
        expect(chip).to_be_in_viewport(ratio=1)
        chip.click()
        expect(chip).to_have_attribute('aria-pressed', 'true')
        expect(navigation).to_have_js_property('scrollLeft', 480, timeout=1000)


def main():
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            executable_path=os.environ.get('CHROMIUM_PATH', '/usr/bin/chromium'), headless=True,
        )
        page = browser.new_page(viewport={'width': 1470, 'height': 920})
        page.set_default_timeout(5000)
        verify_first_paragraph(page)
        seed = json.dumps(long_paper(), ensure_ascii=False)
        page.add_init_script('localStorage.setItem("paperdesk-v1", ' + json.dumps(seed) + ');')
        page.goto(ENTRY)
        page.locator('[data-page="history"]').click()
        page.locator('[data-a="correctAttempt:A1"]').click()
        verify_filter(page)
        verify_selection(page, 'correction')
        verify_selection(page, 'grading')
        page.locator('.review-question-nav').evaluate('nav => { nav.scrollLeft = nav.scrollWidth }')
        page.locator('[data-review-action="next"]').click()
        expect(page.locator('[data-review-question="11"].active')).to_be_in_viewport(ratio=1)
        browser.close()


if __name__ == '__main__':
    main()
