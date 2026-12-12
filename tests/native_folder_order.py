"""验证打包应用中的目录拖动、草稿路径迁移和退出后的排序持久化。"""

from pathlib import Path
import tempfile

from playwright.sync_api import sync_playwright

from native_mcp import desktop
from ui_folder_order import fixture, paths, verify_moves_and_rename, verify_reorder
from ui_papers import state


def verify_saved_content(page):
    workspace = state(page)
    note = next(question for question in workspace['questions'] if question['id'] == 'note-q')
    assert note['note'] == '拖动排序时保留的笔记和撤销记录'
    draft = workspace['formDrafts']['new-question']
    assert draft['fields']['#newFolder']['value'] == '代码练习新版/语法'
    assert draft['editors']['questionEditor']['value'] == '移动前保留的录题草稿'


def main():
    with tempfile.TemporaryDirectory(prefix='pd-native-folder-order-') as temporary:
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
            with desktop(playwright, directory, log) as page:
                errors = []
                page.on('pageerror', lambda error: errors.append(str(error)))
                assert page.evaluate('seed => window.paperdesk.save(seed).accepted', fixture())
                page.reload()
                verify_reorder(page)
                verify_moves_and_rename(page)
                verify_saved_content(page)
                expected_order = state(page)['folderOrder']
                expected_roots = paths(page)
                expected_children = paths(page, '代码练习新版')
                assert not errors, errors
            with desktop(playwright, directory, log) as page:
                page.locator('[data-page="library"]').click()
                assert state(page)['folderOrder'] == expected_order
                assert paths(page) == expected_roots
                assert paths(page, '代码练习新版') == expected_children
                verify_saved_content(page)
    print('PASS packaged folder dragging, draft remapping, note preservation and restart')


if __name__ == '__main__':
    main()
