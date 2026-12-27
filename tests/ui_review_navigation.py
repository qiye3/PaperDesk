"""长卷切题应保留用户手动滚到的题号位置。"""

import json
import os

from playwright.sync_api import expect, sync_playwright
from ui_papers import ENTRY, attempt, paper, question


def long_paper():
    questions = [question(f'Q{number}') for number in range(1, 38)]
    exam = paper('P1', 'navigation', questions)
    record = attempt(exam, 'A1', 1)
    record['questionGrades'] = {
        item['id']: {'score': 6, 'comment': '部分正确'} for item in questions
    }
    return {
        'papers': [exam], 'attempts': [record], 'questions': [], 'folders': ['数学'],
        'settings': {}, 'active': None, 'formDrafts': {},
    }


def verify_selection(page, mode):
    page.locator(f'[data-review-mode="{mode}"]').click()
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
        seed = json.dumps(long_paper(), ensure_ascii=False)
        page.add_init_script('localStorage.setItem("paperdesk-v1", ' + json.dumps(seed) + ');')
        page.goto(ENTRY)
        page.locator('[data-page="history"]').click()
        page.locator('[data-a="correctAttempt:A1"]').click()
        page.locator('[data-correction-filter]').select_option('all')
        verify_selection(page, 'correction')
        verify_selection(page, 'grading')
        page.locator('.review-question-nav').evaluate('nav => { nav.scrollLeft = nav.scrollWidth }')
        page.locator('[data-review-action="next"]').click()
        expect(page.locator('[data-review-question="11"].active')).to_be_in_viewport(ratio=1)
        browser.close()


if __name__ == '__main__':
    main()
