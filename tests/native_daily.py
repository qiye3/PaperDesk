"""在隔离桌面工作区验证每日一题的原子开始、暂停重启、评分及历史。"""

from pathlib import Path
import tempfile

from playwright.sync_api import expect, sync_playwright
from native_mcp import desktop
from ui_daily import (
    fixture, daily_record, select_scope, start_and_pause, resume_and_grade, state,
    start_makeup_and_pause, finish_makeup,
)


def main():
    with tempfile.TemporaryDirectory(prefix='pd-native-daily-') as temporary:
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
                assert page.evaluate('''seed => {
                    const yesterday = new Date();
                    yesterday.setDate(yesterday.getDate() - 1);
                    PaperdeskDaily.choose(seed, PaperdeskDaily.localDate(yesterday));
                    return window.paperdesk.save(seed).accepted;
                }''', fixture())
                page.reload()
                select_scope(page, '数学/概率', '3', 'new')
                page.locator('#modalOK').click()
                record, attempt_id = start_and_pause(page, simulate_failure=False)
                assert state(page)['active']['answers'][0] == '每日练习保留的答案 $x=1$'
                assert not errors, errors
            with desktop(playwright, directory, log) as page:
                page.on('pageerror', lambda error: errors.append(str(error)))
                expect(page.locator('.daily-card')).to_contain_text('已暂停')
                assert daily_record(page)['questionId'] == record['questionId']
                assert state(page)['active']['id'] == attempt_id
                resume_and_grade(page, attempt_id)
                expect(page.locator('.daily-status')).to_have_text('已完成 · 5 / 10 分')
                expect(page.locator('[data-daily-action="swap"]')).to_have_count(0)
                page.reload()
                expect(page.locator('.daily-status')).to_have_text('已完成 · 5 / 10 分')
                page.locator('[data-daily-action="history"]').click()
                page.locator(f'[data-daily-history="{attempt_id}"]').click()
                expect(page.locator('.review-electronic-answer')).to_contain_text('每日练习保留的答案')
                assert len(state(page)['papers']) == 1
                page.locator('[data-page="home"]').click()
                page.screenshot(path='/private/tmp/paperdesk-daily-native-preview.png')
                past, makeup_id, current = start_makeup_and_pause(page, simulate_failure=False)
                assert not errors, errors
            with desktop(playwright, directory, log) as page:
                page.on('pageerror', lambda error: errors.append(str(error)))
                assert state(page)['active']['id'] == makeup_id
                finish_makeup(page, past, makeup_id, current)
                assert not errors, errors
    print('PASS packaged daily practice, makeup, paused restart, grading and history')


if __name__ == '__main__':
    main()
