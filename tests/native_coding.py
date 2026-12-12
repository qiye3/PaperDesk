"""打包版真实执行 C++/Python/SQL，验证暂停重启、提交和错因联动。"""
from pathlib import Path
import tempfile

from playwright.sync_api import expect, sync_playwright
from native_mcp import desktop
from ui_coding import fixture, set_source
from ui_papers import state

PYTHON_SOURCE = 'a, b = map(int, input().split())\nprint(a + b)\n'
CPP_SOURCE = '#include <iostream>\nint main() { int a,b; std::cin >> a >> b; std::cout << a+b; }\n'


def run(page, expected):
    page.locator('[data-code-action="run"]').click()
    expect(page.locator('.code-run-summary')).to_contain_text('运行完成', timeout=35000)
    expect(page.locator('[data-code-result] > .code-output').first).to_have_text(expected)
    expect(page.locator('[data-code-action="run"]')).to_be_enabled()


def main():
    with tempfile.TemporaryDirectory(prefix='pd-native-coding-') as temporary:
        directory = Path(temporary)
        (directory / 'main.cjs').write_text('''
const {app} = require('electron');
app.setPath('userData', process.env.MCP_TEST_PROFILE);
app.whenReady().then(() => app.dock?.hide());
app.on('browser-window-created', (_event, window) => {
    window.show = () => {};
    window.maximize = () => {};
});
app.on('window-all-closed', () => app.quit());
require(process.env.MCP_TEST_MAIN);
''')
        with (directory / 'native.log').open('w') as log, sync_playwright() as playwright:
            errors = []
            with desktop(playwright, directory, log) as page:
                page.on('pageerror', lambda error: errors.append(str(error)))
                assert page.evaluate('seed => window.paperdesk.save(seed).accepted', fixture())
                page.reload()
                page.locator('[data-page="library"]').click()
                page.locator('[data-q="code-q"]').click()
                page.locator('[data-a="practiceOne"]').click()
                expect(page.locator('.cm-content')).to_be_visible()
                set_source(page, PYTHON_SOURCE)
                run(page, '5')
                page.locator('[data-code-language]').select_option('cpp')
                expect(page.locator('.cm-content')).to_contain_text('#include')
                set_source(page, CPP_SOURCE)
                run(page, '5')
                page.locator('[data-code-language]').select_option('python')
                expect(page.locator('.cm-content')).to_contain_text('print(a + b)')
                page.locator('[data-a="pauseExam"]').click()
                expect(page.locator('#pauseScreen')).to_be_visible()
                assert state(page)['active']['codeAnswers'][0]['sources']['cpp'] == CPP_SOURCE
                assert not errors, errors
            with desktop(playwright, directory, log) as page:
                page.on('pageerror', lambda error: errors.append(str(error)))
                expect(page.locator('#pauseScreen')).to_be_visible()
                page.locator('[data-a="resumeExam"]').click()
                expect(page.locator('.cm-content')).to_contain_text('print(a + b)')
                assert state(page)['active']['codeAnswers'][0]['sources']['python'] == PYTHON_SOURCE
                page.locator('[data-code-language]').select_option('sql')
                set_source(page, 'SELECT SUM(x) FROM nums;')
                page.locator('[data-code-input]').fill('CREATE TABLE nums(x INTEGER); INSERT INTO nums VALUES(2),(3);')
                run(page, '5')
                page.locator('[data-code-language]').select_option('python')
                set_source(page, 'import time\ntime.sleep(30)\n')
                page.locator('[data-code-action="run"]').click()
                expect(page.locator('[data-code-action="stop"]')).to_be_visible()
                page.locator('[data-code-action="stop"]').click()
                expect(page.locator('.code-run-summary')).to_contain_text('已停止')
                set_source(page, PYTHON_SOURCE)
                page.locator('[data-code-sample]').select_option('0')
                run(page, '5')
                page.screenshot(path='/private/tmp/paperdesk-code-native.png')
                page.locator('[data-a="submitExam"]').click()
                page.locator('#modalOK').click()
                expect(page.locator('.attempt-review')).to_be_visible()
                expect(page.locator('.review-electronic-answer code')).to_contain_text('print(a + b)')
                archived = state(page)['attempts'][-1]
                assert archived['codeAnswers'][0]['sources']['python'] == PYTHON_SOURCE
                assert archived['codeAnswers'][0]['sources']['cpp'] == CPP_SOURCE
                assert archived['codeAnswers'][0]['lastRun']['stdout'] == '5\n'
                page.locator('[data-review-outcome="partial"]').click()
                page.locator('[data-review-action="save"]').click()
                page.locator('[data-page="mistakes"]').click()
                expect(page.locator('.mistake-records .mistake-row')).to_have_count(1)
                assert not errors, errors
    print('PASS native code execution, stop, language buffers, paused restart and archived review')


if __name__ == '__main__':
    main()
