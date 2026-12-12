"""验证暂停遮罩、冻结计时、重启恢复、保存失败与继续作答。"""

from pathlib import Path
import os

from playwright.sync_api import expect, sync_playwright

PROJECT = Path(__file__).resolve().parents[1]
ENTRY = (PROJECT / 'src/renderer/index.html').as_uri()
OUTPUT = PROJECT / 'dist/pause-review'


def active(page):
    return page.evaluate("JSON.parse(localStorage.getItem('paperdesk-v1')).active")


def verify_pause(page, practice):
    page.clock.install()
    page.goto(ENTRY)
    page.locator('[data-page="library"]').click()
    if practice:
        page.locator('[data-a="practiceOne"]').click()
    else:
        page.locator('[data-page="papers"]').click()
        page.locator('[data-a^="startPaper:"]').first.click()
        page.locator('#fullToggle').uncheck()
        page.locator('#modalOK').click()
    page.locator('#answerEditor [data-mode="source"]').click()
    page.locator('#answerEditor .source').fill('暂停前已保存的答案')
    page.clock.fast_forward(5000)
    page.locator('[data-a="pauseExam"]').click()
    expect(page.locator('#pauseScreen')).to_be_visible()
    expect(page.locator('.examquestion, .examanswer, .ansnum, textarea')).to_have_count(0)
    frozen = active(page)
    timer = page.locator('#examTimer').inner_text()
    page.clock.fast_forward(9000000)
    expect(page.locator('#examTimer')).to_have_text(timer)
    assert active(page)['times'] == frozen['times']
    page.keyboard.press('Alt+ArrowRight')
    assert active(page)['index'] == frozen['index']
    page.reload()
    expect(page.locator('#pauseScreen')).to_be_visible()
    expect(page.locator('#examTimer')).to_have_text(timer)
    assert active(page)['pausedAt'] == frozen['pausedAt']
    OUTPUT.mkdir(parents=True, exist_ok=True)
    page.screenshot(path=str(OUTPUT / ('practice-paused.png' if practice else 'exam-paused.png')))
    page.locator('[data-a="resumeExam"]').click()
    expect(page.locator('.examquestion')).to_be_visible()
    resumed = active(page)
    assert resumed['pausedMilliseconds'] >= 9000000
    if not practice:
        assert resumed['deadline'] - frozen['deadline'] == resumed['pausedMilliseconds']
    page.locator('#answerEditor [data-mode="source"]').click()
    expect(page.locator('#answerEditor .source')).to_have_value('暂停前已保存的答案')
    page.locator('#answerEditor .source').fill('继续作答后的答案')
    page.locator('[data-a="submitExam"]').click()
    page.locator('#modalOK').click()
    record = page.evaluate("JSON.parse(localStorage.getItem('paperdesk-v1')).attempts.at(-1)")
    assert record['answers'][0] == '继续作答后的答案'
    assert record['elapsed'] < 30
    assert [event['type'] for event in record['events'] if event['type'] in ['暂停考试', '继续考试']] == ['暂停考试', '继续考试']


def verify_failed_pause(page):
    page.goto(ENTRY)
    page.locator('[data-page="library"]').click()
    page.locator('[data-a="practiceOne"]').click()
    page.evaluate('''() => {
        const original = Storage.prototype.setItem;
        window.failPause = true;
        Storage.prototype.setItem = function(key, value) {
            if (key === 'paperdesk-v1' && window.failPause) throw Error('模拟暂停保存失败');
            return original.call(this, key, value);
        };
    }''')
    page.locator('[data-a="pauseExam"]').click()
    expect(page.locator('#toast')).to_contain_text('保存失败')
    expect(page.locator('#pauseScreen')).to_have_count(0)
    expect(page.locator('.examquestion')).to_be_visible()
    page.evaluate('window.failPause = false')
    page.locator('[data-a="pauseExam"]').click()
    expect(page.locator('#pauseScreen')).to_be_visible()


def main():
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH', '/usr/bin/chromium'), headless=True)
        for practice in [True, False]:
            page = browser.new_page(viewport={'width': 1440, 'height': 900})
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            verify_pause(page, practice)
            assert not errors, errors
            page.context.close()
        page = browser.new_page()
        verify_failed_pause(page)
        browser.close()
    print('PASS practice and timed pause, frozen clock, hidden answers, reload, resume and failed-save retry')


if __name__ == '__main__':
    main()
