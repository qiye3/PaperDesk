"""用打包版验证题库快速组卷和主进程生成的实际题序。"""

from pathlib import Path
import os
import tempfile

from playwright.sync_api import expect, sync_playwright
from native_mcp import desktop, read
from ui_quick_papers import workspace

PROJECT = Path(__file__).resolve().parents[1]
OUTPUT = PROJECT / 'dist/quick-paper-review'


def build_paper(page):
    page.evaluate('seed => { if (!window.paperdesk.save(seed).accepted) throw Error("准备题库失败"); }', workspace())
    page.reload()
    page.locator('[data-page="library"]').click()
    page.locator('[data-a="toggleBatch"]').click()
    for identifier in ['Q002', 'Q000', 'Q001', 'Q003']:
        page.locator(f'[data-batch-id="{identifier}"]').check()
    page.locator('[data-a="batchPaper"]').click()
    page.locator('#paperTitle').fill('原生随机组卷')
    page.locator('#paperMinutes').fill('4')
    page.locator('#paperOrder').select_option('random')
    page.locator('#sectionToggle').check()
    for index in range(4):
        page.locator(f'[data-section="{index}"]').fill('一' if index < 2 else '二')
    page.locator('[data-section-time="0"]').fill('2')
    page.locator('[data-section-time="1"]').fill('2')
    page.locator('#modalOK').click()
    expect(page.locator('.modal')).to_have_count(0)
    paper = page.evaluate('window.paperdesk.load().papers[0]')
    assert paper['ids'] == ['Q002', 'Q000', 'Q001', 'Q003']
    assert paper['questionOrder'] == 'random'
    return paper['id']


def start(page, paper_id):
    page.locator('[data-page="papers"]').click()
    page.locator(f'[data-a="startPaper:{paper_id}"]').click()
    page.locator('#fullToggle').uncheck()
    page.locator('#modalOK').click()
    return page.evaluate('window.paperdesk.load().active')


def main():
    OUTPUT.mkdir(parents=True, exist_ok=True)
    previous_random = os.environ.get('ORDER_TEST_RANDOM')
    try:
        with tempfile.TemporaryDirectory(prefix='pd-native-order-') as temporary:
            directory = Path(temporary)
            (directory / 'main.cjs').write_text('''
const {app} = require('electron');
Math.random = () => Number(process.env.ORDER_TEST_RANDOM);
app.setPath('userData', process.env.MCP_TEST_PROFILE);
app.whenReady().then(() => app.dock?.hide());
app.on('browser-window-created', (_event, window) => {
    window.show = () => {};
    window.maximize = () => {};
});
app.on('window-all-closed', () => app.quit());
require(process.env.MCP_TEST_MAIN);
''')
            with (OUTPUT / 'native-order.log').open('w') as log, sync_playwright() as playwright:
                os.environ['ORDER_TEST_RANDOM'] = '0'
                with desktop(playwright, directory, log) as page:
                    errors = []
                    page.on('pageerror', lambda error: errors.append(str(error)))
                    paper_id = build_paper(page)
                    assert read(directory, 'get_paper', {'paper_id': paper_id})['paper']['questionOrder'] == 'random'
                    first = start(page, paper_id)
                    assert [item['id'] for item in first['questions']] == ['Q000', 'Q002--a', 'Q002--b', 'Q003', 'Q001']
                    page.locator('#answerEditor [data-mode="source"]').click()
                    page.locator('#answerEditor .source').fill('原生随机答案')
                    read(directory, 'set_exam_paused', {'attempt_id': first['id'], 'paused': True})
                    expect(page.locator('#pauseScreen')).to_be_visible()
                    assert page.evaluate('window.paperdesk.load().active.answers[0]') == '原生随机答案'
                    assert not errors, errors
                os.environ['ORDER_TEST_RANDOM'] = '0.999999'
                with desktop(playwright, directory, log) as page:
                    expect(page.locator('#pauseScreen')).to_be_visible()
                    restored = page.evaluate('window.paperdesk.load().active')
                    assert restored['questions'] == first['questions']
                    read(directory, 'set_exam_paused', {'attempt_id': first['id'], 'paused': False})
                    expect(page.locator('#answerEditor .source')).to_have_value('原生随机答案')
                    page.locator('[data-a="endSection"]').click()
                    page.locator('#modalOK').click()
                    page.locator('[data-a="submitExam"]').click()
                    page.locator('#modalOK').click()
                    page.wait_for_function('window.paperdesk.load().active === null')
                    second = start(page, paper_id)
                    assert [item['id'] for item in second['questions']] == ['Q002--a', 'Q002--b', 'Q000', 'Q001', 'Q003']
                    saved = page.evaluate('window.paperdesk.load()')
                    assert saved['attempts'][0]['questions'] == first['questions']
                    assert saved['papers'][0]['ids'] == ['Q002', 'Q000', 'Q001', 'Q003']
                    page.screenshot(path=str(OUTPUT / 'native-random-exam.png'))
    finally:
        if previous_random is None:
            os.environ.pop('ORDER_TEST_RANDOM', None)
        else:
            os.environ['ORDER_TEST_RANDOM'] = previous_random
    print('PASS packaged quick selection, native shuffle authority, timed sections, paused restart and independent retakes')


if __name__ == '__main__':
    main()
