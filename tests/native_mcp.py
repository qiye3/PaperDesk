"""独立桌面工作区验证 MCP 与真实窗口、SQLite、作答保存之间的同步。"""

from contextlib import contextmanager
from pathlib import Path
import http.client
import json
import os
import socket
import subprocess
import tempfile
import time
import urllib.request

from playwright.sync_api import expect, sync_playwright

PROJECT = Path(__file__).resolve().parents[1]
BUNDLE = PROJECT / 'dist/mac-arm64/Paperdesk.app'
ELECTRON = PROJECT / 'node_modules/electron/dist/Electron.app/Contents/MacOS/Electron'
MAIN = BUNDLE / 'Contents/Resources/app.asar/src/main/main.cjs'
OUTPUT = PROJECT / 'dist/mcp-review'


def rpc(directory, name, arguments=None):
    info = json.loads((directory / 'profile/workspace/mcp-bridge.json').read_text())
    connection = http.client.HTTPConnection('localhost', timeout=10)
    connection.sock = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
    connection.sock.settimeout(10)
    connection.sock.connect(info['socketPath'])
    try:
        body = json.dumps({'name': name, 'arguments': arguments or {}})
        connection.request('POST', '/rpc', body=body, headers={
            'Authorization': 'Bearer ' + info['token'], 'Content-Type': 'application/json',
        })
        return json.loads(connection.getresponse().read())
    finally:
        connection.close()


def read(directory, name, arguments=None):
    result = rpc(directory, name, arguments)
    assert 'error' not in result, result
    return result['result']


def write(directory, name, arguments):
    version = read(directory, 'workspace_status')['version']
    return read(directory, name, {**arguments, 'expected_version': version})


@contextmanager
def desktop(playwright, directory, log):
    with socket.socket() as listener:
        listener.bind(('127.0.0.1', 0))
        port = listener.getsockname()[1]
    environment = dict(os.environ, MCP_TEST_PROFILE=str(directory / 'profile'), MCP_TEST_MAIN=str(MAIN))
    process = subprocess.Popen([str(ELECTRON), '--remote-debugging-port=' + str(port), str(directory / 'main.cjs')], env=environment, cwd=PROJECT, stdout=log, stderr=log)
    page = None
    try:
        deadline = time.monotonic() + 25
        while time.monotonic() < deadline:
            if process.poll() is not None:
                raise RuntimeError('独立 PaperDesk 提前退出')
            try:
                with urllib.request.urlopen(f'http://127.0.0.1:{port}/json/version', timeout=1):
                    break
            except OSError:
                time.sleep(0.2)
        else:
            raise TimeoutError('等待独立窗口超时')
        browser = playwright.chromium.connect_over_cdp(f'http://127.0.0.1:{port}')
        page = browser.contexts[0].pages[0]
        page.wait_for_selector('.nav.active, #pauseScreen')
        yield page
    finally:
        if process.poll() is None and page and not page.is_closed():
            page.evaluate('window.close()')
        try:
            process.wait(timeout=10)
        except subprocess.TimeoutExpired:
            process.terminate()
            process.wait(timeout=10)


def verify_desktop_writes(page, directory):
    created = write(directory, 'create_question', {'question': {'title': 'MCP 桌面同步', 'stem': '原题干', 'score': 10, 'folder': 'MCP测试'}})
    identifier = created['question']['id']
    page.locator('[data-page="library"]').click()
    page.locator(f'[data-q="{identifier}"]').click()
    expect(page.locator('.detailtitle h2')).to_have_text('MCP 桌面同步')
    page.locator('[data-tab="笔记"]').click()
    page.locator('#noteEditor [data-mode="source"]').click()
    page.locator('#noteEditor .source').fill('桌面输入的笔记')
    assert read(directory, 'get_question', {'question_id': identifier})['question']['note'] == '桌面输入的笔记'
    write(directory, 'update_question', {'question_id': identifier, 'patch': {'stem': 'MCP 修改后的题干'}})
    expect(page.locator('#noteEditor .source')).to_have_value('桌面输入的笔记')
    page.locator('[data-a="editQuestion"]').first.click()
    version = read(directory, 'workspace_status')['version']
    blocked = rpc(directory, 'update_question', {'question_id': identifier, 'patch': {'title': '不应覆盖弹窗'}, 'expected_version': version})
    assert '正在编辑' in blocked['error']['message']
    page.locator('#modalCancel').click()
    write(directory, 'update_question', {'question_id': identifier, 'patch': {'title': 'MCP 界面已更新'}})
    expect(page.locator('.detailtitle h2')).to_have_text('MCP 界面已更新')
    return identifier


def verify_grading(page, directory, identifier):
    page.evaluate('''id => {
        const state = window.paperdesk.load();
        const question = {...state.questions.find(item => item.id === id), sourceQuestionId: 'original-q'};
        state.attempts.push({id: 'MCP-ATTEMPT', title: 'MCP 批改同步', sourcePaperId: 'MCP-SOURCE', paperId: 'MCP-PAPER',
            questions: [question], answers: ['原始答案'], drafts: ['草稿'], modes: ['electronic'], times: [10],
            attachments: [[]], events: [], date: '2026-12-01', start: 1, stage: 'done', elapsed: 10});
        if (!window.paperdesk.save(state).accepted) throw Error('准备归档作答失败');
    }''', identifier)
    page.reload()
    page.locator('[data-page="history"]').click()
    page.locator('[data-a="viewHistory:MCP-ATTEMPT"]').click()
    page.locator('#questionScore').fill('5')
    version = read(directory, 'workspace_status')['version']
    arguments = {'grading': {'schema_version': 1, 'kind': 'grading', 'attempt_id': 'MCP-ATTEMPT',
                             'grades': [{'question_id': 'original-q', 'score': 7, 'comment': 'MCP 导入批改'}]}, 'expected_version': version}
    result = rpc(directory, 'import_grading', arguments)
    if 'error' in result:
        assert result['error']['code'] == 'VERSION_CONFLICT'
        arguments['expected_version'] = read(directory, 'workspace_status')['version']
        read(directory, 'import_grading', arguments)
    expect(page.locator('#questionScore')).to_have_value('7')
    expect(page.locator('.review-feedback-preview')).to_have_text('MCP 导入批改')
    assert page.evaluate("window.paperdesk.load().formDrafts['grading:MCP-ATTEMPT:' + window.paperdesk.load().attempts.at(-1).questions[0].id]") is None
    page.screenshot(path=str(OUTPUT / 'native-grading.png'))


def verify_pause(page, directory, identifier):
    created = write(directory, 'create_paper', {'title': 'MCP 暂停保存', 'question_ids': [identifier], 'minutes': 60, 'sealed': False, 'strict': False})
    page.locator('[data-page="papers"]').click()
    page.locator(f'[data-a="startPaper:{created["paper_id"]}"]').click()
    page.locator('#fullToggle').uncheck()
    page.locator('#modalOK').click()
    page.locator('#answerEditor [data-mode="source"]').click()
    page.locator('#answerEditor .source').press_sequentially('MCP pause keeps my newest answer')
    identifier = page.evaluate('window.paperdesk.load().active.id')
    read(directory, 'set_exam_paused', {'attempt_id': identifier, 'paused': True})
    expect(page.locator('#pauseScreen')).to_be_visible()
    assert page.evaluate('window.paperdesk.load().active.answers[0]') == 'MCP pause keeps my newest answer'
    blocked = rpc(directory, 'get_question', {'question_id': 'STAT-001'})
    assert blocked['error']['code'] == 'EXAM_IN_PROGRESS'
    page.screenshot(path=str(OUTPUT / 'native-paused.png'))
    return identifier


def main():
    OUTPUT.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='pd-native-mcp-') as temporary:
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
        with (OUTPUT / 'native-mcp.log').open('w') as log, sync_playwright() as playwright:
            with desktop(playwright, directory, log) as page:
                errors = []
                page.on('pageerror', lambda error: errors.append(str(error)))
                identifier = verify_desktop_writes(page, directory)
                verify_grading(page, directory, identifier)
                active = verify_pause(page, directory, identifier)
                assert not errors, errors
            assert not (directory / 'profile/workspace/mcp-bridge.json').exists()
            with desktop(playwright, directory, log) as page:
                expect(page.locator('#pauseScreen')).to_be_visible()
                assert read(directory, 'workspace_status')['active']['paused']
                read(directory, 'set_exam_paused', {'attempt_id': active, 'paused': False})
                expect(page.locator('#answerEditor .source')).to_have_value('MCP pause keeps my newest answer')
                page.locator('[data-a="submitExam"]').click()
                page.locator('#modalOK').click()
                page.wait_for_function('window.paperdesk.load().active === null')
                assert read(directory, 'get_question', {'question_id': identifier})['question']['note'] == '桌面输入的笔记'
    print('PASS packaged native MCP sync, editing conflicts, grading drafts, answer flush, paused restart and resume')


if __name__ == '__main__':
    main()
