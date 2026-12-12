"""验证笔记和草稿失败恢复、原子保存、试卷草稿及综合题校验。"""

from pathlib import Path
import json
import os

from playwright.sync_api import sync_playwright, expect

PROJECT = Path(__file__).resolve().parents[1]
ENTRY = (PROJECT / 'src/renderer/index.html').as_uri()
BRIDGE = """(() => {
    window.failWorkspaceWrite = false;
    window.failDraftWrite = false;
    window.failDraftClear = false;
    window.draftClearCalls = 0;
    const read = () => JSON.parse(localStorage.getItem('continuity-persisted') || 'null');
    const write = state => localStorage.setItem('continuity-persisted', JSON.stringify(state));
    window.paperdesk = {
        load: read,
        save: (state, draftKey) => {
            if (window.failWorkspaceWrite) {
                throw Error('模拟工作区写入失败');
            }
            if (new Set(state.questions.map(question => question.id)).size !== state.questions.length) {
                throw Error('questions 存在重复 ID');
            }
            const drafts = {...read()?.formDrafts};
            if (draftKey) {
                for (const key of Array.isArray(draftKey) ? draftKey : [draftKey]) {
                    delete drafts[key];
                }
            }
            write({...structuredClone(state), formDrafts: drafts});
            return {accepted: true};
        },
        loadFormDraft: key => read()?.formDrafts?.[key] || null,
        saveFormDraft: (key, draft) => {
            if (window.failDraftWrite) {
                throw Error('模拟草稿写入失败');
            }
            const state = read();
            write({...state, formDrafts: {...state.formDrafts, [key]: structuredClone(draft)}});
        },
        deleteFormDraft: key => {
            window.draftClearCalls++;
            if (window.failDraftClear) {
                throw Error('模拟草稿清理失败');
            }
            const state = read();
            delete state.formDrafts[key];
            write(state);
        },
        workspace: () => '/isolated-continuity-test',
    };
})()"""


def verify_note_recovery(page):
    page.locator('[data-tab="笔记"]').click()
    page.locator('#noteEditor [data-mode="source"]').click()
    page.evaluate('window.failWorkspaceWrite = true')
    page.locator('#noteEditor .source').fill('正式保存失败但草稿已写入的笔记')
    expect(page.locator('.note-save-status')).to_be_visible()
    assert page.evaluate('window.paperdesk.load().questions[0].note') == ''
    page.evaluate('window.failDraftWrite = true')
    page.locator('#noteEditor .source').fill('两个主存储写入都失败后的最新笔记')
    expect(page.locator('.note-save-status')).to_be_visible()
    page.reload()
    page.locator('[data-page="library"]').click()
    expect(page.locator('#noteEditor .source')).to_have_value('两个主存储写入都失败后的最新笔记')
    expect(page.locator('.note-save-status')).to_be_visible()
    page.locator('[data-note-retry]').click()
    expect(page.locator('.note-save-status')).to_be_hidden()
    assert page.evaluate('window.paperdesk.load().questions[0].note') == '两个主存储写入都失败后的最新笔记'
    assert page.evaluate("window.paperdesk.loadFormDraft('note:STAT-001')") is None
    page.reload()
    page.locator('[data-page="library"]').click()
    expect(page.locator('#noteEditor .source')).to_have_value('两个主存储写入都失败后的最新笔记')


def verify_failed_form_recovery(page):
    page.locator('[data-a="newQuestion"]').click()
    page.locator('#newTitle').fill('已写入的旧草稿')
    page.wait_for_function("() => window.paperdesk.loadFormDraft('new-question')?.fields['#newTitle'].value === '已写入的旧草稿'")
    page.evaluate('window.failDraftWrite = true')
    page.locator('#newTitle').fill('写入失败后需要恢复的新草稿')
    page.locator('#modalCancel').click()
    page.locator('[data-a="newQuestion"]').click()
    expect(page.locator('#newTitle')).to_have_value('写入失败后需要恢复的新草稿')
    expect(page.locator('.form-draft-status')).to_be_visible()
    page.reload()
    page.locator('[data-page="library"]').click()
    page.locator('[data-a="newQuestion"]').click()
    expect(page.locator('#newTitle')).to_have_value('写入失败后需要恢复的新草稿')
    page.locator('.form-draft-status button').click()
    expect(page.locator('.form-draft-status')).to_be_hidden()
    assert page.evaluate("window.paperdesk.loadFormDraft('new-question').fields['#newTitle'].value") == '写入失败后需要恢复的新草稿'


def verify_atomic_form_save(page):
    page.locator('[data-a="newQuestion"]').click()
    page.locator('#newTitle').fill('一次性保存并消费草稿的题目')
    page.locator('#questionEditor [data-mode="source"]').click()
    page.locator('#questionEditor .source').fill('正式内容')
    page.evaluate('window.failDraftClear = true')
    page.locator('#modalOK').click()
    expect(page.locator('.modal')).to_have_count(0)
    assert page.evaluate('window.paperdesk.load().questions.length') == 10
    assert page.evaluate('window.draftClearCalls') == 0
    assert page.evaluate("window.paperdesk.loadFormDraft('new-question')") is None
    page.locator('[data-a="newQuestion"]').click()
    expect(page.locator('#newTitle')).to_have_value('')


def verify_paper_drafts(page):
    page.locator('[data-page="papers"]').click()
    page.locator('[data-a="newPaper"]').click()
    page.locator('#paperTitle').fill('需要恢复完整编排的试卷')
    page.locator('[data-add-question="STAT-001"]').click()
    page.locator('[data-add-question="PROB-002"]').click()
    page.locator('[data-score="0"]').fill('17')
    page.locator('[data-move="1:-1"]').click()
    page.locator('[data-section="0"]').fill('概率')
    page.locator('[data-section="1"]').fill('统计')
    page.locator('#paperMinutes').fill('2')
    page.locator('#sectionToggle').check()
    page.locator('[data-section-time="0"]').fill('1')
    page.locator('[data-section-time="1"]').fill('1')
    page.locator('#paperStrict').select_option('0')
    page.locator('#paperSeal').check()
    page.keyboard.press('Escape')
    page.reload()
    page.locator('[data-page="papers"]').click()
    page.locator('[data-a="newPaper"]').click()
    expect(page.locator('#paperTitle')).to_have_value('需要恢复完整编排的试卷')
    expect(page.locator('#chosenQuestions [data-position]')).to_have_count(2)
    expect(page.locator('#chosenQuestions [data-position="0"] strong')).to_contain_text('随机游走')
    expect(page.locator('[data-score="1"]')).to_have_value('17')
    expect(page.locator('[data-section-time="0"]')).to_have_value('1')
    expect(page.locator('[data-section-time="1"]')).to_have_value('1')
    expect(page.locator('#paperStrict')).to_have_value('0')
    expect(page.locator('#paperSeal')).to_be_checked()
    page.locator('#paperSeal').uncheck()
    page.locator('#modalOK').click()
    expect(page.locator('.modal')).to_have_count(0)
    state = page.evaluate("window.paperdesk ? window.paperdesk.load() : JSON.parse(localStorage.getItem('paperdesk-v1'))")
    paper = state['papers'][0]
    assert paper['ids'] == ['PROB-002', 'STAT-001']
    assert 'new-paper' not in state['formDrafts']
    page.locator(f'[data-a="paperDetail:{paper["id"]}"]').click()
    page.locator(f'[data-a="editPaper:{paper["id"]}"]').click()
    page.locator('#paperTitle').fill('尚未正式保存的试卷修改')
    page.locator('#modalCancel').click()
    page.locator(f'[data-a="paperDetail:{paper["id"]}"]').click()
    page.locator(f'[data-a="editPaper:{paper["id"]}"]').click()
    expect(page.locator('#paperTitle')).to_have_value('尚未正式保存的试卷修改')
    assert page.evaluate("(window.paperdesk ? window.paperdesk.load() : JSON.parse(localStorage.getItem('paperdesk-v1'))).papers[0].title") == '需要恢复完整编排的试卷'


def verify_composite_validation(page):
    template = page.evaluate("JSON.parse(localStorage.getItem('paperdesk-v1')).questions[0]")
    children = [dict(template, id='part-one', score=5), dict(template, id='part-two', score=5)]
    invalid_score = dict(template, id='BAD-SCORE', stem='父子分值不一致', score=20, subquestions=children)
    duplicate = dict(template, id='BAD-IDS', stem='小问编号重复', score=10,
                     subquestions=[children[0], dict(children[1], id='part-one')])
    with page.expect_file_chooser() as chooser:
        page.locator('[data-a="importQuestions"]').click()
    chooser.value.set_files({'name': 'composites.json', 'mimeType': 'application/json',
                            'buffer': json.dumps([invalid_score, duplicate], ensure_ascii=False).encode()})
    expect(page.locator('.import-issues')).to_contain_text('综合题总分与小问分值之和不一致')
    expect(page.locator('.import-issues')).to_contain_text('小问 ID 重复')
    assert len(page.evaluate("JSON.parse(localStorage.getItem('paperdesk-v1')).questions")) == 9


def main():
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH', '/usr/bin/chromium'), headless=True)
        checks = [
            verify_note_recovery,
            verify_failed_form_recovery,
            verify_atomic_form_save,
            verify_paper_drafts,
            verify_composite_validation,
        ]
        for check in checks:
            page = browser.new_page(viewport={'width': 1440, 'height': 940})
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            if check in [verify_note_recovery, verify_failed_form_recovery, verify_atomic_form_save]:
                page.add_init_script(BRIDGE)
            page.goto(ENTRY)
            page.locator('[data-page="library"]').click()
            page.wait_for_selector('.qrow')
            check(page)
            assert not errors, errors
            page.context.close()
        browser.close()
    print('PASS note/form recovery, atomic form save, paper draft recovery and composite validation')


if __name__ == '__main__':
    main()
