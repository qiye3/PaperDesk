"""验证首页批改与订正待办的分类、进度和直达未完成题目。"""

from copy import deepcopy
from pathlib import Path
import json
import os

from playwright.sync_api import expect, sync_playwright
from ui_papers import BRIDGE, ENTRY, attempt, paper, question

PROJECT = Path(__file__).resolve().parents[1]
OUTPUT = PROJECT / 'dist/home-pending-review'


def correction(record, index, completed):
    snapshot = record['questions'][index]
    return {
        'id': 'correction:' + json.dumps([record['id'], snapshot['id']], separators=(',', ':')),
        'attemptId': record['id'],
        'questionId': snapshot['id'],
        'sourceQuestionId': snapshot['sourceQuestionId'],
        'libraryQuestionId': '',
        'partId': '',
        'paperKey': record['sourcePaperId'],
        'title': record['title'],
        'date': record['date'],
        'number': str(index + 1),
        'content': '已有订正内容',
        'completed': completed,
        'updatedAt': '2026-12-03T10:00:00Z',
    }


def fixture():
    questions = [question('q1'), question('q2'), question('q3')]
    exam = paper('P-pending', 'pending-source', questions)
    mixed = attempt(exam, 'mixed', 1000)
    mixed['questionGrades'] = {
        'q1': {'score': 10, 'comment': '正确'},
        'q2': {'score': 0, 'comment': '需要订正'},
        'q3': {'score': None, 'comment': '待评分'},
    }
    older = attempt(exam, 'older', 500)
    older['questionGrades'] = {
        'q1': {'score': 5, 'comment': '半对'},
        'q2': {'score': 0, 'comment': '需要订正'},
        'q3': {'score': 10, 'comment': '正确'},
    }
    finished = deepcopy(older)
    finished.update(id='finished', start=400)
    perfect = attempt(exam, 'perfect', 300)
    perfect['questionGrades'] = {item['id']: {'score': 10, 'comment': ''} for item in questions}
    legacy = attempt(exam, 'legacy', 200, 0)
    legacy['grade']['total'] = 30
    practice_pending = attempt(exam, 'practice-pending', 2000)
    practice_pending['practice'] = True
    practice_wrong = deepcopy(older)
    practice_wrong.update(id='practice-wrong', practice=True, start=2000)
    empty = attempt(paper('empty', 'empty-source', []), 'empty', 2000)
    extras = []
    for index in range(4):
        extra_paper = paper('extra-' + str(index), 'extra-source-' + str(index), [question('extra-q-' + str(index))])
        extras.append(attempt(extra_paper, 'extra-' + str(index), index + 1))
    return {
        'questions': [],
        'papers': [exam],
        'folders': ['数学'],
        'attempts': [*extras, finished, mixed, older, perfect, legacy, practice_pending, practice_wrong, empty],
        'corrections': [
            correction(older, 0, True),
            correction(older, 1, False),
            correction(mixed, 1, False),
            correction(finished, 0, True),
            correction(finished, 1, True),
        ],
        'settings': {},
        'active': None,
        'formDrafts': {},
    }


def queue(page, mode):
    return page.locator(f'[data-pending-review="{mode}"]')


def home(page):
    page.locator('[data-page="home"]').click()


def verify_queues(page):
    expect(page.locator('.pagehead h1')).to_have_text('首页')
    grading = queue(page, 'grading')
    corrections = queue(page, 'correction')
    expect(grading.locator('.home-review-count')).to_have_text('5')
    expect(corrections.locator('.home-review-count')).to_have_text('2')
    expect(grading.locator('.home-review-row')).to_have_count(5)
    expect(corrections.locator('.home-review-row')).to_have_count(2)
    expect(grading.locator('.home-review-row').first).to_have_attribute('data-a', 'resumeReview:grading:2:mixed')
    expect(grading.locator('.home-review-row').first).to_contain_text('已批改 2/3 题')
    expect(corrections.locator('.home-review-row').first).to_have_attribute('data-a', 'resumeReview:correction:1:mixed')
    expect(corrections.locator('.home-review-row').last).to_have_attribute('data-a', 'resumeReview:correction:1:older')
    expect(corrections.locator('.home-review-row').last).to_contain_text('已订正 1/2 题')
    expect(grading.locator('.home-review-more .home-review-row')).to_be_hidden()
    toggle = grading.locator('.home-review-more summary')
    expect(toggle).to_have_accessible_name('查看全部 5 份')
    toggle.click()
    expect(toggle).to_have_accessible_name('收起')
    last = grading.locator('.home-review-row').last
    expect(last).to_be_visible()
    assert toggle.bounding_box()['y'] >= last.bounding_box()['y'] + last.bounding_box()['height']
    toggle.click()
    expect(last).to_be_hidden()
    toggle.click()
    grading.locator('.home-review-more .home-review-row').click()
    expect(page.locator('.review-question-chip.active')).to_have_attribute('data-review-question', '0')
    expect(page.locator('#questionScore')).to_have_value('')
    home(page)


def verify_layout(page):
    OUTPUT.mkdir(parents=True, exist_ok=True)
    page.screenshot(path=str(OUTPUT / 'home-light.png'))
    page.locator('[data-theme-toggle]').click()
    panel = queue(page, 'grading')
    assert panel.evaluate('element => getComputedStyle(element).backgroundColor') == 'rgb(11, 11, 12)'
    page.screenshot(path=str(OUTPUT / 'home-dark.png'))
    page.set_viewport_size({'width': 720, 'height': 920})
    grading = panel.bounding_box()
    corrections = queue(page, 'correction').bounding_box()
    assert corrections['y'] >= grading['y'] + grading['height']
    assert panel.evaluate('element => element.scrollWidth <= element.clientWidth')
    page.set_viewport_size({'width': 1470, 'height': 920})
    page.locator('[data-theme-toggle]').click()


def verify_grading_resume(page):
    page.locator('[data-a="resumeReview:grading:2:mixed"]').click()
    expect(page.locator('.review-grade-pane')).to_be_visible()
    expect(page.locator('.review-question-chip.active')).to_have_attribute('data-review-question', '2')
    page.locator('[data-review-question="0"]').click()
    home(page)
    page.locator('[data-a="resumeReview:grading:2:mixed"]').click()
    expect(page.locator('.review-question-chip.active')).to_have_attribute('data-review-question', '2')
    page.locator('#questionScore').fill('10')
    page.locator('[data-review-action="save"]').click()
    home(page)
    expect(queue(page, 'grading').locator('.home-review-count')).to_have_text('4')
    expect(queue(page, 'grading').locator('[data-a$=":mixed"]')).to_have_count(0)
    expect(queue(page, 'grading').locator('.home-review-more')).to_have_count(0)
    expect(queue(page, 'correction').locator('[data-a$=":mixed"]')).to_have_count(1)


def verify_correction_resume(page):
    page.locator('[data-a="resumeReview:correction:1:older"]').click()
    expect(page.locator('.review-correction-pane')).to_be_visible()
    expect(page.locator('.review-question-chip.active')).to_have_attribute('data-review-question', '1')
    expect(page.locator('.correction-editor .editable')).to_contain_text('已有订正内容')
    page.locator('[data-review-question="0"]').click()
    home(page)
    page.locator('[data-a="resumeReview:correction:1:older"]').click()
    expect(page.locator('.review-question-chip.active')).to_have_attribute('data-review-question', '1')
    page.locator('[data-correction-action="complete"]').click()
    home(page)
    expect(queue(page, 'correction').locator('.home-review-count')).to_have_text('1')
    expect(queue(page, 'correction').locator('[data-a$=":older"]')).to_have_count(0)
    page.locator('[data-a="resumeReview:correction:1:mixed"]').click()
    page.locator('[data-correction-action="complete"]').click()
    home(page)
    expect(queue(page, 'correction').locator('.home-review-empty')).to_have_text('暂无待订正试卷')
    expect(queue(page, 'correction').locator('.home-review-count')).to_have_text('0')


def verify_finished_queue(page):
    for _ in range(4):
        queue(page, 'grading').locator('.home-review-row').first.click()
        page.locator('#questionScore').fill('10')
        page.locator('[data-review-action="save"]').click()
        home(page)
    expect(queue(page, 'grading').locator('.home-review-empty')).to_have_text('暂无待批改试卷')
    page.reload()
    expect(queue(page, 'grading').locator('.home-review-count')).to_have_text('0')
    expect(queue(page, 'correction').locator('.home-review-count')).to_have_text('0')


def main():
    seed = json.dumps(fixture(), ensure_ascii=False)
    initializer = f""";
        if (!localStorage.getItem('continuity-persisted')) {{
            localStorage.setItem('continuity-persisted', JSON.stringify({seed}));
        }}
    """
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH', '/usr/bin/chromium'), headless=True)
        page = browser.new_page(viewport={'width': 1470, 'height': 920})
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.add_init_script(BRIDGE + initializer)
        page.goto(ENTRY)
        verify_queues(page)
        verify_layout(page)
        verify_grading_resume(page)
        verify_correction_resume(page)
        verify_finished_queue(page)
        assert not errors, errors
        browser.close()
    print('PASS home review queues and navigation')


if __name__ == '__main__':
    main()
