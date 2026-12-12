"""验证目录草稿同步、选择器显示、综合题展示和单文件试卷导入。"""

from pathlib import Path
import json
import os

from playwright.sync_api import expect, sync_playwright

from ui_continuity import BRIDGE
from ui_folders_filters import choose_folder, rename_directory

PROJECT = Path(__file__).resolve().parents[1]
ENTRY = (PROJECT / 'src/renderer/index.html').as_uri()


def workspace_state(page):
    return page.evaluate("window.paperdesk ? window.paperdesk.load() : JSON.parse(localStorage.getItem('paperdesk-v1'))")


def verify_folder_label(page):
    for action, picker, editor in [
        ('newQuestion', 'newFolder', 'questionEditor'),
        ('quickQuestion', 'quickFolder', 'quickEditor'),
    ]:
        page.locator(f'[data-a="{action}"]').click()
        page.locator(f'#{editor} [data-mode="source"]').click()
        page.locator(f'#{editor} .source').fill('恢复后保留目录和正文')
        choose_folder(page, picker, '量化研究/研究方法', '研究方法')
        page.locator('#modalCancel').click()
        page.locator(f'[data-a="{action}"]').click()
        expect(page.locator('#' + picker)).to_have_value('量化研究/研究方法')
        expect(page.locator(f'[data-picker="{picker}"] [data-picker-label]')).to_have_text('量化研究/研究方法')
        expect(page.locator(f'#{editor} .source')).to_have_value('恢复后保留目录和正文')
        page.locator('#modalOK').click()
        expect(page.locator('.modal')).to_have_count(0)
        assert workspace_state(page)['questions'][-1]['folder'] == '量化研究/研究方法'


def verify_directory_draft(page):
    page.locator('[data-a="editQuestion"]').click()
    page.locator('#newTitle').fill('改名目录前保留的编辑草稿')
    page.locator('#modalCancel').click()
    rename_directory(page, '数学', '数学基础')
    page.reload()
    page.locator('[data-page="library"]').click()
    page.locator('#qSearch').fill('STAT-001')
    page.locator('[data-q="STAT-001"]').click()
    page.locator('[data-a="editQuestion"]').click()
    expect(page.locator('#newTitle')).to_have_value('改名目录前保留的编辑草稿')
    expect(page.locator('#newFolder')).to_have_value('数学基础/数理统计')
    expect(page.locator('[data-picker="newFolder"] [data-picker-label]')).to_have_text('数学基础/数理统计')
    page.locator('#modalOK').click()
    expect(page.locator('.modal')).to_have_count(0)
    state = workspace_state(page)
    assert next(question for question in state['questions'] if question['id'] == 'STAT-001')['folder'] == '数学基础/数理统计'
    assert '数学/数理统计' not in state['folders']


def verify_directory_move_and_delete(page):
    page.locator('[data-a="newQuestion"]').click()
    page.locator('#newTitle').fill('移动目录后仍需保留的草稿')
    choose_folder(page, 'newFolder', '数学/数理统计', '数理统计')
    page.locator('#modalCancel').click()
    page.locator('[data-folder-node="数学"]').drag_to(page.locator('[data-folder-node="机器学习"]'))
    page.locator('[data-a="newQuestion"]').click()
    expect(page.locator('#newFolder')).to_have_value('机器学习/数学/数理统计')
    page.locator('#modalCancel').click()
    page.locator('[data-folder-node="机器学习/数学"]').click(button='right')
    page.get_by_role('menuitem', name='删除目录…', exact=True).click()
    page.locator('#modalOK').click()
    expect(page.locator('.modal')).to_have_count(0)
    page.locator('[data-a="newQuestion"]').click()
    expect(page.locator('#newFolder')).to_have_value('待整理')
    expect(page.locator('[data-picker="newFolder"] [data-picker-label]')).to_have_text('待整理')
    expect(page.locator('#newTitle')).to_have_value('移动目录后仍需保留的草稿')


def verify_fallback_draft(page):
    page.evaluate('window.failDraftWrite = true')
    page.locator('[data-a="newQuestion"]').click()
    page.locator('#newTitle').fill('恢复通道中的目录草稿')
    choose_folder(page, 'newFolder', '数学/数理统计', '数理统计')
    page.locator('#modalCancel').click()
    page.evaluate('window.failWorkspaceWrite = true')
    rename_directory(page, '数学', '数学基础')
    expect(page.locator('#toast')).to_contain_text('保存失败')
    page.locator('.folder-inline-input').press('Escape')
    fallback = page.evaluate("JSON.parse(localStorage.getItem('paperdesk-unsaved-drafts-v1'))")
    assert fallback['new-question']['fields']['#newFolder']['value'] == '数学/数理统计'
    page.evaluate('window.failWorkspaceWrite = false')
    rename_directory(page, '数学', '数学基础')
    page.reload()
    page.locator('[data-page="library"]').click()
    page.locator('[data-a="newQuestion"]').click()
    expect(page.locator('#newTitle')).to_have_value('恢复通道中的目录草稿')
    expect(page.locator('#newFolder')).to_have_value('数学基础/数理统计')
    expect(page.locator('[data-picker="newFolder"] [data-picker-label]')).to_have_text('数学基础/数理统计')


def verify_composite_display(page):
    question = {
        'id': 'COMPOSITE-DISPLAY', 'title': '综合题展示', 'stem': '共享题干',
        'score': 10, 'type': '综合题', 'solution': '整题参考答案',
        'subquestions': [
            {'id': 'first', 'stem': '第一问', 'score': 5},
            {'id': 'second', 'stem': '第二问', 'score': 5, 'type': '单选题',
             'options': ['选项内容甲', '选项内容乙'], 'solution': '第二问答案', 'explain': '第二问推导'},
        ],
    }
    with page.expect_file_chooser() as chooser:
        page.locator('[data-a="importQuestions"]').click()
    chooser.value.set_files({
        'name': 'composite.json', 'mimeType': 'application/json',
        'buffer': json.dumps([question], ensure_ascii=False).encode(),
    })
    expect(page.locator('.detailtitle h2')).to_have_text('综合题展示')
    expect(page.locator('#qDetail .detailcontent')).to_contain_text('A. 选项内容甲')
    expect(page.locator('#qDetail .detailcontent')).to_contain_text('B. 选项内容乙')
    page.locator('[data-tab="答案"]').click()
    expect(page.locator('#qDetail .detailcontent')).to_contain_text('整题参考答案')
    expect(page.locator('#qDetail .detailcontent')).to_contain_text('第二问答案')
    expect(page.locator('#qDetail .detailcontent h3')).to_have_text('小问 2 · 5 分')
    page.locator('[data-tab="题解"]').click()
    expect(page.locator('#qDetail .detailcontent')).to_contain_text('第二问推导')
    expect(page.locator('#qDetail .empty')).to_have_count(0)


def choose_paper_file(page, payload, name='paper.json'):
    with page.expect_file_chooser() as chooser:
        page.locator('#modalOK').click()
    text = payload if isinstance(payload, str) else json.dumps(payload, ensure_ascii=False)
    chooser.value.set_files({'name': name, 'mimeType': 'text/plain', 'buffer': text.encode()})


def verify_paper_import(page):
    page.locator('[data-page="papers"]').click()
    page.locator('[data-a="importPaper"]').click()
    parent = {
        'id': 'parent', 'stem': '共享题干', 'score': 10,
        'subquestions': [
            {'id': 'first', 'stem': '第一问', 'score': 5},
            {'id': 'second', 'stem': '第二问', 'score': 5},
        ],
    }
    paper = {'schema_version': 2, 'kind': 'exam', 'paper_id': 'PAPER-JSON',
             'title': '完整校验的JSON试卷', 'minutes': 10, 'questions': [parent]}
    invalid_cases = [
        (dict(parent, score=20), '总分与小问分值之和不一致'),
        (dict(parent, subquestions=[parent['subquestions'][0], parent['subquestions'][0]]), '小问 ID 重复'),
        (dict(parent, subquestions=[dict(parent['subquestions'][0], subquestions=[parent['subquestions'][1]])]), '不支持多层小问'),
    ]
    original_count = len(workspace_state(page)['papers'])
    for invalid, message in invalid_cases:
        choose_paper_file(page, dict(paper, questions=[invalid]))
        expect(page.locator('#toast')).to_contain_text(message)
        expect(page.locator('.modal')).to_be_visible()
        assert len(workspace_state(page)['papers']) == original_count
    choose_paper_file(page, paper)
    expect(page.locator('.modal')).to_have_count(0)
    imported = workspace_state(page)['papers'][0]
    assert imported['sourcePaperId'] == 'PAPER-JSON'
    assert imported['questions'][0]['score'] == 10
    assert [child['id'] for child in imported['questions'][0]['subquestions']] == ['first', 'second']
    page.locator('[data-a="importPaper"]').click()
    choose_paper_file(page, '---\ntitle: 单文件题目\n---\n## 题干\n普通 Markdown 题干', 'question.md')
    expect(page.locator('.modal')).to_have_count(0)
    assert workspace_state(page)['papers'][0]['questions'][0]['stem'] == '普通 Markdown 题干'


def main():
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            executable_path=os.environ.get('CHROMIUM_PATH', '/usr/bin/chromium'), headless=True,
        )
        checks = [verify_folder_label, verify_directory_draft, verify_directory_move_and_delete,
                  verify_fallback_draft, verify_composite_display, verify_paper_import]
        for check in checks:
            page = browser.new_page(viewport={'width': 1440, 'height': 940})
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            if check is verify_fallback_draft:
                page.add_init_script(BRIDGE)
            page.goto(ENTRY)
            page.locator('[data-page="library"]').click()
            page.wait_for_selector('.qrow')
            check(page)
            assert not errors, errors
            page.context.close()
        browser.close()
    print('PASS folder draft continuity, picker display, composite content and paper import validation')


if __name__ == '__main__':
    main()
