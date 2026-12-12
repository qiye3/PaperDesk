"""验证答案图片原位查看、逐题批改、草稿恢复与外部批改导入。"""

from copy import deepcopy
from pathlib import Path
import base64
import json
import os

from playwright.sync_api import expect, sync_playwright
from ui_papers import BRIDGE, ENTRY, fixture as paper_fixture, question, state

PROJECT = Path(__file__).resolve().parents[1]
OUTPUT = PROJECT / 'dist/grading-review'


def answer_image(browser):
    page = browser.new_page(viewport={'width': 1200, 'height': 1500})
    page.set_content('''<body style="margin:90px;background:#fffef9;color:#263d75;font:italic 34px/2.8 Georgia">
        <h3>Probability — Question 1(a)</h3><p>P(X = k) = C(n,k) pᵏ (1−p)ⁿ⁻ᵏ</p>
        <p>E[X] = np</p><p>Var(X) = np(1−p)</p><p>Check the independence condition.</p></body>''')
    image = page.screenshot(path=str(OUTPUT / 'answer.png'))
    page.close()
    return 'data:image/png;base64,' + base64.b64encode(image).decode()


def fixture(image):
    workspace = paper_fixture()
    questions = [question('joint--a', '第一问：求期望 $E[X]$。', 4), question('joint--b', '第二问：求方差。', 6)]
    for index, item in enumerate(questions):
        item.update(sourceQuestionId='joint', partId=['a', 'b'][index], number='1.' + str(index + 1))
    record = deepcopy(workspace['attempts'][1])
    record.update(id='REVIEW', paperId='P-B', title='概率论 · 逐题复盘', questions=questions,
                  answers=['$E[X] = np$', ''], modes=['mixed', 'paper'], times=[100, 200],
                  attachments=[[{'name': 'answer-1.png', 'data': image, 'rotation': 0},
                                {'name': 'answer-2.png', 'data': image, 'rotation': 90}], []],
                  grade={'score': 8, 'total': 10}, elapsed=300, report='原有整卷批改')
    workspace['attempts'] = [record]
    workspace['papers'][1]['questions'] = questions
    return workspace


def open_review(page):
    page.locator('[data-page="history"]').click()
    page.locator('[data-a="viewHistory:REVIEW"]').click()
    expect(page.locator('#questionScore')).to_be_visible()


def edit_feedback(page, value):
    if not page.locator('#questionFeedback').is_visible():
        page.locator('[data-review-action="feedbackMode"]').click()
    page.locator('#questionFeedback').fill(value)


def verify_images(page):
    expect(page.locator('.review-image')).to_have_count(2)
    original = state(page)['attempts'][0]['attachments']
    page.locator('.review-image-open').first.click()
    expect(page.locator('.answer-viewer-canvas img')).to_have_js_property('naturalWidth', 1200)
    expect(page.locator('#answerImageCount')).to_have_text('1 / 2')
    for step in range(8):
        page.locator('[data-image-action="in"]').click()
    assert page.locator('.answer-viewer-viewport').evaluate('element => element.scrollHeight > element.clientHeight')
    viewport = page.locator('.answer-viewer-viewport')
    viewport.hover()
    page.mouse.wheel(0, 500)
    expect(viewport).to_have_js_property('scrollTop', 500)
    page.locator('[data-image-action="rotate"]').click()
    page.keyboard.press('ArrowRight')
    expect(page.locator('#answerImageCount')).to_have_text('2 / 2')
    expect(page.locator('.answer-viewer-canvas img')).to_have_attribute('alt', 'answer-2.png')
    page.locator('[data-image-action="fit"]').click()
    page.keyboard.press('Escape')
    expect(page.locator('.modal')).to_have_count(0)
    assert state(page)['attempts'][0]['attachments'] == original


def verify_grading(page):
    expect(page.locator('#reviewTotal')).to_contain_text('原总分 8 / 10')
    page.locator('[data-review-outcome="incorrect"]').click()
    expect(page.locator('#questionScore')).to_have_value('0')
    edit_feedback(page, '独立性条件缺失，**本问不得分**。')
    page.locator('[data-review-action="next"]').click()
    expect(page.locator('#reviewProgress')).to_have_text('1/2 题已批')
    expect(page.locator('[data-review-question="0"]')).to_have_class('review-question-chip  incorrect')
    expect(page.locator('[data-review-count="incorrect"]')).to_have_attribute('aria-label', '错 1 题')
    current = state(page)['attempts'][0]
    assert current['questionGrades']['joint--a']['score'] == 0
    assert current['legacyGrade']['score'] == 8
    assert 'grade' not in current
    page.locator('[data-review-outcome="correct"]').click()
    expect(page.locator('#questionScore')).to_have_value('6')
    edit_feedback(page, '$Var(X)=np(1-p)$，结论正确。')
    page.locator('[data-review-action="save"]').click()
    expect(page.locator('#reviewTotal')).to_have_text('总分 6 / 10')
    expect(page.locator('[data-review-count="correct"]')).to_have_attribute('aria-label', '对 1 题')
    expect(page.locator('[data-review-question="1"]')).to_have_attribute('title', '对 · 6/6 分')
    expect(page.locator('[data-review-outcome="partial"]')).to_have_text('')
    expect(page.locator('[data-review-outcome="partial"] svg path')).to_have_attribute('fill', 'currentColor')
    expect(page.locator('.review-feedback-preview')).to_contain_text('结论正确')
    page.locator('[data-review-question="0"]').click()
    page.locator('[data-review-action="clear"]').click()
    expect(page.locator('#reviewProgress')).to_have_text('1/2 题已批')


def verify_failed_save_and_draft(page):
    page.locator('[data-review-outcome="partial"]').click()
    expect(page.locator('#questionScore')).to_have_value('2')
    page.locator('#questionScore').fill('3')
    expect(page.locator('[data-review-outcome="partial"]')).to_have_attribute('aria-pressed', 'true')
    edit_feedback(page, '保存失败后仍然保留的逐题批改')
    page.evaluate('window.failWorkspaceWrite = true')
    page.locator('[data-review-action="next"]').click()
    expect(page.locator('#questionScore')).to_have_value('3')
    expect(page.locator('.review-save-status')).to_contain_text('保存失败')
    assert 'joint--a' not in state(page)['attempts'][0]['questionGrades']
    page.reload()
    open_review(page)
    expect(page.locator('#questionScore')).to_have_value('3')
    expect(page.locator('#questionFeedback')).to_have_value('保存失败后仍然保留的逐题批改')
    expect(page.locator('[data-review-outcome="partial"]')).to_have_attribute('aria-pressed', 'true')
    page.locator('[data-review-action="next"]').click()
    page.locator('#questionScore').fill('7')
    page.locator('[data-review-action="save"]').click()
    expect(page.locator('#toast')).to_contain_text('分数须在')
    page.locator('#questionScore').fill('5')
    page.keyboard.press('Meta+Enter')
    expect(page.locator('#reviewTotal')).to_have_text('总分 8 / 10')
    expect(page.locator('[data-review-count="partial"]')).to_have_attribute('aria-label', '半对 2 题')
    assert not any(key.startswith('grading:') for key in state(page)['formDrafts'])


def import_review(page, data):
    with page.expect_file_chooser() as chooser:
        page.locator('[data-a="importReport:REVIEW"]').click()
    chooser.value.set_files({'name': 'grading.json', 'mimeType': 'application/json',
                            'buffer': json.dumps(data, ensure_ascii=False).encode()})


def verify_import_and_export(page):
    review = {'kind': 'grading', 'schema_version': 1, 'attempt_id': 'REVIEW', 'report': '导入的整卷批改', 'grades': [
        {'question_id': 'joint', 'part_id': 'a', 'score': 2, 'comment': '第一问扣两分'},
        {'question_id': 'joint', 'part_id': 'b', 'score': 4, 'comment': '第二问扣两分'},
    ]}
    invalid = deepcopy(review)
    invalid['grades'][1]['score'] = 99
    before = state(page)['attempts']
    import_review(page, invalid)
    expect(page.locator('#toast')).to_contain_text('分数须在')
    assert state(page)['attempts'] == before
    edit_feedback(page, '将被新导入批改取代的未保存意见')
    import_review(page, review)
    expect(page.locator('#reviewTotal')).to_have_text('总分 6 / 10')
    expect(page.locator('.review-feedback-preview')).to_contain_text('第二问扣两分')
    assert not any(key.startswith('grading:') for key in state(page)['formDrafts'])
    page.locator('[data-review-action="report"]').click()
    expect(page.locator('.modalbody')).to_contain_text('导入的整卷批改')
    page.keyboard.press('Escape')
    page.locator('[data-a="exportAttempt:REVIEW"]').click()
    with page.expect_download() as downloaded:
        page.locator('[data-a="exportMD:REVIEW"]').click()
    content = Path(downloaded.value.path()).read_text()
    assert '本题得分：2 / 4' in content
    assert '本题得分：4 / 6' in content
    assert '导入的整卷批改' in content
    page.keyboard.press('Escape')


def main():
    OUTPUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH', '/usr/bin/chromium'), headless=True)
        page = browser.new_page(viewport={'width': 1470, 'height': 920})
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        seed = json.dumps(fixture(answer_image(browser)), ensure_ascii=False)
        page.add_init_script(BRIDGE + ';\nif (!localStorage.getItem("continuity-persisted")) localStorage.setItem("continuity-persisted", ' + json.dumps(seed) + ');')
        page.goto(ENTRY)
        page.locator('[data-page="library"]').click()
        page.wait_for_selector('.qrow')
        open_review(page)
        verify_images(page)
        verify_grading(page)
        verify_failed_save_and_draft(page)
        verify_import_and_export(page)
        page.locator('[data-review-question="0"]').click()
        page.screenshot(path=str(OUTPUT / 'review.png'))
        page.set_viewport_size({'width': 900, 'height': 650})
        expect(page.locator('#questionScore')).to_be_visible()
        page.screenshot(path=str(OUTPUT / 'review-narrow.png'))
        assert not errors, errors
        browser.close()
    print('PASS inline answer images, viewer scrolling, per-question grading, recovery and review import/export')


if __name__ == '__main__':
    main()
