/* 编号用于跨试卷统计，已发布编号只增不复用。 */
(function (root) {
    const abilities = {
        A01: '知识掌握', A02: '信息理解', A03: '抽象建模', A04: '思路策略',
        A05: '逻辑推理', A06: '数学推导', A07: '计算执行', A08: '严谨检验',
    };
    const causes = {
        K01: '必要知识缺失', K02: '记忆错误', K03: '概念混淆', K04: '适用条件不清',
        K05: '概念解释困难', K06: '知识迁移困难',
        R01: '目标误读', R02: '条件遗漏', R03: '条件理解错误', R04: '隐含约束遗漏',
        R05: '题意转译错误', R06: '符号对象混淆',
        M01: '变量定义错误', M02: '状态设计不当', M03: '样本空间错误', M04: '分类遗漏或重叠',
        M05: '条件关系错误', M06: '独立性假设错误', M07: '数学关系错误', M08: '边界设置错误',
        M09: '额外假设', M10: '模型不适用', M11: '方案违反约束',
        S01: '未找到切入点', S02: '未识别关键结构', S03: '方法不适用', S04: '路径过于复杂',
        S05: '缺少关键转化', S06: '问题拆解困难', S07: '重复无效尝试', S08: '方法迁移失败',
        D01: '逻辑推断错误', D02: '论证缺口', D03: '方程求解中断', D04: '非等价变换',
        D05: '归纳错误', D06: '运算交换条件错误', D07: '特例推广错误', D08: '结论解释错误',
        C00: '运算结果错误，过程未知', C01: '算术错误', C02: '代数错误', C03: '符号错误',
        C04: '微积分运算错误', C05: '计数运算错误', C06: '精度错误', C07: '抄写代入错误',
        V01: '遗漏特殊情况', V02: '缺必要说明', V03: '遗漏初始条件', V04: '结果违反约束',
        V05: '未完成收尾', V06: '表述不清', V07: '未回应最终问题',
        T01: '畏难跳过', T02: '过早放弃', T03: '单题投入过多', T04: '时间耗尽',
        T05: '顺序不合理', T06: '切换方法过迟', T07: '未回收跳题', T08: '检查时间不足',
        P01: '语法或接口错误', P02: '数据结构选择错误', P03: '算法设计错误', P04: '复杂度判断错误',
        P05: '维度或索引错误', P06: '状态更新错误', P07: '计算图理解错误', P08: '验证设计错误',
        P09: '边界输入错误', P10: '实现偏离思路',
    };
    const methods = {
        MAT001: '对称性', MAT002: '不变量', MAT003: '逆向思考', MAT004: '构造法',
        MAT005: '极端情况', MAT006: '等价转化', MAT007: '反证法', MAT008: '数学归纳',
        MAT009: '递推', MAT010: '因式分解', MAT011: '换元', MAT012: '分部积分',
        MAT013: '特例检验', MAT014: '矩阵分解', MAT015: '约束优化', MAT016: '边界检查',
        PRO001: '条件化', PRO002: '全期望', PRO003: '状态递推', PRO004: '指示变量',
        PRO005: '补事件', PRO006: '全概率', PRO007: '贝叶斯公式', PRO008: '独立性分解',
        PRO009: '边际化', PRO010: '概率固定点', PRO011: '分布函数法', PRO012: '期望线性性',
        COM001: '抽屉原理', COM002: '容斥原理', COM003: '分类计数', COM004: '组合编码',
        STA001: '极大似然', STA002: '矩估计', STA003: '假设检验', STA004: '最小二乘',
        ALG001: '动态规划', ALG002: '贪心', ALG003: '二分查找', ALG004: '双指针',
        ALG005: '图遍历', ALG006: '哈希查找', ALG007: '滑动窗口', ALG008: '复杂度分析',
        ML001: '交叉验证', ML002: '反向传播', ML003: '正则化', ML004: '时间切分',
    };
    const stages = {
        READ: '理解目标', DEFINE: '定义对象', STRATEGY: '选择方法', MODEL: '建立模型',
        CASES: '分类讨论', LOGIC: '逻辑论证', DERIVE: '推导求解', COMPUTE: '计算执行',
        VERIFY: '检验约束', CONCLUDE: '结论表达', DESIGN: '设计算法', IMPLEMENT: '代码实现',
        TRACE: '代码跟踪', TEST: '边界测试', COST: '复杂度分析',
    };
    const outcomes = {
        correct: '正确', partial: '部分正确', incorrect: '错误', incomplete: '未完成',
        blocked: '前序阻断', unobserved: '未观测', not_applicable: '不适用',
    };
    const usage = {used: '正确使用', attempted: '已尝试', misused: '误用', omitted: '遗漏', unknown: '未观测'};
    const roles = {primary: '主因', secondary: '次因', consequence: '连带'};
    const confidence = {high: '高', medium: '中', low: '低'};
    // 模板只描述常见路径，替代解法按实际步骤评价。
    const templates = {
        概率建模: ['READ', 'DEFINE', 'STRATEGY', 'MODEL', 'DERIVE', 'VERIFY', 'CONCLUDE'],
        构造证明: ['READ', 'CASES', 'MODEL', 'LOGIC', 'VERIFY', 'CONCLUDE'],
        计算: ['DEFINE', 'DERIVE', 'COMPUTE', 'VERIFY'],
        代码阅读: ['READ', 'TRACE', 'LOGIC', 'CONCLUDE'],
        编程题: ['READ', 'DESIGN', 'IMPLEMENT', 'TEST', 'COST'],
        仅有选项或结果: ['CONCLUDE'],
    };
    const dictionary = {version: 1, templates, abilities, causes, methods, stages, outcomes, usage, roles, confidence};
    if (typeof module === 'object' && module.exports) {
        module.exports = dictionary;
    } else {
        root.PaperdeskLearningDictionary = dictionary;
    }
})(globalThis);
