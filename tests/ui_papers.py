"""验证卡片布局中的专题、组合筛选、历次评分及题库收录。"""

from copy import deepcopy
from pathlib import Path
import json
import os

from playwright.sync_api import expect, sync_playwright
from ui_continuity import BRIDGE

PROJECT = Path(__file__).resolve().parents[1]
ENTRY = (PROJECT / 'src/renderer/index.html').as_uri()
OUTPUT = PROJECT / 'dist/paper-management-review'


def question(identifier, stem=None, score=10):
    return {'id': identifier, 'title': identifier, 'stem': stem or identifier, 'score': score,
            'folder': '数学', 'tags': [], 'options': [], 'type': '解答题', 'level': 3, 'minutes': 10,
            'solution': '', 'explain': '', 'note': '', 'source': '', 'status': '未练习'}


def paper(identifier, source, questions, sealed=True):
    return {'id': identifier, 'sourcePaperId': source, 'title': identifier + ' 专题试卷',
            'questions': questions, 'ids': [item['id'] for item in questions], 'minutes': 60,
            'sealed': sealed, 'imported': True, 'strict': False, 'created': '2026-12-01'}


def attempt(exam, identifier, start, grade=None):
    questions = deepcopy(exam['questions'])
    for item in questions:
        item['sourceQuestionId'] = item['id']
    record = {'id': identifier, 'title': exam['title'], 'paperId': exam['id'],
              'sourcePaperId': exam['sourcePaperId'], 'questions': questions, 'start': start,
              'date': '2026-12-01', 'stage': 'done', 'elapsed': 100, 'events': [],
              'answers': ['答案'] * len(questions), 'times': [50] * len(questions),
              'modes': ['electronic'] * len(questions), 'attachments': [[] for _ in questions], 'report': ''}
    if grade is not None:
        record['grade'] = {'score': grade, 'total': 10, 'gradedAt': '2026-12-01'}
    return record


def fixture():
    composite = question('joint', '共享题干')
    composite['type'] = '综合题'
    composite['subquestions'] = [question('a', '第一问', 4), question('b', '第二问', 6)]
    library = question('Q-E')
    first_part = question('collected-part', '共享题干\n\n---\n\n第一问', 4)
    first_part['paperOrigins'] = [{'paperKey': 'prob_04_expectation_training', 'questionId': 'joint', 'partId': 'a'}]
    papers = [
        paper('P-A', 'prob_01_counting_training', [question('Q-A')]),
        paper('P-B', 'prob_02_bayes_training', [question('Q-B')]),
        paper('P-C', 'qr_week02', [question('Q-C')]),
        paper('P-D', 'prob_04_expectation_training', [composite], False),
        paper('P-E', '', [library], False),
    ]
    papers[-1]['imported'] = False
    return {'papers': papers, 'questions': [first_part, library], 'folders': ['数学'],
            'attempts': [attempt(papers[1], 'B-old', 10, 6), attempt(papers[1], 'B-new', 20), attempt(papers[2], 'C-zero', 30, 0)],
            'settings': {}, 'active': None, 'formDrafts': {}}


def state(page):
    return page.evaluate('window.paperdesk.load()')


def open_filters(page):
    if not page.locator('.paper-search-filters').evaluate('element => element.open'):
        page.locator('.paper-search-filters summary').click()


def detail(page, identifier):
    page.locator(f'[data-a="paperDetail:{identifier}"]').click()
    expect(page.locator('#paperDetailTopic')).to_be_visible()
    for actions in page.locator('.paper-attempt-row .actions').all():
        expect(actions.locator('button')).to_have_count(1)
        expect(actions.locator('button')).to_have_text('查看与批改')


def verify_topics(page):
    expect(page.locator('.paper-card')).to_have_count(5)
    expect(page.locator('[data-paper-topic="topic-probability"]')).to_contain_text('概率论专题训练')
    expect(page.locator('.collection-root .ib')).to_have_count(0)
    page.locator('#paperTopicsPane').click(button='right', position={'x': 10, 'y': 10})
    page.get_by_role('menuitem', name='新建专题', exact=True).click()
    page.locator('.topic-name-input').fill('个人专项')
    page.locator('.topic-name-input').press('Enter')
    topic_id = next(topic['id'] for topic in state(page)['paperTopics'] if topic['name'] == '个人专项')
    page.locator('[data-topic-select="all"]').click()
    page.locator('[data-paper-row="P-A"]').drag_to(page.locator(f'[data-paper-topic="{topic_id}"]'))
    assert state(page)['papers'][0]['topicId'] == topic_id
    page.locator(f'[data-topic-select="{topic_id}"]').focus()
    page.keyboard.press('F2')
    page.locator('.topic-name-input').fill('整理后的专项')
    page.locator('.topic-name-input').press('Enter')
    page.reload()
    page.locator('[data-page="papers"]').click()
    expect(page.locator(f'[data-paper-topic="{topic_id}"]')).to_contain_text('整理后的专项')
    expect(page.locator('[data-paper-row]')).to_have_count(1)
    page.locator(f'[data-paper-topic="{topic_id}"]').click(button='right')
    page.get_by_role('menuitem', name='新建子专题', exact=True).click()
    page.locator('.topic-name-input').fill('子专题')
    page.locator('.topic-name-input').press('Enter')
    child_id = next(topic['id'] for topic in state(page)['paperTopics'] if topic['name'] == '子专题')
    page.locator(f'[data-paper-topic="{topic_id}"]').drag_to(page.locator(f'[data-paper-topic="{child_id}"]'))
    expect(page.locator('#toast')).to_contain_text('不能移入')
    page.locator(f'[data-paper-topic="{topic_id}"]').click(button='right')
    page.get_by_role('menuitem', name='删除专题…', exact=True).click()
    page.locator('#modalOK').click()
    expect(page.locator('.modal')).to_have_count(0)
    current = state(page)
    assert len(current['papers']) == 5
    assert next(exam for exam in current['papers'] if exam['id'] == 'P-A')['topicId'] is None
    assert not any(topic['id'] in [topic_id, child_id] for topic in current['paperTopics'])


def verify_filters_and_grades(page):
    page.locator('[data-topic-select="topic-probability"]').click()
    expect(page.locator('[data-paper-row]')).to_have_count(3)
    page.locator('[data-paper-quick="submitted"]').click()
    expect(page.locator('[data-paper-row]')).to_have_count(1)
    open_filters(page)
    page.locator('[data-paper-filter="seal"]').select_option('sealed')
    page.locator('[data-paper-filter="collection"]').select_option('none')
    original = state(page)
    page.evaluate('window.failWorkspaceWrite = true')
    page.locator('#paperQuery').fill('P-B')
    expect(page.locator('[data-paper-row="P-B"]')).to_be_visible()
    assert state(page) == original
    page.evaluate('window.failWorkspaceWrite = false')
    detail(page, 'P-B')
    page.locator('[data-paper-action="viewAttempt"][data-id="B-new"]').click()
    page.locator('#questionScore').fill('0')
    page.locator('[data-review-action="save"]').click()
    page.locator('[data-page="papers"]').click()
    expect(page.locator('.modal')).to_have_count(0)
    expect(page.locator('[data-paper-row]')).to_have_count(0)
    page.locator('[data-paper-quick="graded"]').click()
    expect(page.locator('[data-paper-row="P-B"]')).to_contain_text('0 / 10')
    detail(page, 'P-B')
    page.locator('[data-paper-action="viewAttempt"][data-id="B-old"]').click()
    page.locator('#questionScore').fill('9')
    page.locator('[data-review-action="save"]').click()
    page.locator('[data-page="papers"]').click()
    expect(page.locator('[data-paper-row="P-B"]')).to_contain_text('0 / 10')
    detail(page, 'P-B')
    page.locator('[data-paper-action="viewAttempt"][data-id="B-new"]').click()
    page.locator('[data-review-action="clear"]').click()
    page.locator('[data-page="papers"]').click()
    expect(page.locator('[data-paper-row]')).to_have_count(0)
    page.locator('[data-paper-quick="submitted"]').click()
    expect(page.locator('[data-paper-row="P-B"]')).to_contain_text('待批改')
    page.reload()
    page.locator('[data-page="papers"]').click()
    expect(page.locator('#paperQuery')).to_have_value('P-B')
    expect(page.locator('[data-paper-row]')).to_have_count(1)


def verify_collection(page):
    detail(page, 'P-A')
    expect(page.locator('[data-paper-action="collect"]')).to_be_disabled()
    page.locator('#modalCancel').click()
    detail(page, 'P-D')
    expect(page.locator('.paper-collection-summary')).to_contain_text('0/1')
    before = len(state(page)['questions'])
    page.locator('[data-paper-action="collect"]').click()
    expect(page.locator('.paper-collection-summary')).to_contain_text('1/1')
    expect(page.locator('[data-paper-action="collect"]')).to_be_disabled()
    current = state(page)
    assert len(current['questions']) == before + 1
    collected = current['questions'][-1]
    assert [part['id'] for part in collected['subquestions']] == ['b']
    page.locator('#modalCancel').click()
    open_filters(page)
    page.locator('[data-paper-filter="collection"]').select_option('all-collected')
    expect(page.locator('[data-paper-row]')).to_have_count(2)
    page.locator('[data-paper-filter="collection"]').select_option('partial')
    expect(page.locator('[data-paper-row]')).to_have_count(0)


def verify_failed_writes(page):
    page.evaluate('window.failWorkspaceWrite = true')
    page.locator('.paper-topics-root').click(button='right')
    page.get_by_role('menuitem', name='新建专题', exact=True).click()
    page.locator('.topic-name-input').fill('保存重试专题')
    page.locator('.topic-name-input').press('Enter')
    expect(page.locator('#toast')).to_contain_text('保存失败')
    expect(page.locator('.topic-name-input')).to_be_visible()
    assert not any(topic['name'] == '保存重试专题' for topic in state(page)['paperTopics'])
    page.evaluate('window.failWorkspaceWrite = false')
    page.locator('.topic-name-input').press('Enter')
    assert sum(topic['name'] == '保存重试专题' for topic in state(page)['paperTopics']) == 1
    page.locator('[data-topic-select="all"]').click()
    detail(page, 'P-B')
    page.locator('[data-paper-action="viewAttempt"][data-id="B-new"]').click()
    page.locator('#questionScore').fill('11')
    page.locator('[data-review-action="save"]').click()
    expect(page.locator('#toast')).to_contain_text('分数须在')
    page.locator('#questionScore').fill('8')
    page.evaluate('window.failWorkspaceWrite = true')
    page.locator('[data-review-action="save"]').click()
    expect(page.locator('#questionScore')).to_have_value('8')
    assert 'grade' not in next(record for record in state(page)['attempts'] if record['id'] == 'B-new')
    page.evaluate('window.failWorkspaceWrite = false')
    page.locator('[data-review-action="save"]').click()
    page.locator('[data-page="papers"]').click()
    expect(page.locator('[data-paper-row="P-B"]')).to_contain_text('8 / 10')
    detail(page, 'P-D')
    page.evaluate('window.failWorkspaceWrite = true')
    before = len(state(page)['questions'])
    page.locator('[data-paper-action="collect"]').click()
    expect(page.locator('.paper-collection-summary')).to_contain_text('0/1')
    assert len(state(page)['questions']) == before
    page.evaluate('window.failWorkspaceWrite = false')
    page.locator('[data-paper-action="collect"]').click()
    expect(page.locator('.paper-collection-summary')).to_contain_text('1/1')


def verify_paper_reorder_and_editor(page):
    page.locator('[data-paper-row="P-B"]').drag_to(page.locator('[data-paper-row="P-A"]'))
    assert state(page)['papers'][0]['id'] == 'P-B'
    page.locator('[data-topic-select="topic-probability"]').click()
    page.locator('[data-a="newPaper"]').click()
    expect(page.locator('#paperTopic')).to_have_value('topic-probability')
    page.locator('#paperTitle').fill('专题新卷')
    page.locator('[data-add-question="Q-E"]').click()
    page.locator('#modalOK').click()
    expect(page.locator('[data-paper-row]')).to_have_count(4)
    assert state(page)['papers'][0]['topicId'] == 'topic-probability'
    page.set_viewport_size({'width': 900, 'height': 620})
    expect(page.locator('#paperQuery')).to_be_visible()
    expect(page.locator('.paper-card').first).to_be_visible()
    OUTPUT.mkdir(parents=True, exist_ok=True)
    page.screenshot(path=str(OUTPUT / 'cards-narrow.png'))


def verify_middle_pane(page):
    expect(page.locator('.sidebar')).to_contain_text('知识目录')
    expect(page.locator('.sidebar [data-paper-topic]')).to_have_count(0)
    expect(page.locator('#paperTopicsPane')).to_be_visible()
    page.evaluate("window.originalPaperCard = document.querySelector('[data-paper-row]')")
    width = page.locator('#paperRows').bounding_box()['width']
    page.locator('[data-panel-toggle="paperTopics"]').click()
    expect(page.locator('#paperTopicsPane')).to_be_hidden()
    assert page.locator('#paperRows').bounding_box()['width'] > width + 150
    assert page.evaluate("window.originalPaperCard === document.querySelector('[data-paper-row]')")
    expect(page.locator('.sidebar')).to_contain_text('知识目录')
    page.reload()
    page.locator('[data-page="papers"]').click()
    expect(page.locator('#paperTopicsPane')).to_be_hidden()
    page.locator('[data-panel-toggle="paperTopics"]').click()
    expect(page.locator('#paperTopicsPane')).to_be_visible()
    OUTPUT.mkdir(parents=True, exist_ok=True)
    page.screenshot(path=str(OUTPUT / 'cards-middle-pane.png'))


def main():
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH', '/usr/bin/chromium'), headless=True)
        for check in [verify_topics, verify_filters_and_grades, verify_collection, verify_failed_writes, verify_paper_reorder_and_editor, verify_middle_pane]:
            page = browser.new_page(viewport={'width': 1470, 'height': 920})
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            seed = json.dumps(fixture(), ensure_ascii=False)
            page.add_init_script(BRIDGE + ';\nif (!localStorage.getItem("continuity-persisted")) localStorage.setItem("continuity-persisted", ' + json.dumps(seed) + ');')
            page.goto(ENTRY)
            page.locator('[data-page="library"]').click()
            page.wait_for_selector('.qrow')
            page.locator('[data-page="papers"]').click()
            check(page)
            assert not errors, errors
            page.context.close()
        browser.close()
    print('PASS paper cards, topic dragging, combined filters, per-attempt grades, partial collection and save retries')


if __name__ == '__main__':
    main()
