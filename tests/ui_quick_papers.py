"""验证跨目录、分页勾选组卷，以及每次开考随机与本次作答恢复。"""

from copy import deepcopy
from pathlib import Path
import json
import os

from playwright.sync_api import expect, sync_playwright
from ui_continuity import BRIDGE
from ui_papers import question

PROJECT = Path(__file__).resolve().parents[1]
ENTRY = (PROJECT / 'src/renderer/index.html').as_uri()
OUTPUT = PROJECT / 'dist/quick-paper-review'


def workspace():
    questions = [question(f'Q{index:03}', f'题干 {index}') for index in range(105)]
    for index, item in enumerate(questions):
        item['title'] = f'题目 {index:03}'
        item['folder'] = '乙' if index == 1 else '甲'
    questions[2].update(type='综合题', subquestions=[question('a', '第一小问', 4), question('b', '第二小问', 6)])
    return {'questions': questions, 'papers': [], 'attempts': [], 'folders': ['甲', '乙'],
            'paperTopics': [], 'settings': {'strict': False}, 'formDrafts': {}, 'active': None}


def state(page, native=False):
    return page.evaluate('window.paperdesk.load()' if native else "JSON.parse(localStorage.getItem('paperdesk-v1'))")


def select(page, identifier, checked=True):
    page.locator(f'[data-batch-id="{identifier}"]').set_checked(checked)


def verify_quick_selection(page):
    page.locator('[data-a="toggleBatch"]').click()
    expect(page.locator('[data-a="batchPaper"]')).to_be_disabled()
    page.locator('[data-folder="甲"]').click()
    select(page, 'Q000')
    page.locator('[data-folder="乙"]').click()
    select(page, 'Q001')
    page.locator('[data-folder="all"]').click()
    page.locator('[data-a="listPage:1"]').click()
    select(page, 'Q104')
    page.locator('#qSearch').fill('题目 002')
    select(page, 'Q002')
    expected_ids = ['Q000', 'Q001', 'Q104', 'Q002']
    expect(page.locator('#listFoot')).to_contain_text('已选 4 道')
    page.locator('[data-a="batchPaper"]').click()
    expect(page.locator('#paperTitle')).to_have_value('')
    expect(page.locator('#paperOrder')).to_have_value('fixed')
    expect(page.locator('#chosenQuestions .chosen-title strong')).to_have_text([
        '1. 题目 000', '2. 题目 001', '3. 题目 104', '4. 题目 002',
    ])
    page.locator('#paperTitle').fill('保留快速组卷草稿')
    page.locator('#paperOrder').select_option('random')
    page.locator('#modalCancel').click()
    expect(page.locator('#listFoot')).to_contain_text('已选 4 道')
    page.locator('[data-a="batchPaper"]').click()
    expect(page.locator('#paperTitle')).to_have_value('保留快速组卷草稿')
    expect(page.locator('#paperOrder')).to_have_value('random')
    page.locator('#modalCancel').click()

    select(page, 'Q002', False)
    select(page, 'Q002')
    page.locator('#qSearch').fill('题目 001')
    select(page, 'Q001', False)
    select(page, 'Q001')
    expected_ids = ['Q000', 'Q104', 'Q002', 'Q001']
    page.locator('[data-a="batchPaper"]').click()
    expect(page.locator('#paperTitle')).to_have_value('')
    expect(page.locator('#chosenQuestions .chosen-title strong')).to_have_text([
        '1. 题目 000', '2. 题目 104', '3. 题目 002', '4. 题目 001',
    ])
    page.locator('#paperTitle').fill('勾选顺序组卷')
    page.locator('#paperOrder').select_option('random')
    page.locator('#paperMinutes').fill('45')
    page.locator('[data-score="0"]').fill('7')
    page.evaluate('window.failWorkspaceWrite = true')
    page.locator('#modalOK').click()
    expect(page.locator('.modal')).to_be_visible()
    expect(page.locator('#paperTitle')).to_have_value('勾选顺序组卷')
    assert state(page, True)['papers'] == []
    page.screenshot(path=str(OUTPUT / 'quick-builder.png'))
    page.evaluate('window.failWorkspaceWrite = false')
    page.locator('#modalOK').click()
    expect(page.locator('.modal')).to_have_count(0)
    saved = state(page, True)
    assert saved['papers'][0]['ids'] == expected_ids
    assert saved['papers'][0]['minutes'] == 45
    assert saved['papers'][0]['questionOrder'] == 'random'
    assert saved['questions'][0]['score'] == 10
    assert saved['papers'][0]['questions'][0]['score'] == 7
    assert 'quick-paper' not in saved['formDrafts']
    assert saved['formDrafts']['new-paper']['fields']['#paperTitle']['value'] == '另一份未完成组卷'
    page.locator('[data-page="library"]').click()
    page.locator('[data-a="toggleBatch"]').click()
    expect(page.locator('#listFoot')).to_contain_text('已选 0 道')
    expect(page.locator('[data-a="batchPaper"]')).to_be_disabled()


def random_workspace():
    initial = workspace()
    questions = deepcopy(initial['questions'][:4])
    for index, item in enumerate(questions):
        item['section'] = '一' if index < 2 else '二'
    initial['papers'] = [{
        'id': 'RANDOM', 'title': '每次随机', 'questions': questions, 'ids': [item['id'] for item in questions],
        'minutes': 4, 'strict': False, 'sealed': False, 'questionOrder': 'random',
        'sectionTiming': [{'name': '一', 'minutes': 2}, {'name': '二', 'minutes': 2}],
    }]
    return initial


def start_random(page):
    page.locator('[data-page="papers"]').click()
    page.locator('[data-a="startPaper:RANDOM"]').click()
    page.locator('#fullToggle').uncheck()
    page.locator('#modalOK').click()


def verify_random_restart(page):
    page.evaluate('Math.random = () => 0')
    start_random(page)
    first = state(page)['active']
    assert [item['id'] for item in first['questions']] == ['Q001', 'Q000', 'Q003', 'Q002--a', 'Q002--b']
    assert [item['section'] for item in first['questions']] == ['一', '一', '二', '二', '二']
    page.locator('#answerEditor [data-mode="source"]').click()
    page.locator('#answerEditor .source').fill('随机题目上的答案')
    page.locator('[data-a="pauseExam"]').click()
    page.reload()
    expect(page.locator('#pauseScreen')).to_be_visible()
    assert state(page)['active']['questions'] == first['questions']
    page.locator('[data-a="resumeExam"]').click()
    assert state(page)['active']['answers'][0] == '随机题目上的答案'
    page.locator('[data-a="endSection"]').click()
    page.locator('#modalOK').click()
    page.locator('[data-a="submitExam"]').click()
    page.locator('#modalOK').click()
    page.wait_for_function("JSON.parse(localStorage.getItem('paperdesk-v1')).active === null")
    page.evaluate('Math.random = () => 0.999999')
    start_random(page)
    second = state(page)
    assert [item['id'] for item in second['active']['questions']] == ['Q000', 'Q001', 'Q002--a', 'Q002--b', 'Q003']
    assert second['attempts'][0]['questions'] == first['questions']
    assert [item['id'] for item in second['papers'][0]['questions']] == ['Q000', 'Q001', 'Q002', 'Q003']


def main():
    OUTPUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH', '/usr/bin/chromium'), headless=True)
        for native in [True, False]:
            page = browser.new_page(viewport={'width': 1470, 'height': 920})
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            if native:
                initial = workspace()
                initial['formDrafts']['new-paper'] = {'fields': {'#paperTitle': {'value': '另一份未完成组卷'}}, 'editors': {}, 'state': {'chosen': [initial['questions'][103]], 'sectionMinutes': []}}
                key = 'continuity-persisted'
                page.add_init_script(BRIDGE)
            else:
                initial = random_workspace()
                key = 'paperdesk-v1'
            seed = json.dumps(initial, ensure_ascii=False)
            page.add_init_script('if (!localStorage.getItem(' + json.dumps(key) + ')) localStorage.setItem(' + json.dumps(key) + ', ' + json.dumps(seed) + ');')
            page.goto(ENTRY)
            page.locator('[data-page="library"]').click()
            if native:
                verify_quick_selection(page)
            else:
                verify_random_restart(page)
            assert not errors, errors
            page.context.close()
        browser.close()
    print('PASS ordered quick selection, cross-folder/page selection, draft isolation, failed-save retry and per-attempt shuffle')


if __name__ == '__main__':
    main()
