# Paperdesk V3 文件协议（兼容 schema_version 2）

所有清单为 UTF-8 JSON，正文为 Markdown，行内数学公式用 `$...$`，独立公式用 `$$...$$`。正式周测只发送试卷包，考后另给题解包。文件名使用描述性名称加 `_vN`，文件名版本与清单 `schema_version` 分离。

## 1. 文件包类型

| 类型 | 文件名示例 | 根清单 | 作用 |
|---|---|---|---|
| 题库 | `probability_questions_v2.zip` | `bank.json` | 导入/导出题目与答案、题解 |
| 试卷 | `qr_week02_exam_v2.zip` | `paper.json` | 封存导入、限时考试；建议不含答案 |
| 题解 | `qr_week02_solution_v2.zip` | `solution.json` | 考后与某次历史作答关联 |
| 作答 | `qr_week02_submission_v2.zip` | `submission.json`、`submission.md` | 导出给 ChatGPT 批改 |

ZIP 支持存储/deflate，单文件解压大小上限 20 MB，总解压上限 80 MB，最多 2000 个条目。不支持加密、ZIP64、分卷和路径穿越。旧版 V1 ZIP 仍可导入。导出包带 `checksums.json`，其 `algorithm` 固定为 `sha256`，`files` 为每个其他条目相对路径到 SHA-256 十六进制哈希的映射；存在清单时导入必须通过校验。第三方生成包可不带此清单（ZIP CRC 仍检查）。

## 2. 试卷包

```text
qr_week02_exam_v2.zip
├── paper.json
├── questions/
│   └── q001.md
└── assets/
    └── figure.png
```

```json
{
  "schema_version": 2,
  "kind": "exam",
  "paper_id": "qr_week02",
  "title": "QR 综合测试 · Week 02",
  "minutes": 180,
  "strict": true,
  "questions": [
    {"file": "questions/q001.md", "score": 15, "section": "A. 概率统计"},
    {
      "id": "q002",
      "title": "条件期望综合题",
      "type": "composite",
      "stem": "设随机变量 $X,Y$ 联合分布如下……",
      "section": "A. 概率统计",
      "score": 20,
      "subquestions": [
        {"id": "a", "title": "条件分布", "type": "written", "stem": "推导条件分布。", "score": 10},
        {"id": "b", "title": "最优估计", "type": "written", "stem": "求最优线性估计量。", "score": 10}
      ]
    }
  ]
}
```

| 清单字段 | 含义 |
|---|---|
| `schema_version` | 文件协议版本，V2 为 2；缺省的 V1 清单仍兼容 |
| `kind` | 文件包类型，试卷为 `exam` |
| `paper_id` | 稳定的外部试卷编号；V2 必填，1–80 位 ASCII 字母、数字、短横线或下划线；题解包必须匹配 |
| `title` | 试卷展示名称 |
| `minutes` | 全卷考试时间，1–1440 分钟 |
| `strict` | 是否启用严格考试的粘贴限制、纪律提示等 |
| `questions` | 按顺序排列的题目对象或 Markdown 文件引用 |
| `file` | 包内题目文件相对路径；清单同名属性可覆盖文件属性 |

题目属性如下。题干必填，V2 试卷题目 ID 必填，其他字段可按需填写。所有 ID 仅用 1–80 位 ASCII 字母、数字、短横线或下划线。

| 题目字段 | 含义 |
|---|---|
| `id` | 稳定题号，在本卷唯一；小问在父题内唯一 |
| `title` | 题目名称，可省略并由题干生成 |
| `type` | `written`/`解答题`、`single`/`单选题`、`multiple`/`多选题`、`fill`/`填空题`、`composite`/`综合题`、`code`/`代码题` |
| `stem` | Markdown 题干；组合题父题为共享背景 |
| `folder` | 考后入库的分类目录，例如 `数学/数理统计` |
| `level` | JSON 难度，1–5；Markdown 属性用 `difficulty` |
| `tags` | 字符串数组，知识点标签 |
| `score` | 非负分值；存在小问时必须等于小问总分（可省略父题分值，由小问求和） |
| `minutes` | JSON 建议作答分钟数；Markdown 属性用 `estimated_minutes` |
| `section` | 试卷分区名称，仅导航和展示，不设置独立计时 |
| `options` | 选择题选项文本数组 |
| `subquestions` | 独立小问数组，含各自 ID、题干、题型、分值；可选 `file`，仅支持一层；空数组为整题作答 |
| `source` | 原题出处 |
| `solution` | 参考答案 Markdown，正式试卷建议省略 |
| `explain` | 详细题解 Markdown，正式试卷建议省略 |
| `rubric` | 外部批改的评分标准 Markdown，可选 |
| `note` | 个人笔记，题库使用 |
| `fav` | 是否收藏，题库使用 |
| `status` | 手动掌握状态，题库使用 |

Markdown 文件示例：

```markdown
---
id: q001
title: 指数分布的参数估计
type: written
folder: 数学/数理统计
difficulty: 3
tags: [数理统计, 参数估计]
score: 15
estimated_minutes: 20
---

## 题干

设 $X_1,\ldots,X_n$ 独立同分布于参数为 $\lambda>0$ 的指数分布，求极大似然估计量。

![图示](../assets/figure.png)
```

Markdown 首部属性区只支持单行简单键值和标签行内列表；不支持通用嵌套 YAML。`## 题干`、`## 参考答案`、`## 题解` 为可选段落标识。小问、选项和复杂结构建议写入 JSON 清单。旧 `paper.yaml` 仅在实际内容为 JSON 时兼容。图片支持 PNG/JPEG/GIF/WebP，包内相对路径自动读取，不访问网络；找不到引用时拒绝 ZIP 导入。单独 Markdown 导入建议使用内嵌图片或在平台中插入本地图片。

## 3. 题库包

```json
{
  "schema_version": 2,
  "kind": "question_bank",
  "questions": [
    {"id": "q001", "type": "written", "title": "参数估计", "stem": "求参数估计量。", "score": 10, "solution": "答案……", "explain": "推导……", "tags": ["数理统计"]}
  ]
}
```

`bank.json` 的 `schema_version`、`kind`、`questions` 含义同试卷清单，`kind` 为 `question_bank`。题目字段同上，可引用 Markdown 文件。导入时检测相同题干、选项及小问内容；与现有题库 ID 冲突时重新生成内部 ID。导出「当前题库」仅含当前筛选结果，不含作答历史或回收站。

## 4. 题解包

```json
{
  "schema_version": 2,
  "kind": "solution",
  "paper_id": "qr_week02",
  "solutions": [
    {"question_id": "q001", "solution": "答案……", "explain": "推导……", "rubric": "评分依据……"},
    {"question_id": "q002", "part_id": "a", "solution": "第一问答案……"},
    {"question_id": "q002", "part_id": "b", "solution": "第二问答案……"}
  ]
}
```

| 字段 | 含义 |
|---|---|
| `schema_version` | 协议版本 |
| `kind` | 固定为 `solution` |
| `paper_id` | 必须匹配已完成考试的 `sourcePaperId`（无外部编号时为内部 `paperId`） |
| `solutions` | 题解条目数组，每条由题号与小问号唯一确定 |
| `question_id` | 原始试卷父题 ID |
| `part_id` | 独立小问 ID；普通题省略 |
| `solution` | 参考答案 Markdown |
| `explain` | 详细题解 Markdown |
| `rubric` | 评分标准 Markdown，供外部批改 |

当前题解文本直接放在 `solution.json`，不支持引用外部题解文件。建议公式和文本为主；图片不单独解析相对路径。导入前校验所有对应关系，匹配失败则不应用任何条目。参考答案附加至所选历史作答，不覆盖作答内容、原题干或其他历史。

## 5. 作答包

试卷清单可选字段 `question_order` 为 `fixed`（默认，按保存的选题顺序）或 `random`（每次开考重新打乱）。随机时先移动整道母题，再展开独立小问；小问与选项保持原顺序，分区计时仅在各分区内打乱。内部试卷及作答快照使用 `questionOrder` 对应此设置。归档作答的 `questions`、`answers`、`attachments` 等数组均以本次实际题序为准；外部批改、题解继续按原题号与小问号匹配，不使用显示题号代替 ID。重新打开进行中或已暂停的作答沿用保存快照，不重新打乱。此可选扩展不改变协议版本。

```text
A-xxx_submission_v2.zip
├── submission.md
├── submission.json
├── attachments/
│   └── q001/1_手写答案.jpg
├── assets/（若存在内嵌图）
└── checksums.json
```

`submission.md` 为阅读版，包含题干、正式答案、耗时、纪律记录和附件索引；草稿单独保存在 JSON，不属于正式答案。`submission.json` 字段说明：

| 字段 | 含义 |
|---|---|
| `schema_version`, `kind` | 协议版本与 `submission` 类型 |
| `id`, `title` | 作答唯一编号与试卷名称 |
| `paperId`, `sourcePaperId` | 内部试卷编号、外部稳定试卷编号 |
| `questions` | 开考时题目快照；综合题按独立作答项展开 |
| `questions[].sourceQuestionId` | 原始父题 ID |
| `questions[].partId` | 小问 ID，普通题可缺省 |
| `questions[].number` | 显示题号，如 `1.2` |
| `practice`, `strict`, `fullRequested` | 是否练习、严格模式、是否请求全屏 |
| `start`, `deadline`, `minutes` | 开考时间戳、考试截止时间戳（毫秒）、规定分钟数；练习无固定截止时间 |
| `index` | 最后浏览的作答项索引，从 0 开始 |
| `answers`, `drafts` | 正式电子答案、草稿，均为与题目同序的 Markdown 字符串数组 |
| `modes` | 作答方式数组：`electronic`、`paper`、`mixed` |
| `marks` | 待检查标记数组 |
| `times` | 逐项累计前台停留秒数，为近似值 |
| `attachments` | 与作答项同序的二维附件元数据数组 |
| `attachments[][].name`, `time`, `path`, `rotation` | 原文件名、上传时间、包内路径、显示旋转角度（度）；原始字节保留 |
| `events` | 考试事件数组，`id` 为事件标识（旧记录可缺省），`type` 为类型，`time` 为时间 |
| `date`, `stage` | 作答日期，归档后状态为 `done` |
| `elapsed` | 全卷实际作答秒数，不包括暂停和纸笔补交 |
| `pausedAt` | 可选暂停时间戳（毫秒），运行时为 null；暂停时截止时间不推进 |
| `pausedMilliseconds` | 可选累计暂停毫秒数，继续考试时累加并顺延截止时间 |
| `sectionPausedMilliseconds` | 可选当前分区累计暂停毫秒数，切换分区后清零 |
| `pauseFullscreen` | 暂停前是否为全屏，继续时恢复相同显示方式 |
| `submitTime`, `autoSubmit` | 正式交卷时间、是否自动交卷 |
| `uploadMinutes`, `uploadDeadline` | 冻结的补交分钟数、补交截止毫秒时间戳（无附件阶段可缺省） |
| `finishTime` | 完成归档时间 |
| `report` | 外部批改 Markdown |

题干、答案、草稿中内嵌的图片在 ZIP 导出时改为 `assets/` 相对路径；所有手写附件均为独立原文件。批改时以正式答案为准，草稿仅用于诊断过程。旧版 JSON 导出/备份仍保留数据 URI 格式。

## 6. 使用约定

请在考前只导入 Exam Package，不导入答案。考试结束后一键导出完整 Submission Package 给 ChatGPT。获得批改报告后直接导入 Markdown；若同时获得 Solution Package，按 `paper_id` 和题目 ID 关联。平台不包含主观题批改模型，也不自动估计能力水平。


## 7. V3 可选分区计时扩展

试卷清单仍为 `schema_version: 2`，新增可选字段 `section_timing`。未设置或为空数组时保持全卷统一计时。示例：

```json
{
  "minutes": 4,
  "section_timing": [
    {"name": "概率", "minutes": 2},
    {"name": "统计", "minutes": 2}
  ]
}
```

| 字段 | 含义 |
|---|---|
| `section_timing` | 按考试顺序列出各独立计时分区的数组 |
| `section_timing[].name` | 对应题目 `section` 的分区名称 |
| `section_timing[].minutes` | 该分区允许作答的正整数分钟数 |

所有题目必须属于非空分区；同一区题目必须连续排列，各区名称及顺序与清单一致，总时长等于各区时长之和。综合题的小问继承父题分区。正式考试不能返回已结束区，提前结束放弃剩余时间。普通 V2 试卷不受影响；旧应用不保证执行 V3 计时规则。

V3 作答 JSON 在原字段基础上可能增加下列字段：

| 字段 | 含义 |
|---|---|
| `revision` | 主进程已接收的活动作答保存版本号，用于阻止旧请求覆盖新答案 |
| `sectionTiming` | 开考时冻结的分区时间配置，字段与 `section_timing` 一致 |
| `sections` | 实际作答项展开后的分区数组 |
| `sections[].name`, `minutes` | 分区名称、允许分钟数 |
| `sections[].start`, `end` | 分区作答项的起始索引（含）和结束索引（不含），从0开始 |
| `sectionIndex` | 当前或最终分区索引，从0开始 |
| `sectionStart`, `sectionDeadline` | 当前或最终分区起始及截止时间，毫秒时间戳 |
| `sectionHistory` | 已结束分区的历史记录数组 |
| `sectionHistory[].index`, `name` | 分区索引及名称 |
| `sectionHistory[].start`, `finish` | 分区开始及结束时间，毫秒时间戳 |
| `sectionHistory[].reason` | 结束原因，如手动结束 `manual`、超时 `timeout` |
| `sectionHistory[].pausedMilliseconds` | 可选本分区暂停毫秒数；分区用时为 finish−start−pausedMilliseconds |

## 8. V3 完整工作区备份

完整备份是独立于试卷协议的 `schema_version: 3` ZIP。旧 JSON 备份仍可导入。进行中的考试不允许生成或恢复此完整备份。

| 文件或字段 | 含义 |
|---|---|
| `backup.json` | 备份清单 |
| `backup.json.kind` | 固定为 `paperdesk_backup` |
| `backup.json.schema_version` | 固定为3 |
| `backup.json.created_at` | 创建时间，ISO 8601 字符串 |
| `workspace.json` | 题库、试卷、历史、设置、题目版本及其他工作区逻辑记录 |
| `assets/<sha256>` | 按内容哈希命名的图片或 PDF 原始字节，相同内容只保存一次 |
| `pdbackup:v3:<sha256>:<mime>:end` | workspace.json 内部附件引用；`sha256` 为字节摘要，`mime` 为媒体类型 |
| `checksums.json` | 必须存在的文件完整性校验清单，结构同前文 |

完整备份上限：单条目128 MiB，ZIP总解压256 MiB，最多20000条目，展开后的逻辑工作区不超过256 MiB；实际可备份的原始附件容量受编码及其他数据体积影响。恢复会替换当前工作区，桌面版先生成原工作区安全备份。工作区目录可在完全退出应用后另行做文件级备份。作答恢复稿不是正式作答包，不能用来自动修改已经锁定的考试答案。

## 试卷管理扩展元数据

完整工作区备份保留可选的 `paperTopics` 专题树（`id`、`name`、`parentId`），试卷通过 `topicId` 关联专题。每次作答可有 `questionGrades`，以作答快照中的题目 `id` 为键，记录 `{score, comment, gradedAt}`；`score: null` 表示待批，零分表示已批，`comment` 为 Markdown 批改意见。综合题展开的小问分别评分，满分以各作答项快照的 `score` 为准。全题评分完成后生成 `grade: {score, total, gradedAt}`，部分评分只汇总当前得分，不标记为已评分。旧版单独录入的总分仍可显示；开始逐题评分时移至 `legacyGrade` 保留，不反推各题得分，也不从整卷 Markdown 报告中猜测分数。

逐题的对、半对、错状态由得分与满分自动判断：满分为对，零分为错，其余有效得分为半对，未填得分为待批。判定不另存字段，修改或导入得分后同步更新。

题库题目可携带 `paperOrigins` 来源数组，每项包含 `paperKey`、`questionId` 和 `partId`（整题为空字符串）；题库 ZIP/JSON 导入导出保留这些关系，用于统计试卷的全部及部分入库情况。以上字段不改变既有协议版本，旧备份恢复后补齐专题分类。

题库“历史”也使用上述来源关系关联原考试，按试卷编号、父题编号和小问编号定位作答；新建的题库 ID 不影响关联。整道综合题汇总对应小问，部分收录只关联保留的小问，题库练习仍按本地题目编号关联。答案、图片和评分保存在原历史作答中，后续批改同步可见，不复制到题库题目。单独导出题库包仅保留来源关系，完整考试作答须通过完整工作区备份保留。

## 逐题批改 JSON

历史作答中的「导入批改」接受以下 JSON，也接受原有 Markdown 整卷报告：

```json
{
  "schema_version": 1,
  "kind": "grading",
  "attempt_id": "A-xxx",
  "grades": [
    {"question_id": "q001", "score": 8, "comment": "扣 2 分：缺少独立性条件。", "cause": "步骤不完整", "evidence": "直接相乘，未说明事件相互独立。", "advice": "使用乘法公式前先检查独立性。"},
    {"question_id": "q002", "part_id": "a", "score": 0, "comment": "第一问结论有误。"}
  ],
  "report": "可选的整卷批改意见"
}
```

`attempt_id` 必须匹配当前历史作答；`question_id` 匹配 `sourceQuestionId`（普通题无该字段时为题目 `id`），`part_id` 匹配独立小问，普通题省略。`score` 必须为本题分值范围内的数值或 `null`，`comment` 可省略。允许只导入部分题目；全部条目校验后一次提交，仅替换对应题目的评分和草稿，保留其他题目与原始答案。题号重复、分数超限或作答编号不符时不应用任何条目。作答 JSON/ZIP、完整备份均保留逐题评分，Markdown 作答导出附带逐题批改和汇总分数。


Agent 批改时，每个失分项附带 `cause`、`evidence` 和 `advice`，分别记录主因、具体扣分依据和改进建议。主因可选知识理解、计算错误、审题偏差、时间分配、步骤不完整、解题思路、未作答、待确认。满分和未评分题省略这三个字段。旧版仅含评分和评语的文件仍可导入。

## 试卷订正记录

完整工作区新增可选 `corrections` 数组。每条订正以 `attemptId` 与作答快照 `questionId` 唯一定位，包含 `sourceQuestionId`、`partId`、`paperKey`、考试 `title`、`date`、显示 `number`、Markdown `content`、布尔 `completed` 和 `updatedAt`。记录独立于原答案与评分，题库按本地题号或 `paperOrigins` 关联，删除历史作答后仍保留。

作答 JSON/ZIP 的 `corrections` 包含本次作答的订正；Markdown 作答按题附带「我的订正」。题库包将关联订正连同考试日期、题号合并到该题的 `note`，其中图片仍使用包内资源；单独题库包再导入后作为普通笔记保留，跨视图的实时关联由完整工作区备份保留。考前试卷包不包含订正。

## 代码题

题库包、试卷包中的题目可设置 `type: "code"`，并附带 `coding` 配置。题干仍为 Markdown。代码以完整单文件运行，C++ 使用 C++20，Python 使用设置中选择的解释器，均通过标准输入/输出传递样例；SQL 使用 Python 自带的 SQLite，在内存数据库中运行。

```json
{
  "id": "code_sum",
  "type": "code",
  "title": "两数相加",
  "folder": "代码练习/算法",
  "stem": "读取两个整数，输出它们的和。",
  "coding": {
    "category": "algorithm",
    "language": "python",
    "starter": {
      "python": "a, b = map(int, input().split())\n# 输出答案\n",
      "cpp": "#include <iostream>\nint main() { int a,b; std::cin >> a >> b; }\n"
    },
    "samples": [{"input": "2 3\n", "output": "5\n"}]
  }
}
```

`category` 可选 `algorithm`（算法）、`implementation`（手写实现）、`data`（数据处理）、`sql`；`language` 可选 `python`、`cpp`、`sql`。`starter` 为各语言的初始代码。样例输入输出均为字符串，可省略 `samples`，使用自定义输入运行。SQL 题可用 `sqlSetup` 提供建表和插入数据的 SQL，样例的 `input` 也可提供初始化脚本。SQLite 输出每行一条记录，列之间使用制表符，空值输出 `NULL`。

运行只核对当前样例，不自动评分。提交沿用现有逐题评分、错因和订正；`codeAnswers` 在结构化作答中保留各语言源代码、输入和最近运行记录，`answers` 中保存当前语言的 Markdown 代码块。

## 历史作答导入

作答 ZIP 的根目录提供 `submission.json`，与现有作答导出格式一致：`schema_version: 2`、`kind: "submission"`、稳定 `id`、实际 `date`、已经展开小问的 `questions` 以及按顺序排列的 `answers`。历史作答只能是 `stage: "done"` 或省略 `stage`；导入会直接归档，不启动考试。

可保留 `start`（毫秒时间戳）、`elapsed` / `times`（秒）、`modes`、`drafts`、`attachments`、`questionGrades`、`grade`、`report`、`codeAnswers` 和 `corrections`。ZIP 附件使用 `{name, path, time, rotation}`，`path` 指向包内图片或 PDF；内嵌图片沿用 `assets/`。独立 JSON 也可使用同目录下的相对资源路径，禁止绝对路径和目录越界。直接 MCP JSON 参数中的附件可提供本地绝对路径。

使用 `paperdesk_import_package(kind="submission")` 导入已有文件，或用 `paperdesk_import_attempt` 直接传 JSON 并以 `paper_id` / `question_ids` 引用现有题目。详细调用示例见 [MCP.md](MCP.md)。
