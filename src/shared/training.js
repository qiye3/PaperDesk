/* 训练规则在主进程和离线预览中共用。 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory(require('./daily-question.js'), require('./grading.js'), require('./tags.js'));
    } else {
        root.PaperdeskTraining = factory(root.PaperdeskDaily, root.PaperdeskGrading, root.PaperdeskTags);
    }
})(globalThis, (daily, grading, tags) => {
    const pressure = {宽松: 0.8, 标准: 1, 紧张: 1.5, 极限: 2};
    const topics = ['分数', '排列组合', '期望', '方差', '协方差'];

    function eligible(question, rules) {
        if (question.deletedAt || !(question.minutes > 0)) {
            return false;
        }
        if (rules.folder && question.folder !== rules.folder && !question.folder.startsWith(rules.folder + '/')) {
            return false;
        }
        if (rules.tag && !tags.matches(question, [rules.tag])) {
            return false;
        }
        const level = question.level <= 2 ? '基础' : '进阶';
        return !rules.level || (question.level >= 4 ? '困难' : level) === rules.level;
    }

    function draw(state, rules, random = Math.random) {
        const history = rules.strategy === '随机' ? null : daily.practiceHistory(state);
        const pool = state.questions.filter(question => eligible(question, rules)).map(question => {
            const previous = history && daily.latestPractice(question, history);
            const preferred = rules.strategy === '优先错题' ? previous?.wrong : !previous;
            return {question, rank: random() + (preferred ? 0 : 1)};
        });
        pool.sort((left, right) => left.rank - right.rank);
        const target = rules.minutes * pressure[rules.pressure];
        const questions = [];
        let minutes = 0;
        // 综合题整组入卷。超过预算时仅在更接近目标的情况下加入。
        const oversize = [];
        for (const {question} of pool) {
            const duration = Number(question.minutes);
            if (duration > target - minutes) {
                oversize.push(question);
                continue;
            }
            questions.push(question);
            minutes += duration;
        }
        const shortest = oversize.sort((left, right) => left.minutes - right.minutes)[0];
        if (shortest && (!questions.length || shortest.minutes < 2 * (target - minutes))) {
            questions.push(shortest);
            minutes += Number(shortest.minutes);
        }
        return {questions, minutes, target};
    }

    class ExpressionError extends Error {}

    function fraction(numerator, denominator) {
        if (denominator === 0n) {
            throw new ExpressionError('分母不能为零');
        }
        let divisor = numerator;
        let remainder = denominator;
        while (remainder) {
            [divisor, remainder] = [remainder, divisor % remainder];
        }
        if (denominator / divisor < 0n) {
            divisor = -divisor;
        }
        return [numerator / divisor, denominator / divisor];
    }

    function display([numerator, denominator]) {
        return denominator === 1n ? String(numerator) : numerator + '/' + denominator;
    }

    // 只解析数值、括号和四则运算，使用有理数避免浮点误判。
    function parseAnswer(input) {
        const source = input.trim().replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-');
        const tokens = source.match(/\d+(?:\.\d*)?|\.\d+|\S/g) || [];
        let cursor = 0;
        function factor() {
            const token = tokens[cursor++];
            if (token === '-' || token === '+') {
                const [value, scale] = factor();
                return [token === '-' ? -value : value, scale];
            }
            if (token === '(') {
                const result = expression();
                if (tokens[cursor++] !== ')') {
                    throw new ExpressionError('括号不匹配');
                }
                return result;
            }
            if (!token || !/\d/.test(token)) {
                throw new ExpressionError('请输入数值、分数或四则表达式');
            }
            const decimals = token.split('.')[1] || '';
            return fraction(BigInt(token.replace('.', '')), 10n ** BigInt(decimals.length));
        }
        function product() {
            let [value, scale] = factor();
            while (['*', '/'].includes(tokens[cursor])) {
                const multiply = tokens[cursor++] === '*';
                const [right, denominator] = factor();
                [value, scale] = multiply ? fraction(value * right, scale * denominator)
                    : fraction(value * denominator, scale * right);
            }
            return [value, scale];
        }
        function expression() {
            let [value, scale] = product();
            while (['+', '-'].includes(tokens[cursor])) {
                const sign = tokens[cursor++] === '+' ? 1n : -1n;
                const [right, denominator] = product();
                [value, scale] = fraction(value * denominator + sign * right * scale, scale * denominator);
            }
            return [value, scale];
        }
        if (source.length > 128) {
            throw new ExpressionError('表达式过长');
        }
        const result = expression();
        if (cursor !== tokens.length) {
            throw new ExpressionError('表达式格式错误');
        }
        return display(result);
    }

    function problem(topic, integer) {
        const first = integer(2, 9);
        const second = integer(2, 9);
        const coefficient = integer(2, 5);
        switch (topic) {
            case '分数': {
                const left = integer(1, first - 1);
                const right = integer(1, second - 1);
                return [`\\frac{${left}}{${first}} + \\frac{${right}}{${second}}`, left + '/' + first + '+' + right + '/' + second];
            }
            case '排列组合': {
                const count = integer(2, 4);
                const size = count + first;
                let ways = 1;
                for (let index = 1; index <= count; index++) {
                    ways = ways * (size - index + 1) / index;
                }
                const permutation = integer(0, 1);
                if (permutation) {
                    for (let index = 2; index <= count; index++) {
                        ways *= index;
                    }
                }
                return [permutation ? `A_{${size}}^{${count}}` : `\\binom{${size}}{${count}}`, String(ways)];
            }
            case '期望':
                return [`E(X)=${first},\\quad E(${coefficient}X-${second})=?`, String(coefficient * first - second)];
            case '方差':
                return [`Var(X)=${first},\\quad Var(${coefficient}X+${second})=?`, String(coefficient ** 2 * first)];
            case '协方差': {
                const covariance = integer(-2, 2);
                return [`Var(X)=${first},\\ Var(Y)=${second},\\ Cov(X,Y)=${covariance},\\quad Var(X+Y)=?`,
                    String(first + second + 2 * covariance)];
            }
            default:
                throw Error('未知计算专题');
        }
    }

    function calculation(rules, index) {
        // 两端按种子和题号生成相同题目，保存增量无需携带答案或题干。
        let seed = (rules.seed + Math.imul(index, 2654435761)) >>> 0;
        function integer(min, max) {
            seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
            return min + Math.floor(seed / 4294967296 * (max - min + 1));
        }
        const title = rules.topic || topics[integer(0, topics.length - 1)];
        const [formula, answer] = problem(title, integer);
        return {
            id: 'calc-' + rules.seed + '-' + index, number: String(index + 1),
            title, stem: '$' + formula + '$', solution: parseAnswer(answer), type: '填空题',
            score: 1, level: 1, minutes: 1, folder: '计算速练', tags: [title], source: '计算速练 v1',
        };
    }

    function appendCalculation(attempt) {
        attempt.questions.push(calculation(attempt.training, attempt.questions.length));
        attempt.answers.push('');
        attempt.times.push(0);
        attempt.marks.push(false);
        attempt.modes.push('electronic');
        attempt.drafts.push('');
        attempt.attachments.push([]);
    }

    function gradeCalculations(attempt) {
        if (attempt.training?.kind !== 'calc') {
            return;
        }
        // 倒计时结束时尚未动笔的新题不计入分母，主动跳过的题保留。
        if (attempt.questions.length > 1 && !attempt.answers.at(-1).trim() && !attempt.marks.at(-1) && !attempt.drafts.at(-1)) {
            for (const field of ['questions', 'answers', 'times', 'marks', 'modes', 'drafts', 'attachments']) {
                attempt[field].pop();
            }
            attempt.index = Math.min(attempt.index, attempt.questions.length - 1);
        }

        for (const [index, question] of attempt.questions.entries()) {
            const input = attempt.answers[index].trim();
            let correct = false;
            if (input) {
                try {
                    correct = parseAnswer(input) === question.solution;
                } catch (error) {
                    if (error instanceof ExpressionError) {
                        continue;
                    }
                    throw error;
                }
            }
            const comment = (input ? '' : '未答。') + '参考答案为 ' + question.solution;
            grading.setQuestionGrade(attempt, question.id, Number(correct), comment);
        }
    }

    return {ExpressionError, pressure, topics, draw, parseAnswer, calculation, appendCalculation, gradeCalculations};
});
