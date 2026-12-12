"""在打包版的独立工作区验证订正同步及 SQLite 重启恢复。"""

from pathlib import Path
import tempfile

from playwright.sync_api import expect, sync_playwright
from native_mcp import desktop
from ui_corrections import fixture, open_correction, source_editor, verify_correction, verify_linked_notes

PROJECT = Path(__file__).resolve().parents[1]
OUTPUT = PROJECT / 'dist/corrections-review'


def main():
    OUTPUT.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='pd-native-corrections-') as temporary:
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
        with (OUTPUT / 'native-corrections.log').open('w') as log, sync_playwright() as playwright:
            with desktop(playwright, directory, log) as page:
                errors = []
                page.on('pageerror', lambda error: errors.append(str(error)))
                assert page.evaluate('seed => window.paperdesk.save(seed).accepted', fixture())
                page.reload()
                verify_correction(page)
                verify_linked_notes(page)
                open_correction(page)
                page.locator('[data-review-question="0"]').click()
                source_editor(page).fill('原生重启后保留的订正')
                page.locator('[data-review-question="1"]').click()
                assert not errors, errors
            with desktop(playwright, directory, log) as page:
                open_correction(page)
                expect(source_editor(page)).to_have_value('原生重启后保留的订正')
                page.screenshot(path=str(OUTPUT / 'native-correction-restart.png'))
    print('PASS packaged correction UI, linked library notes and native SQLite restart')


if __name__ == '__main__':
    main()
