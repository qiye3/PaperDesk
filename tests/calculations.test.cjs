const assert = require('node:assert/strict');
const test = require('node:test');
const bank = require('../src/shared/calculations.js');
const training = require('../src/shared/training.js');

test('固定参数逐一核对四个数学专题的答案', () => {
    // 固定 a=2, b=3, c=4, d=5，覆盖每个难度的全部三类题。
    const expected = {
        矩阵: ['-2', '21', '34', '-3/14', '53', '26', '385', '58', '1113'],
        积分: ['9/2', '2', '1', '15/4', '8', '13/2', '2/27', '1/30', '2/27'],
        求导: ['93', '2/5', '5', '-1/16', '24', '4', '-46', '-20', '12'],
        极限: ['2/3', '1/2', '4', '2/3', '1', '2/3', '4/3', '8/9', '-6'],
    };
    for (const [topic, answers] of Object.entries(expected)) {
        for (const [i, answer] of answers.entries()) {
            const values = [2, 3, 4, 5];
            const rules = {topic, seed: 0, difficulty: bank.levels[Math.floor(i / 3)]};
            const item = bank.generate(rules, i, () => values.shift());
            assert.equal(training.parseAnswer(item.answer), answer, item.formula);
        }
    }
});

test('新旧专题每档均可生成、解析、复现和精确判分', () => {
    for (const topic of bank.topics) {
        for (const difficulty of bank.levels) {
            const rules = {topic, difficulty, seed: 4294967295, kind: 'calc'};
            for (let index = 0; index < 24; index++) {
                const q = training.calculation(rules, index);
                assert.deepEqual(training.calculation(rules, index), q);
                assert.equal(q.title, topic);
                assert.ok(q.explain && q.tags.includes(difficulty));
                assert.doesNotMatch(q.stem, /undefined|NaN|Infinity/);
                const attempt = {training: rules, questions: [q], answers: ['(' + q.solution + ')*2/2']};
                training.gradeCalculations(attempt);
                assert.equal(attempt.grade.score, 1);
            }
        }
    }
});

test('混合场次轮换全部专题，难度循序变化', () => {
    const rules = {seed: 1024};
    const round = bank.topics.map((_, i) => training.calculation(rules, i));
    assert.deepEqual(new Set(round.map(q => q.title)), new Set(bank.topics));
    assert.deepEqual(round.slice(0, 4).map(q => q.level), [1, 3, 3, 4]);
});
