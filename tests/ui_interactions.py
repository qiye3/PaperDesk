"""验证重复点击及标签、布局、筛选组合操作中的状态连续性。"""

from pathlib import Path
import os

from playwright.sync_api import sync_playwright, expect

from ui_design import open_filters, workspace_state
from ui_scrolling import seed_long_question, wheel_over, expect_scrolled

PROJECT = Path(__file__).resolve().parents[1]
FIRST_NOTE = '第一版笔记 $x^2$'
SECOND_NOTE = '第二版笔记 $x^2$'


def expect_same_note_editor(page):
    assert page.evaluate("window.interactionNoteEditor === document.querySelector('#noteEditor .source')")
    expect(page.locator('#noteEditor .source')).to_be_visible()
    expect(page.locator('#noteEditor .source')).to_have_value(SECOND_NOTE)


def verify_note_undo(page):
    page.locator('#noteEditor [data-tool="undo"]').click()
    expect(page.locator('#noteEditor .source')).to_have_value(FIRST_NOTE)
    page.locator('#noteEditor [data-tool="redo"]').click()
    expect(page.locator('#noteEditor .source')).to_have_value(SECOND_NOTE)


def verify_repeated_side_notes(page):
    page.locator('[data-tab="笔记"]').click()
    page.locator('#noteEditor [data-mode="source"]').click()
    page.locator('#noteEditor .source').fill(FIRST_NOTE)
    page.locator('#noteEditor .source').fill(SECOND_NOTE)
    page.evaluate("window.interactionNoteEditor = document.querySelector('#noteEditor .source')")
    page.locator('#noteEditor .source').evaluate('element => element.setSelectionRange(2, 5)')
    page.locator('[data-tab="笔记"]').click()
    assert page.locator('#noteEditor .source').evaluate('element => [element.selectionStart, element.selectionEnd]') == [2, 5]
    verify_note_undo(page)

    toggle = page.locator('[data-notes-toggle]')
    toggle.click()
    expect(page.locator('.side-notes-pane')).to_be_visible()
    expect(page.locator('.listpane')).to_be_hidden()
    for label in ['答案', '题解', '笔记', '历史', '属性']:
        page.locator(f'[data-tab="{label}"]').click()
        expect(toggle).to_have_attribute('aria-pressed', str(label in ['答案', '题解']).lower())
        if label == '笔记':
            expect_same_note_editor(page)
        if label in ['历史', '属性']:
            toggle.click()
            expect(page.locator('.side-notes-pane')).to_be_visible()
            expect(page.locator('[data-tab="题目"]')).to_have_class('tab active')
    expect_same_note_editor(page)

    for _ in range(3):
        toggle.click()
        expect(page.locator('.side-notes-pane')).to_have_count(0)
        expect(toggle).to_have_attribute('aria-pressed', 'false')
        expect(page.locator('.listpane')).to_be_visible()
        toggle.click()
        expect(page.locator('.side-notes-pane')).to_be_visible()
        expect(toggle).to_have_attribute('aria-pressed', 'true')
        expect_same_note_editor(page)
        verify_note_undo(page)

    # 用户手动调整面板后，关闭并排笔记应保留这次选择。
    page.locator('[data-panel-toggle="list"]').click()
    toggle.click()
    expect(page.locator('.listpane')).to_be_visible()
    page.locator('[data-panel-toggle="list"]').click()
    toggle.click()
    toggle.click()
    expect(page.locator('.listpane')).to_be_hidden()
    page.locator('[data-panel-toggle="list"]').click()
    page.locator('[data-tab="笔记"]').click()
    expect_same_note_editor(page)


def verify_editor_safe_actions(page):
    page.locator('.question-header-actions [data-a^="fav:"]').click()
    expect_same_note_editor(page)
    verify_note_undo(page)
    open_filters(page)
    page.locator('#levelFilter').select_option('3')
    page.locator('[data-a="saveFilter"]').click()
    page.locator('#filterName').fill('交互检查 L3')
    page.locator('#modalOK').click()
    expect_same_note_editor(page)
    verify_note_undo(page)

    page.locator('[data-reading-toggle]').click()
    open_filters(page)
    page.locator('[data-a="useFilter:0"]').click()
    expect(page.locator('.listpane')).to_be_visible()
    expect(page.locator('[data-reading-toggle]')).to_have_attribute('aria-pressed', 'false')
    expect_same_note_editor(page)
    page.locator('[data-reading-toggle]').click()
    open_filters(page)
    page.locator('[data-reset-filters]').click()
    expect(page.locator('.listpane')).to_be_visible()
    expect(page.locator('[data-reading-toggle]')).to_have_attribute('aria-pressed', 'false')
    expect_same_note_editor(page)
    open_filters(page)
    page.locator('[data-a="deleteFilter:0"]').click()
    expect_same_note_editor(page)

    for action in ['[data-theme-toggle]', '[data-question-header]', '[data-panel-toggle="sidebar"]']:
        for _ in range(2):
            page.locator(action).click()
            expect_same_note_editor(page)
    page.locator('[data-page="home"]').click()
    page.locator('[data-page="library"]').click()
    expect_same_note_editor(page)
    verify_note_undo(page)

    page.locator('[data-q="PROB-002"]').click()
    page.locator('[data-tab="笔记"]').click()
    page.locator('#noteEditor [data-mode="source"]').click()
    expect(page.locator('#noteEditor .source')).to_have_value('')
    page.locator('#noteEditor .source').fill('第二道题的独立笔记')
    page.locator('[data-q="STAT-001"]').click()
    page.locator('[data-tab="笔记"]').click()
    page.locator('#noteEditor [data-mode="source"]').click()
    expect(page.locator('#noteEditor .source')).to_have_value(SECOND_NOTE)


def verify_reading_transitions(page):
    seed_long_question(page)
    wheel_over(page, '.detailcontent', 650)
    expect_scrolled(page, '.detailcontent')
    question_offset = page.locator('.detailcontent').evaluate('element => element.scrollTop')
    page.locator('[data-tab="答案"]').click()
    page.locator('[data-tab="题目"]').click()
    page.wait_for_function(
        'offset => Math.abs(document.querySelector(".detailcontent").scrollTop - offset) < 2',
        arg=question_offset,
    )
    page.locator('[data-tab="笔记"]').click()
    page.locator('#noteEditor [data-mode="source"]').click()
    wheel_over(page, '#noteEditor .source', 500)
    expect_scrolled(page, '#noteEditor .source')
    for _ in range(2):
        page.locator('[data-notes-toggle]').click()
        expect_scrolled(page, '.question-reading-pane')
        expect_scrolled(page, '#noteEditor .source')
        page.locator('[data-notes-toggle]').click()
        expect_scrolled(page, '.detailcontent')
    page.reload()
    page.locator('[data-page="library"]').click()
    expect_scrolled(page, '.detailcontent')
    page.locator('[data-tab="笔记"]').click()
    expect_scrolled(page, '#noteEditor .source')


def verify_note_replacement(page):
    page.locator('#noteEditor [data-mode="rich"]').click()
    page.locator('#noteEditor .editable').fill('富文本第一版')
    page.locator('#noteEditor .editable').fill('富文本第二版')
    page.locator('[data-notes-toggle]').click()
    page.locator('[data-tab="答案"]').click()
    page.locator('#noteEditor [data-tool="undo"]').click()
    expect(page.locator('#noteEditor .editable')).to_have_text('富文本第一版')
    page.locator('#noteEditor [data-tool="redo"]').click()
    expect(page.locator('#noteEditor .editable')).to_have_text('富文本第二版')
    page.locator('[data-notes-toggle]').click()

    page.locator('[data-a="editQuestion"]').click()
    page.locator('#newTitle').fill('笔记版本恢复检查')
    page.locator('#modalOK').click()
    page.locator('[data-tab="笔记"]').click()
    page.locator('#noteEditor .editable').fill('历史版本之后的新笔记')
    page.locator('[data-tab="属性"]').click()
    page.locator('[data-a="questionVersions"]').click()
    page.locator('[data-a="restoreVersion:0"]').click()
    page.locator('#modalOK').click()
    page.locator('[data-tab="笔记"]').click()
    expect(page.locator('#noteEditor .editable')).to_have_text('富文本第二版')
    page.locator('#noteEditor .editable').fill('恢复版本后的笔记可以继续保存')
    page.reload()
    page.locator('[data-page="library"]').click()
    expect(page.locator('#noteEditor .editable')).to_have_text('恢复版本后的笔记可以继续保存')
    page.locator('#qSearch').fill('没有匹配题目的查询')
    expect(page.locator('.qrow')).to_have_count(0)
    expect(page.locator('#qDetail #noteEditor')).to_have_count(0)
    page.locator('[data-a="clearSearch"]').click()
    expect(page.locator('#noteEditor .editable')).to_have_text('恢复版本后的笔记可以继续保存')


def verify_modal_shortcuts(page):
    page.locator('[data-a="editQuestion"]').click()
    page.locator('#questionEditor .editable').focus()
    page.keyboard.press('Control+Shift+f')
    expect(page.locator('[data-reading-toggle]')).to_have_attribute('aria-pressed', 'false')
    page.locator('#modalCancel').click()
    for _ in range(2):
        page.keyboard.press('Control+Shift+f')
        expect(page.locator('[data-reading-toggle]')).to_have_attribute('aria-pressed', 'true')
        page.keyboard.press('Escape')
        expect(page.locator('[data-reading-toggle]')).to_have_attribute('aria-pressed', 'false')


def verify_exam_controls(page):
    page.locator('[data-a="practiceOne"]').click()
    page.locator('#answerEditor [data-mode="source"]').click()
    page.locator('#answerEditor .source').fill('第一版正式答案')
    page.locator('#answerEditor .source').fill('第二版正式答案')
    page.evaluate("window.interactionAnswerEditor = document.querySelector('#answerEditor .source')")
    for action in ['focusExam', 'markQuestion', 'draftView:answer', 'answerMode:electronic', 'jump:0']:
        for _ in range(2):
            page.locator(f'[data-a="{action}"]').first.click()
            expect(page.locator('#answerEditor .source')).to_be_visible()
            assert page.evaluate("window.interactionAnswerEditor === document.querySelector('#answerEditor .source')")
            page.locator('#answerEditor [data-tool="undo"]').click()
            expect(page.locator('#answerEditor .source')).to_have_value('第一版正式答案')
            page.locator('#answerEditor [data-tool="redo"]').click()
            expect(page.locator('#answerEditor .source')).to_have_value('第二版正式答案')

    page.locator('[data-a="draftView:draft"]').click()
    page.locator('#draftEditor [data-mode="source"]').click()
    page.locator('#draftEditor .source').fill('第一版草稿')
    page.locator('#draftEditor .source').fill('第二版草稿')
    for _ in range(2):
        page.locator('[data-a="draftView:answer"]').click()
        expect(page.locator('#answerEditor .source')).to_have_value('第二版正式答案')
        page.locator('[data-a="draftView:draft"]').click()
        expect(page.locator('#draftEditor .source')).to_be_visible()
        page.locator('#draftEditor [data-tool="undo"]').click()
        expect(page.locator('#draftEditor .source')).to_have_value('第一版草稿')
        page.locator('#draftEditor [data-tool="redo"]').click()
    page.locator('[data-a="draftView:answer"]').click()
    for mode in ['mixed', 'electronic', 'paper', 'electronic']:
        page.locator(f'[data-a="answerMode:{mode}"]').click()
        if mode != 'paper':
            expect(page.locator('#answerEditor .source')).to_be_visible()
            expect(page.locator('#answerEditor .source')).to_have_value('第二版正式答案')
    expect(page.locator('#savedText')).to_have_text('已保存')
    page.locator('[data-a="submitExam"]').click()
    page.locator('#modalOK').click()
    expect(page.locator('.contentpage')).to_be_visible()
    state = workspace_state(page)
    assert state['active'] is None
    assert state['attempts'][-1]['answers'] == ['第二版正式答案']
    assert state['attempts'][-1]['drafts'] == ['第二版草稿']


def verify_interactions(page):
    verify_repeated_side_notes(page)
    verify_editor_safe_actions(page)
    verify_note_replacement(page)
    verify_reading_transitions(page)
    verify_modal_shortcuts(page)
    verify_exam_controls(page)


def main():
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            executable_path=os.environ.get('CHROMIUM_PATH', '/usr/bin/chromium'),
            headless=True,
        )
        page = browser.new_page(viewport={'width': 1440, 'height': 940})
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto((PROJECT / 'src/renderer/index.html').as_uri())
        page.locator('[data-page="library"]').click()
        expect(page.locator('.qrow').first).to_be_visible()
        verify_interactions(page)
        assert not errors, errors
        browser.close()
    print('PASS repeated notes, editor history, reading positions, filter visibility and modal shortcuts')


if __name__ == '__main__':
    main()
