"""验证每日选题、设置、暂停回首页、跨天继续及评分错因联动。"""

from datetime import datetime, timezone
from pathlib import Path
import json
import os

from playwright.sync_api import expect, sync_playwright
from ui_papers import question, paper

PROJECT = Path(__file__).resolve().parents[1]
ENTRY = (PROJECT / 'src/renderer/index.html').as_uri()


def fixture():
    first = question('daily-a', '计算条件概率，并写明使用的条件。')
    first.update(title='条件概率的计算', folder='数学/概率', solution='先检查条件，再应用条件概率公式。')
    second = question('daily-b', '求随机变量的期望。')
    second.update(title='期望的计算', folder='数学/概率', solution='按定义计算。')
    review = question('review', '推导估计量的方差。')
    review.update(title='估计量的方差', folder='数学/统计', level=4, status='未掌握')
    mastered = question('mastered')
    mastered['status'] = '已掌握'
    return {
        'questions': [first, second, review, mastered],
        'papers': [paper('sealed', 'external', [question('hidden')])],
        'attempts': [], 'folders': ['数学/概率', '数学/统计'], 'settings': {}, 'active': None,
    }


def state(page):
    return page.evaluate("window.paperdesk ? window.paperdesk.load() : JSON.parse(localStorage.getItem('paperdesk-v1'))")


def today(page):
    return page.evaluate('PaperdeskDaily.localDate()')


def daily_record(page):
    return next(record for record in state(page)['dailyQuestions'] if record['date'] == today(page))


def select_scope(page, folder, level='all', mode='mixed'):
    page.locator('[data-daily-action="settings"]').click()
    page.locator('[data-picker="dailyFolder"] [data-picker-open]').click()
    page.locator(f'[data-picker="dailyFolder"] [data-picker-path="{folder}"]').click()
    page.locator('#dailyLevel').select_option(level)
    page.locator('#dailyMode').select_option(mode)


def verify_selection(page):
    expect(page.locator('.daily-card')).to_be_visible()
    original = daily_record(page)['questionId']
    assert original not in ['mastered', 'hidden']
    page.reload()
    assert daily_record(page)['questionId'] == original
    select_scope(page, '')
    expect(page.locator('[data-picker="dailyFolder"] [data-picker-label]')).to_have_text('全部题库')
    page.locator('#modalCancel').click()
    select_scope(page, '数学/概率', '3', 'new')
    page.evaluate('window.failDailySave = true')
    page.locator('#modalOK').click()
    expect(page.locator('.modal')).to_be_visible()
    assert state(page)['settings'].get('dailyQuestion') is None
    page.evaluate('window.failDailySave = false')
    page.locator('#modalOK').click()
    expect(page.locator('.modal')).to_have_count(0)
    assert daily_record(page)['questionId'] in ['daily-a', 'daily-b']
    original = daily_record(page)['questionId']
    page.locator('[data-daily-action="swap"]').click()
    assert daily_record(page)['questionId'] != original
    select_scope(page, '数学/统计', '4', 'review')
    page.locator('#modalOK').click()
    assert daily_record(page)['questionId'] == 'review'
    select_scope(page, '数学/概率', '5', 'new')
    page.locator('#modalOK').click()
    expect(page.locator('.daily-card')).to_contain_text('暂无可选题目')
    expect(page.locator('[data-daily-action="start"]')).to_be_disabled()
    select_scope(page, '数学/概率', '3', 'new')
    page.locator('#modalOK').click()


def start_and_pause(page, simulate_failure=True):
    record = daily_record(page)
    if simulate_failure:
        page.evaluate('window.failDailySave = true')
        page.locator('[data-daily-action="start"]').click()
        expect(page.locator('.daily-card')).to_be_visible()
        assert state(page)['active'] is None
        assert daily_record(page)['attemptId'] == ''
        page.evaluate('window.failDailySave = false')
    page.locator('[data-daily-action="start"]').click()
    expect(page.locator('#answerEditor')).to_be_visible()
    attempt = state(page)['active']
    assert attempt['dailyDate'] == record['date']
    assert daily_record(page)['attemptId'] == attempt['id']
    page.locator('#answerEditor [data-mode="source"]').click()
    page.locator('#answerEditor .source').fill('每日练习保留的答案 $x=1$')
    page.locator('[data-a="pauseExam"]').click()
    expect(page.locator('.daily-card')).to_contain_text('已暂停')
    expect(page.locator('[data-daily-action="swap"]')).to_have_count(0)
    expect(page.locator('[data-daily-action="settings"]')).to_be_disabled()
    assert page.locator('#navigationSidebar').evaluate('element => element.inert')
    return record, attempt['id']


def resume_and_grade(page, attempt_id, answer='每日练习保留的答案 $x=1$'):
    page.locator('[data-daily-action="resume"]').click()
    expect(page.locator('#answerEditor .source')).to_have_value(answer)
    page.locator('[data-a="submitExam"]').click()
    page.locator('#modalOK').click()
    expect(page.locator('.attempt-review')).to_be_visible()
    assert state(page)['active'] is None
    assert state(page)['attempts'][-1]['id'] == attempt_id
    page.locator('[data-review-outcome="partial"]').click()
    page.locator('[data-review-action="save"]').click()
    page.locator('[data-page="mistakes"]').click()
    attempt = next(attempt for attempt in state(page)['attempts'] if attempt['id'] == attempt_id)
    mistake_id = 'mistake:' + json.dumps([attempt_id, attempt['questions'][0]['id']], separators=(',', ':'))
    assert mistake_id in page.locator('.mistake-records .mistake-row').evaluate_all('rows => rows.map(row => row.dataset.mistakeRow)')
    page.locator('[data-page="home"]').click()


def start_makeup_and_pause(page, simulate_failure=True):
    current = daily_record(page)
    record = next(record for record in state(page)['dailyQuestions'] if record['date'] < today(page) and not record['attemptId'])
    page.locator('[data-daily-action="history"]').click()
    makeup = page.locator(f'[data-daily-open="{record["date"]}"]')
    expect(makeup).to_have_text('补做')
    if simulate_failure:
        page.evaluate('window.failDailySave = true')
        makeup.click()
        assert state(page)['active'] is None
        stored = next(item for item in state(page)['dailyQuestions'] if item['date'] == record['date'])
        assert stored == record
        assert daily_record(page) == current
        page.evaluate('window.failDailySave = false')
        page.locator('[data-daily-action="history"]').click()
    makeup.click()
    expect(page.locator('#answerEditor')).to_be_visible()
    attempt = state(page)['active']
    assert attempt['dailyDate'] == record['date']
    assert attempt['date'] == record['date']
    assert attempt['start'] > page.evaluate('date => Date.parse(date + "T23:59:59")', record['date'])
    stored = next(item for item in state(page)['dailyQuestions'] if item['date'] == record['date'])
    assert stored['attemptId'] == attempt['id']
    assert daily_record(page) == current
    page.locator('#answerEditor [data-mode="source"]').click()
    page.locator('#answerEditor .source').fill('往期补做保留的答案 $x=2$')
    page.locator('[data-a="pauseExam"]').click()
    expect(page.locator('.daily-card')).to_contain_text(record['date'])
    expect(page.locator('[data-daily-action="history"]')).to_be_disabled()
    return record, attempt['id'], current


def finish_makeup(page, record, attempt_id, current):
    expect(page.locator('.daily-card')).to_contain_text(record['date'])
    resume_and_grade(page, attempt_id, answer='往期补做保留的答案 $x=2$')
    assert daily_record(page) == current
    stored = next(item for item in state(page)['dailyQuestions'] if item['date'] == record['date'])
    assert stored['attemptId'] == attempt_id
    page.locator('[data-daily-action="history"]').click()
    expect(page.locator(f'[data-daily-open="{record["date"]}"]')).to_have_count(0)
    completed = page.locator(f'[data-daily-history="{attempt_id}"]')
    expect(completed.locator('..')).to_contain_text('已完成 · 5 / 10 分')
    page.screenshot(path='/private/tmp/paperdesk-daily-makeup-preview.png')
    completed.click()
    expect(page.locator('.review-electronic-answer')).to_contain_text('往期补做保留的答案')
    page.locator('[data-page="home"]').click()


def verify_missing_history_question(context):
    seed = fixture()
    seed['dailyQuestions'] = [{
        'date': '2026-12-01', 'questionId': 'removed', 'title': '已移出的往期题',
        'folder': '数学', 'level': 3, 'minutes': 10, 'attemptId': '',
    }]
    page = context.new_page()
    page.add_init_script("localStorage.setItem('paperdesk-v1', JSON.stringify(" + json.dumps(seed, ensure_ascii=False) + "))")
    page.goto(ENTRY)
    page.locator('[data-daily-action="history"]').click()
    expect(page.locator('[data-daily-open="2026-12-01"]')).to_be_disabled()
    expect(page.locator('.daily-history')).to_contain_text('题目已移出题库')
    assert state(page)['active'] is None
    page.close()


def verify_preview_setting(page):
    identifier = daily_record(page)['questionId']
    expect(page.locator('.daily-question')).to_be_visible()
    expect(page.locator('.home-statistics')).to_have_count(0)
    recent = page.locator('.sectiontitle').filter(has_text='最近试卷')
    heading_style = 'element => { const style = getComputedStyle(element); return [style.fontSize, style.fontWeight, style.color]; }'
    for heading in page.locator('.home-review .sectiontitle').all():
        assert heading.evaluate(heading_style) == recent.evaluate(heading_style)
        assert not heading.evaluate("element => Boolean(element.closest('.home-review-card'))")
    page.locator('[data-daily-action="settings"]').click()
    page.locator('#dailyShowQuestion').uncheck()
    page.locator('#modalOK').click()
    expect(page.locator('.daily-question')).to_have_count(0)
    assert daily_record(page)['questionId'] == identifier
    page.reload()
    expect(page.locator('.daily-question')).to_have_count(0)
    page.locator('[data-page="settings"]').click()
    expect(page.locator('#dailyShowQuestion')).not_to_be_checked()
    page.locator('#dailyShowQuestion').check()
    page.locator('[data-page="home"]').click()
    expect(page.locator('.daily-question')).to_be_visible()
    assert daily_record(page)['questionId'] == identifier


def verify_composite_preview(context):
    seed = fixture()
    composite = question('composite', '设 $X$ 为随机变量，已知 $P(X=1)=p$。')
    composite.update(title='随机变量的分布与期望', type='综合题', folder='数学/概率')
    first = question('part-a', '求 $P(X=0)$。')
    first.update(title='分布', type='单选题', options=['$p$', '$1-p$'], solution='不应显示的参考答案')
    second = question('part-b', '计算 $E[X]$，写出推导过程。')
    second.update(title='期望', solution='不应显示的题解')
    composite['subquestions'] = [first, second]
    seed['questions'] = [composite]
    page = context.new_page()
    page.add_init_script("localStorage.setItem('paperdesk-v1', JSON.stringify(" + json.dumps(seed, ensure_ascii=False) + "))")
    page.goto(ENTRY)
    expect(page.locator('.daily-part')).to_have_count(2)
    expect(page.locator('.daily-option')).to_have_count(2)
    expect(page.locator('.daily-question')).to_contain_text('写出推导过程')
    expect(page.locator('.daily-card')).not_to_contain_text('不应显示')
    page.screenshot(path='/private/tmp/paperdesk-daily-expanded-preview.png')
    page.locator('[data-theme-toggle]').click()
    page.screenshot(path='/private/tmp/paperdesk-daily-expanded-dark-preview.png')
    page.close()


def main():
    seed = json.dumps(fixture(), ensure_ascii=False)
    initializer = f"""(() => {{
        if (!localStorage.getItem('paperdesk-v1')) {{
            localStorage.setItem('paperdesk-v1', JSON.stringify({seed}));
        }}
        const write = Storage.prototype.setItem;
        Storage.prototype.setItem = function(key, value) {{
            if (key === 'paperdesk-v1' && window.failDailySave) throw Error('模拟每日记录保存失败');
            return write.call(this, key, value);
        }};
    }})();"""
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH', '/usr/bin/chromium'), headless=True)
        context = browser.new_context(viewport={'width': 1440, 'height': 980}, timezone_id='America/Los_Angeles')
        page = context.new_page()
        page.clock.install(time=datetime(2026, 12, 3, 20, tzinfo=timezone.utc))
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.add_init_script(initializer)
        page.goto(ENTRY)
        verify_selection(page)
        record, attempt_id = start_and_pause(page)
        page.clock.set_system_time(datetime(2026, 12, 4, 20, tzinfo=timezone.utc))
        page.reload()
        expect(page.locator('.daily-card')).to_contain_text(record['date'])
        assert len(state(page)['dailyQuestions']) == 1
        resume_and_grade(page, attempt_id)
        assert daily_record(page)['date'] == '2026-12-04'
        assert daily_record(page)['questionId'] != record['questionId']
        page.locator('[data-daily-action="history"]').click()
        expect(page.locator('.daily-history-row')).to_have_count(2)
        page.locator(f'[data-daily-history="{attempt_id}"]').click()
        expect(page.locator('.review-electronic-answer')).to_contain_text('每日练习保留的答案')
        page.locator('[data-page="home"]').click()
        page.clock.set_system_time(datetime(2026, 12, 5, 20, tzinfo=timezone.utc))
        page.clock.run_for(1100)
        expect(page.locator('.daily-card')).to_contain_text('2026-12-05')
        past, makeup_id, current = start_makeup_and_pause(page)
        page.reload()
        finish_makeup(page, past, makeup_id, current)
        verify_preview_setting(page)
        page.locator('[data-theme-toggle]').click()
        page.screenshot(path='/private/tmp/paperdesk-daily-preview.png')
        assert not errors, errors
        page.close()
        verify_composite_preview(context)
        verify_missing_history_question(context)
        browser.close()
    print('PASS daily selection, scope, failed saves, paused rollover, grading and mistake links')


if __name__ == '__main__':
    main()
