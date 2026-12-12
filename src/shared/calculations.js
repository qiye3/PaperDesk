/* 计算速练使用精确数值答案。每个模板返回题干、可精确求值的算式和复盘提示。 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.PaperdeskCalculations = factory();
    }
})(globalThis, () => {
    const tex = String.raw;
    const levels = ['基础', '进阶', '困难'];
    const basicHints = {
        分数: '通分后相加，最后约分。',
        排列组合: '排列需要区分顺序，组合还要除以所选元素个数的阶乘。',
        期望: '利用期望的线性性质，常数项直接保留。',
        方差: '平移不改变方差，放缩系数需要平方。',
        协方差: '两变量之和的方差等于各自的方差之和加两倍协方差。',
    };
    const topics = ['分数', '排列组合', '期望', '方差', '协方差', '矩阵', '积分', '求导', '极限', '数列与级数', '概率'];

    function basic(topic, integer) {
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

    function matrix(tier, variant, a, b, c, d) {
        const A = tex`\begin{pmatrix}${a} & ${b} \\ ${c} & ${d}\end{pmatrix}`;
        const det = a * d - b * c;
        const trace = a + d;
        if (tier === 0) {
            return [
                [tex`A=${A},\quad \det A=?`, det, '主对角线乘积减去副对角线乘积。'],
                [tex`A=${A},\quad (A^2)_{12}=?`, b * trace, '将第一行与第二列做内积。'],
                [tex`A=${A},\quad (A^{\mathsf T}A)_{22}=?`, b*b + d*d, '取第二列向量的平方范数。'],
            ][variant];
        }
        if (tier === 1) {
            // 右下角取 bc + 1，保证逆矩阵存在。
            const h = b * c + 1;
            return [
                [tex`A=\begin{pmatrix}${a}&${b}\\${c}&${h}\end{pmatrix},\quad (A^{-1})_{12}=?`,
                    -b + '/' + (a*h - b*c), '逆矩阵的右上角元素等于原右上角元素取负后除以行列式。'],
                [tex`A=${A},\quad \operatorname{tr}(A^2)=?`, a*a + d*d + 2*b*c, '平方矩阵后将两个对角元相加。'],
                [tex`\det\begin{pmatrix}${a} & 1 & 0 \\ ${b} & ${c} & 1 \\ 1 & 0 & ${d}\end{pmatrix}=?`,
                    a*c*d - b*d + 1, '沿第一行展开，注意第二项的负号。'],
            ][variant];
        }
        return [
            [tex`A=${A},\quad \operatorname{tr}(A^3)=?`, trace**3 - 3*det*trace,
                tex`二阶矩阵满足 $\operatorname{tr}(A^3)=(\operatorname{tr}A)^3-3\det(A)\operatorname{tr}A$。`],
            [tex`A=${A},\quad \det(A^2+I_2)=?`, det**2 + trace**2 - 2*det + 1,
                tex`用 $\det(I_2+B)=1+\operatorname{tr}B+\det B$，令 $B=A^2$。`],
            [tex`A=${A},\quad (A^4)_{12}=?`, b*trace*(trace**2 - 2*det),
                tex`令 $B=A^2$，则 $(B^2)_{12}=B_{12}\operatorname{tr}B$。`],
        ][variant];
    }

    function integral(tier, variant, a, b, c) {
        if (tier === 0) {
            return [
                [tex`\int_0^1 (${a}x^{${b}}+${c})\,dx`, a + '/' + (b+1) + '+' + c, '逐项用幂函数积分公式，再代入上下限。'],
                [tex`\int_{-1}^1 (${a}x^3+${b}x^2)\,dx`, 2*b + '/3', '对称区间上的奇函数积分为零。'],
                [tex`\int_0^{\pi/${a}} \sin(${a}x)\,dx`, '2/' + a, '令 u=ax，换元后积分区间为 0 到 π。'],
            ][variant];
        }
        if (tier === 1) {
            return [
                [tex`\int_0^1 ${a}x(1+x^2)^{${b}}\,dx`, a*(2**(b+1)-1) + '/' + (2*(b+1)), '令 u=1+x²，注意换元系数和上下限。'],
                [tex`\int_0^{\ln ${b}} ${a}e^{2x}\,dx`, a*(b*b-1) + '/2', '先对指数函数积分，再利用指数和对数互逆。'],
                [tex`\int_0^{${a+b}} |x-${a}|\,dx`, (a*a+b*b) + '/2', '在绝对值内为零的位置分段，求两块三角形面积之和。'],
            ][variant];
        }
        return [
            [tex`\int_0^1 x^{${a}}(\ln x)^2\,dx`, '2/' + (a+1)**3,
                tex`对 $\int_0^1 x^t\,dx=1/(t+1)$ 关于参数求两次导数。`],
            [tex`\int_0^1 x^{${a}}(1-x)^2\,dx`, '2/' + ((a+1)*(a+2)*(a+3)), '展开平方后逐项积分、通分，也可以使用 Beta 积分。'],
            [tex`\int_0^{+\infty} x^2 e^{-${b}x}\,dx`, '2/' + b**3, '分部积分两次，每次将多项式次数降低一次。'],
        ][variant];
    }

    function derivative(tier, variant, a, b, c) {
        if (tier === 0) {
            return [
                [tex`f(x)=${a}x^3-${b}x,\quad f'(${c})=?`, 3*a*c*c-b, '先用幂函数求导公式，再代入指定点。'],
                [tex`f(x)=\ln(${a}x+${b}),\quad f'(1)=?`, a+'/'+(a+b), '复合对数函数求导，分子为内层函数的导数。'],
                [tex`f(x)=e^{${a}x}+\sin(${b}x),\quad f'(0)=?`, a+b, '逐项应用链式法则，注意内层系数。'],
            ][variant];
        }
        if (tier === 1) {
            return [
                [tex`f(x)=\frac{x^2+${a}}{${b}x+1},\quad f'(1)=?`, (2*(b+1)-b*(1+a))+'/'+(b+1)**2, '用商法则，分母需要平方。'],
                [tex`f(x)=(x+${a})e^{${b}x},\quad f''(0)=?`, 2*b+a*b*b, '乘积二阶导数的交叉项系数为 2。'],
                [tex`f(x)=\sin(${a}x^2+${b}x),\quad f''(0)=?`, 2*a, '链式法则连续求导，代入零时含正弦的项消失。'],
            ][variant];
        }
        return [
            [tex`f(x)=e^{${a}x}\cos(${b}x),\quad f^{(3)}(0)=?`, a**3-3*a*b*b, '用莱布尼茨公式，或将三次项系数乘以 6。'],
            [tex`f(x)=\ln(1+${a}x+${b}x^2),\quad f^{(3)}(0)=?`, 2*a**3-6*a*b, '将对数展开到三次，三次项系数乘以 6。'],
            [tex`f(x)=(1+${a}x)^{${b}x},\quad f''(0)=?`, 2*a*b, '先取对数。指数从二次项开始，二次项系数就是两个参数的乘积。'],
        ][variant];
    }

    function limit(tier, variant, a, b, c) {
        if (tier === 0) {
            return [
                [tex`\lim_{x\to 0}\frac{\sin(${a}x)}{${b}x}`, a+'/'+b, '用正弦函数在零点的一阶等价无穷小。'],
                [tex`\lim_{x\to+\infty}\frac{${a}x^2+${b}}{${c}x^2+x}`, a+'/'+c, '分子分母同时除以 x²。'],
                [tex`\lim_{x\to ${a}}\frac{x^2-${a*a}}{x-${a}}`, 2*a, '用平方差公式约去公因式。'],
            ][variant];
        }
        if (tier === 1) {
            return [
                [tex`\lim_{x\to 0}\frac{1-\cos(${a}x)}{${b}x^2}`, a*a+'/'+(2*b), '将余弦展开至二阶。'],
                [tex`\lim_{x\to+\infty}(\sqrt{x^2+${a}x+${b}}-x)`, a+'/2', '乘以共轭式，再同除以 x。'],
                [tex`\lim_{x\to 0}\frac{e^{${a}x}-1-${a}x}{${b}x^2}`, a*a+'/'+(2*b), '常数和一次项抵消，保留指数展开的二次项。'],
            ][variant];
        }
        return [
            [tex`\lim_{x\to 0}\frac{\tan(${a}x)-\sin(${a}x)}{${b}x^3}`, a**3+'/'+(2*b), '提取正弦，再用 1 减余弦的二阶等价式。'],
            [tex`\lim_{x\to 0}\frac{\ln(1+${a}x)-${a}x+${a*a/2}x^2}{${b}x^3}`, a**3+'/'+(3*b), '对数展开到三阶，前两阶恰好抵消。'],
            [tex`\lim_{x\to 0}\frac{(1+${a}x)^{${b}/x}e^{-${a*b}}-1}{x}`, -a*a*b+'/2', '将幂写成指数形式，对指数中的对数展开到二阶。'],
        ][variant];
    }

    const advanced = {矩阵: matrix, 积分: integral, 求导: derivative, 极限: limit};

    function general(topic, tier, a, b, c) {
        switch (topic) {
            case '数列与级数':
                return [
                    [tex`\sum_{k=1}^{${a+b}} (${c}k+1)`, c*(a+b)*(a+b+1)/2+a+b, '把线性项与常数项分开求和。'],
                    [tex`\sum_{k=1}^{${a*b}} \frac{1}{k(k+1)}`, a*b+'/'+(a*b+1), '裂项成相邻两个倒数之差，中间项相消。'],
                    [tex`\sum_{k=1}^{\infty} \frac{${a}k^2}{${b}^k}`, a*b*(b+1)+'/'+(b-1)**3,
                        tex`从几何级数出发，连续两次作用算子 $x\frac{d}{dx}$，再代入 $x=1/${b}$。`],
                ][tier];
            case '概率': {
                const n = a+b;
                return [
                    [tex`\text{袋中红球 ${a} 个，白球 ${b} 个，任取一个，求红球概率。}`, a+'/'+n, '用红球个数除以球的总数。'],
                    [tex`\text{红球 ${a} 个，白球 ${b} 个，不放回抽两次，求恰好一红的概率。}`, 2*a*b+'/'+(n*(n-1)), '红白和白红是两个互斥的顺序。'],
                    [tex`P(A)=\frac{1}{${a}},\ P(B\mid A)=\frac{1}{${b}},\ P(B\mid A^c)=\frac{1}{${c}},\quad P(A\mid B)=?`,
                        c+'/'+(c+(a-1)*b), '先用全概率公式求 B 的概率，再用贝叶斯公式。'],
                ][tier];
            }
            case '分数':
                return tier === 1
                    ? [tex`\left(\frac{${a}}{${b}}-\frac{1}{${c}}\right)\div\frac{${b}}{${a}}`, a*(a*c-b)+'/'+(b*b*c), '先通分，再乘除数的倒数。']
                    : [tex`\frac{1}{${a}+\frac{1}{${b}+\frac{1}{${c}}}}`, (b*c+1)+'/'+(a*(b*c+1)+c), '从最内层向外逐级取倒数。'];
            case '排列组合': {
                const n = a + b + c - 2;
                return tier === 1
                    ? [tex`\binom{${n}}{2}\binom{${n-2}}{2}`, n*(n-1)*(n-2)*(n-3)/4, '两次分别使用组合数公式，再相乘。']
                    : [tex`\text{从 ${n} 个不同的人中选出两组，每组 2 人，组间无序，共多少种？}`,
                        n*(n-1)*(n-2)*(n-3)/8, '依次选两组后，除以交换两组的重复计数 2。'];
            }
            case '期望':
                return tier === 1
                    ? [tex`E(X)=${a},\ \operatorname{Var}(X)=${b},\quad E(X^2)=?`, a*a+b, '二阶原点矩等于方差加均值的平方。']
                    : [tex`X\sim\operatorname{Bin}(${a+b},1/${c}),\quad E[X(X-1)]=?`, (a+b)*(a+b-1)+'/'+(c*c), '将试验成功的有序对计数，再取期望。'];
            case '方差':
                return tier === 1
                    ? [tex`X\sim\operatorname{Bin}(${a+b},1/${c}),\quad \operatorname{Var}(X)=?`, (a+b)*(c-1)+'/'+(c*c), '二项分布的方差为 np(1−p)。']
                    : [tex`X\sim U(0,${a}),\quad \operatorname{Var}(${b}X^2)=?`, 4*b*b*a**4+'/45', '用均匀分布四阶矩减二阶矩的平方，再乘系数的平方。'];
            case '协方差':
                return tier === 1
                    ? [tex`\operatorname{Cov}(X,Y)=${a},\quad \operatorname{Cov}(${b}X+1,1-${c}Y)=?`, -a*b*c, '协方差对两边分别线性，平移不改变结果。']
                    : [tex`\operatorname{Var}X=${a},\ \operatorname{Var}Y=${b},\ \operatorname{Cov}(X,Y)=1,\quad \operatorname{Cov}(${c}X+Y,X-2Y)=?`,
                        c*a-2*c+1-2*b, '按双线性展开成四项，注意交叉项系数和符号。'];
            default:
                throw Error('未知计算专题');
        }
    }

    // 题号独立寻址，不依赖已生成的题目。每轮混合练习遍历所有专题。
    function generate(rules, index, integer) {
        const offset = rules.seed >>> 0;
        const topic = rules.topic || topics[(offset + index * 7) % topics.length];
        const tier = rules.difficulty ? levels.indexOf(rules.difficulty) : [0, 1, 1, 2][index % 4];
        if (tier < 0 || !topics.includes(topic)) {
            throw Error('未知计算难度或专题');
        }
        let item;
        if (tier === 0 && Object.hasOwn(basicHints, topic)) {
            item = [...basic(topic, integer), basicHints[topic]];
        } else {
            const parameters = [integer(2, 7), integer(2, 6), integer(2, 5), integer(2, 7)];
            if (Object.hasOwn(advanced, topic)) {
                const variant = (offset + index) % 3;
                item = advanced[topic](tier, variant, ...parameters);
            } else {
                item = general(topic, tier, ...parameters);
            }
        }
        const [formula, answer, explain] = item;
        return {
            topic, formula, answer: String(answer), explain,
            level: [1, 3, 4][tier], minutes: tier + 1, difficulty: levels[tier],
        };
    }

    return {topics, levels, generate};
});
