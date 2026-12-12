"""验证写入失败、录题草稿、弹窗、选区与搜索定位。"""

from pathlib import Path
import os

from playwright.sync_api import sync_playwright, expect

PROJECT = Path(__file__).resolve().parents[1]
ENTRY = (PROJECT / 'src/renderer/index.html').as_uri()
NATIVE_MOCK = """(() => {
    window.auditRejectSaves = false;
    window.auditPersisted = null;
    window.paperdesk = {
        load: () => null,
        save: state => {
            if (window.auditRejectSaves) {
                throw new Error('模拟磁盘写入失败');
            }
            window.auditPersisted = structuredClone(state);
            return {accepted: true};
        },
        workspace: () => '/isolated-test',
    };
})()"""


def verify_failed_save(page):
    page.locator('[data-a="newQuestion"]').click()
    page.locator('#newTitle').fill('写入失败后重试的题目')
    page.locator('#questionEditor [data-mode="source"]').click()
    page.locator('#questionEditor .source').fill('完整保留的题干 $x^2$')
    page.evaluate('window.auditRejectSaves = true')
    page.locator('#modalOK').click()
    expect(page.locator('#toast')).to_contain_text('保存失败')
    expect(page.locator('#newTitle')).to_have_value('写入失败后重试的题目')
    assert page.evaluate('window.auditPersisted.questions.length') == 9
    page.evaluate('window.auditRejectSaves = false')
    page.locator('#modalOK').click()
    expect(page.locator('.modal')).to_have_count(0)
    assert page.evaluate('window.auditPersisted.questions.length') == 10


def verify_drafts_and_modal(page):
    page.locator('[data-a="newQuestion"]').click()
    expect(page.locator('#newTitle')).to_be_focused()
    for _ in range(30):
        page.keyboard.press('Tab')
        assert page.evaluate("!!document.activeElement.closest('.modal')")
    page.locator('#newTitle').fill('重启恢复的综合题草稿')
    page.locator('#newType').select_option('综合题')
    page.locator('#addPart').click()
    page.locator('[data-part="0"][data-key="stem"]').fill('需要保留的小问')
    page.locator('#questionEditor [data-mode="source"]').click()
    page.locator('#questionEditor .source').fill('题干草稿 $x^2$')
    page.keyboard.press('Escape')
    page.reload()
    page.locator('[data-page="library"]').click()
    page.locator('[data-a="newQuestion"]').click()
    expect(page.locator('#newTitle')).to_have_value('重启恢复的综合题草稿')
    expect(page.locator('#questionEditor .source')).to_have_value('题干草稿 $x^2$')
    expect(page.locator('[data-part="0"][data-key="stem"]')).to_have_value('需要保留的小问')
    page.locator('#questionEditor [data-mode="rich"]').click()
    page.locator('#questionEditor [data-tool="math"]').click()
    expect(page.locator('#formulaInput')).to_be_visible()
    page.keyboard.press('Escape')
    expect(page.locator('#newTitle')).to_have_value('重启恢复的综合题草稿')
    page.locator('#modalOK').click()
    expect(page.locator('.modal')).to_have_count(0)
    page.locator('[data-a="newQuestion"]').click()
    expect(page.locator('#newTitle')).to_have_value('')
    expect(page.locator('#questionEditor .source')).to_have_value('')
    page.locator('#modalCancel').click()

    page.locator('[data-a="quickQuestion"]').click()
    page.locator('#quickTitle').fill('快速录题草稿')
    page.locator('#quickEditor [data-mode="source"]').click()
    page.locator('#quickEditor .source').fill('快速草稿内容')
    page.locator('#modalCancel').click()
    page.locator('[data-a="quickQuestion"]').click()
    expect(page.locator('#quickTitle')).to_have_value('快速录题草稿')
    expect(page.locator('#quickEditor .source')).to_have_value('快速草稿内容')
    page.locator('#modalOK').click()
    page.locator('[data-a="quickQuestion"]').click()
    page.locator('#quickTitle').fill('主动丢弃的草稿')
    page.locator('#modalCancel').click()
    page.locator('[data-a="quickQuestion"]').click()
    page.get_by_role('button', name='丢弃草稿', exact=True).click()
    # 等待超过自动保存延时，确保已关闭弹窗不会重新写回旧草稿。
    page.wait_for_timeout(350)
    page.locator('[data-a="quickQuestion"]').click()
    expect(page.locator('#quickTitle')).to_have_value('')
    page.locator('#modalCancel').click()


def select_middle_text(page, selector):
    page.locator(selector).evaluate("""element => {
        const range = document.createRange();
        range.setStart(element.firstChild, 1);
        range.setEnd(element.firstChild, 3);
        window.getSelection().removeAllRanges();
        window.getSelection().addRange(range);
        element.dispatchEvent(new MouseEvent('mouseup', {bubbles: true}));
    }""")


def verify_selection(page):
    page.locator('[data-tab="笔记"]').click()
    page.locator('#noteEditor .editable').fill('abcdef')
    select_middle_text(page, '#noteEditor .editable')
    page.locator('[data-notes-toggle]').click()
    page.locator('[data-tab="答案"]').click()
    page.locator('#noteEditor [data-tool="bold"]').click()
    page.keyboard.type('Z')
    page.locator('#noteEditor [data-mode="source"]').click()
    expect(page.locator('#noteEditor .source')).to_have_value('a**Z**def')

    page.locator('[data-a="practiceOne"]').click()
    page.locator('#answerEditor .editable').fill('abcdef')
    select_middle_text(page, '#answerEditor .editable')
    page.locator('[data-a="markQuestion"]').click()
    page.locator('#answerEditor [data-tool="bold"]').click()
    page.keyboard.type('Z')
    page.locator('#answerEditor [data-mode="source"]').click()
    expect(page.locator('#answerEditor .source')).to_have_value('a**Z**def')


def verify_exam_shortcuts(page):
    page.locator('[data-a="practiceFiltered"]').click()
    page.locator('#answerEditor [data-mode="source"]').click()
    page.locator('#answerEditor .source').fill('word movement')
    page.locator('#answerEditor .source').press('Alt+ArrowRight')
    expect(page.locator('.ansnum.current')).to_have_text('1')
    page.locator('[data-a="practiceSolution"]').click()
    page.keyboard.press('Alt+ArrowRight')
    expect(page.locator('.ansnum.current')).to_have_text('1')
    page.keyboard.press('Escape')
    page.locator('.examtitle').click()
    page.keyboard.press('Alt+ArrowRight')
    expect(page.locator('.ansnum.current')).to_have_text('2')


def verify_compact_notes_and_popovers(page):
    page.set_viewport_size({'width': 900, 'height': 620})
    page.locator('[data-notes-toggle]').click()
    page.locator('[data-panel-toggle="list"]').click()
    assert page.locator('#noteEditor .editable').bounding_box()['height'] >= 90
    assert page.locator('#noteEditor .editorbar').bounding_box()['height'] < 60
    page.locator('.reading-appearance summary').click()
    page.locator('.brandname').click()
    expect(page.locator('.reading-appearance-popover')).to_be_hidden()
    page.locator('[data-reading-toggle]').click()
    page.locator('.reading-appearance summary').click()
    page.keyboard.press('Escape')
    expect(page.locator('.reading-appearance-popover')).to_be_hidden()
    expect(page.locator('[data-reading-toggle]')).to_have_attribute('aria-pressed', 'true')
    page.keyboard.press('Escape')
    expect(page.locator('[data-reading-toggle]')).to_have_attribute('aria-pressed', 'false')


def verify_search_context(page):
    page.locator('[data-tab="笔记"]').click()
    page.locator('#noteEditor .editable').fill('笔记中的唯一定位短语')
    page.locator('#qSearch').fill('唯一定位短语')
    expect(page.locator('.search-hit-label')).to_have_text('笔记')
    expect(page.locator('.search-hit mark')).to_have_text('唯一定位短语')
    page.locator('[data-tab="题目"]').click()
    page.locator('.qrow').click()
    expect(page.locator('[data-tab="笔记"]')).to_have_class('tab active')
    expect(page.locator('#noteEditor .editable')).to_have_text('笔记中的唯一定位短语')
    page.locator('#noteEditor .editable').fill('数学符号 a+b 应按原文匹配')
    page.locator('#qSearch').fill('a+b')
    expect(page.locator('[data-q="STAT-001"] .search-hit mark')).to_have_text('a+b')


def main():
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            executable_path=os.environ.get('CHROMIUM_PATH', '/usr/bin/chromium'), headless=True,
        )
        checks = [
            verify_failed_save,
            verify_drafts_and_modal,
            verify_selection,
            verify_exam_shortcuts,
            verify_compact_notes_and_popovers,
            verify_search_context,
        ]
        for check in checks:
            page = browser.new_page(viewport={'width': 1440, 'height': 940})
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            if check == verify_failed_save:
                page.add_init_script(NATIVE_MOCK)
            page.goto(ENTRY)
            page.locator('[data-page="library"]').click()
            page.wait_for_selector('.qrow')
            check(page)
            assert not errors, errors
            page.context.close()
        browser.close()
    print('PASS persistence failures, drafts, modal focus, selection, shortcuts and search context')


if __name__ == '__main__':
    main()
