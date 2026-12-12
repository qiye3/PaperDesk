"""验证历史导入通过真实 MCP 桥接更新桌面、排序、图片和订正，并在重启后保留。"""
from datetime import datetime, timezone
from pathlib import Path
import tempfile

from playwright.sync_api import expect, sync_playwright
from native_mcp import desktop, write, read
from ui_corrections import fixture

IMAGE = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/8mQAAAAASUVORK5CYII='


def verify_record(page, identifier):
    page.locator('[data-page="history"]').click()
    expect(page.locator('.paperrow [data-a^="viewHistory:"]').last).to_have_attribute('data-a', 'viewHistory:' + identifier)
    page.locator(f'[data-a="viewHistory:{identifier}"]').click()
    expect(page.locator('.review-electronic-answer')).to_contain_text('导入的历史答案 1')
    expect(page.locator('#questionScore')).to_have_value('2')
    page.locator('.review-image-open').click()
    expect(page.locator('.answer-viewer-canvas img')).to_be_visible()
    page.locator('#modalCancel').click()
    page.locator('[data-review-mode="correction"]').click()
    page.locator('.correction-editor [data-mode="source"]').click()
    expect(page.locator('.correction-editor .source')).to_have_value('导入时保留的订正')


def main():
    with tempfile.TemporaryDirectory(prefix='pd-native-import-') as temporary:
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
        seed = fixture()
        for attempt in seed['attempts']:
            attempt['start'] = datetime(2026, 12, 1, tzinfo=timezone.utc).timestamp() * 1000
        questions = seed['attempts'][0]['questions']
        record = {
            'id': 'NATIVE-HISTORICAL', 'date': '2025-01-02', 'title': 'MCP 导入的历史试卷',
            'answers': ['导入的历史答案 ' + str(index + 1) for index in range(len(questions))],
            'times': [20 for _ in questions],
            'attachments': [[{'name': '历史答案.png', 'data': IMAGE}]] + [[] for _ in questions[1:]],
            'questionGrades': {question['id']: {'score': 2 if index == 0 else question['score'], 'comment': '导入的批改'} for index, question in enumerate(questions)},
            'corrections': [{'questionId': questions[0]['id'], 'content': '导入时保留的订正', 'completed': True}],
        }
        with (directory / 'native.log').open('w') as log, sync_playwright() as playwright:
            errors = []
            with desktop(playwright, directory, log) as page:
                page.on('pageerror', lambda error: errors.append(str(error)))
                assert page.evaluate('seed => window.paperdesk.save(seed).accepted', seed)
                page.reload()
                result = write(directory, 'import_attempt', {'paper_id': seed['papers'][0]['id'], 'attempt': record})
                assert result['imported'] == len(questions)
                verify_record(page, record['id'])
                assert read(directory, 'workspace_status')['active'] is None
                assert not errors, errors
            with desktop(playwright, directory, log) as page:
                page.on('pageerror', lambda error: errors.append(str(error)))
                verify_record(page, record['id'])
                assert read(directory, 'get_attempt', {'attempt_id': record['id'], 'question_index': 0})['items'][0]['correction']['completed']
                assert not errors, errors
    print('PASS native MCP historical import, chronological history, image preview, corrections and restart')


if __name__ == '__main__':
    main()
