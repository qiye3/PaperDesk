/* 桌面导出与 MCP 共用同一份作答 Markdown，包含选项、成绩、附件索引与考试事件。 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory(require('./grading.js'));
    } else {
        root.PaperdeskSubmission = factory(root.PaperdeskGrading);
    }
})(globalThis, grading => {
    function fmtTime(seconds) {
        const value = Math.max(0, Math.floor(seconds));
        return [Math.floor(value / 3600), Math.floor(value % 3600 / 60), value % 60]
            .map(part => String(part).padStart(2, '0')).join(':');
    }
    function mins(seconds) {
        return Math.floor(seconds / 60) + '分' + String(Math.floor(seconds % 60)).padStart(2, '0') + '秒';
    }
    function markdown(attempt) {
        const result = grading.summary(attempt);
        let markdown = `# ${attempt.title}\n\n- 作答 ID：${attempt.id}\n- 日期：${attempt.date}\n- 模式：${attempt.practice ? '自由练习' : '正式考试'}\n- 总耗时：${fmtTime(attempt.elapsed)}\n- 考试事件：${attempt.events.length} 次\n`;
        if (result.gradedCount || result.legacyOnly) {
            markdown += `- ${result.complete ? '总分' : '当前得分'}：${result.score} / ${result.total}\n- 已批题目：${result.gradedCount} / ${result.count}\n`;
        }
        for (const [index, question] of attempt.questions.entries()) {
            markdown += `\n## 第 ${question.number || index + 1} 题：${question.title}\n\n分值：${question.score}；耗时：${mins(attempt.times[index] || 0)}；作答方式：${attempt.modes[index]}\n\n### 题干\n\n${question.stem}\n\n`;
            markdown += (question.options || []).map((option, number) => String.fromCharCode(65 + number) + '. ' + option).join('\n');
            markdown += `\n\n### 我的答案\n\n${attempt.answers[index] || '（无电子答案）'}\n\n`;
            for (const file of attempt.attachments?.[index] || []) {
                markdown += `附件：${file.name}\n\n`;
            }
            const grade = attempt.questionGrades?.[question.id];
            if (grade) {
                const outcome = grading.outcome(grade.score, question.score);
                markdown += `### 本题批改\n\n本题判定：${grading.outcomeLabels[outcome]}\n\n本题得分：${grade.score ?? '待批'} / ${question.score}\n\n${grade.comment}\n\n`;
            }
            const correction = (attempt.corrections || []).find(record => record.questionId === question.id);
            if (correction) {
                markdown += `### 我的订正\n\n${correction.completed ? '已完成订正' : '订正中'}\n\n${correction.content}\n\n`;
            }
        }
        if (attempt.report) {
            markdown += '\n## 整卷批改\n\n' + attempt.report + '\n';
        }
        if (attempt.sectionHistory?.length) {
            markdown += '\n## 分区计时记录\n\n' + attempt.sectionHistory.map(section => `- ${section.name}：${mins((section.finish - section.start - (section.pausedMilliseconds || 0)) / 1000)}（${section.reason}）`).join('\n') + '\n';
        }
        if (attempt.events.length) {
            markdown += '\n## 考试事件\n\n' + attempt.events.map(event => `- ${event.time} ${event.type}`).join('\n');
        }
        return markdown;
    }
    return {markdown};
});
