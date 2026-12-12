"""验证收录题目能定位原考试作答、图片和最新逐题批改。"""

from copy import deepcopy
from pathlib import Path
import json
import os

from playwright.sync_api import expect, sync_playwright
from ui_papers import BRIDGE, ENTRY, attempt, paper, question, state

PROJECT = Path(__file__).resolve().parents[1]
OUTPUT = PROJECT / 'dist/paper-management-review'
IMAGE = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/8mQAAAAASUVORK5CYII='


def fixture():
    exam = paper('HISTORY-PAPER', 'history-source', [question('first'), question('target')])
    record = attempt(exam, 'HISTORY', 1)
    record['answers'] = ['第一题答案', '目标题原始电子答案']
    record['attachments'][1] = [{'name': 'target.png', 'data': IMAGE, 'rotation': 0}]
    record['questionGrades'] = {
        'first': {'score': 10, 'comment': '第一题正确'},
        'target': {'score': 7, 'comment': '目标题扣分说明'},
    }
    collected = question('already-collected', 'target')
    collected['paperOrigins'] = [{'paperKey': 'history-source', 'questionId': 'target', 'partId': ''}]
    return {
        'papers': [exam], 'questions': [collected], 'attempts': [record],
        'folders': ['数学'], 'settings': {}, 'active': None, 'formDrafts': {},
    }


def open_question_history(page, identifier):
    page.locator('[data-page="library"]').click()
    page.locator(f'[data-q="{identifier}"]').click()
    page.locator('[data-tab="历史"]').click()


def verify_history(page):
    open_question_history(page, 'already-collected')
    expect(page.locator('.detailcontent')).to_contain_text('7 / 10')
    page.locator('[data-a="viewQuestionHistory:HISTORY:1"]').click()
    expect(page.locator('.review-question-heading')).to_contain_text('target')
    expect(page.locator('.review-electronic-answer')).to_have_text('目标题原始电子答案')
    expect(page.locator('.review-image img')).to_have_attribute('alt', 'target.png')
    expect(page.locator('.review-feedback-preview')).to_have_text('目标题扣分说明')
    expect(page.locator('#questionScore')).to_have_value('7')
    page.locator('#questionScore').fill('8')
    page.locator('[data-review-action="save"]').click()
    page.locator('[data-review-question="0"]').click()
    open_question_history(page, 'already-collected')
    expect(page.locator('.detailcontent')).to_contain_text('8 / 10')
    page.locator('[data-a="viewQuestionHistory:HISTORY:1"]').click()
    expect(page.locator('.review-question-heading')).to_contain_text('target')
    expect(page.locator('#questionScore')).to_have_value('8')

    before = deepcopy(state(page)['attempts'])
    page.locator('[data-page="papers"]').click()
    page.locator('[data-a="paperDetail:HISTORY-PAPER"]').click()
    page.locator('[data-paper-action="collect"]').click()
    expect(page.locator('.paper-collection-summary')).to_contain_text('2/2')
    page.locator('#modalCancel').click()
    current = state(page)
    assert current['attempts'] == before
    collected = next(item for item in current['questions'] if item['id'] != 'already-collected')
    assert 'answers' not in collected
    assert 'attachments' not in collected
    page.reload()
    open_question_history(page, collected['id'])
    expect(page.locator('.detailcontent')).to_contain_text('10 / 10')
    page.locator('[data-a="viewQuestionHistory:HISTORY:0"]').click()
    expect(page.locator('.review-electronic-answer')).to_have_text('第一题答案')
    expect(page.locator('#questionScore')).to_have_value('10')
    page.screenshot(path=str(OUTPUT / 'collected-history-answer.png'))


def main():
    OUTPUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH', '/usr/bin/chromium'), headless=True)
        page = browser.new_page(viewport={'width': 1470, 'height': 920})
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        seed = json.dumps(fixture(), ensure_ascii=False)
        page.add_init_script(BRIDGE + ';\nif (!localStorage.getItem("continuity-persisted")) localStorage.setItem("continuity-persisted", ' + json.dumps(seed) + ');')
        page.goto(ENTRY)
        verify_history(page)
        assert not errors, errors
        browser.close()
    print('PASS collected history, exact question navigation, original image, grading updates and reload')


if __name__ == '__main__':
    main()
