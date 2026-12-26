# PaperDesk MCP

PaperDesk 提供本地 stdio MCP，使用官方 MCP SDK。MCP 连接通过私有 Unix socket 交给正在运行的桌面应用处理，所有工作区修改共用应用的保存通道。首次调用时按需打开本机 PaperDesk；退出 MCP 客户端不关闭桌面应用。

## 接入 Codex

本机配置写入 Codex 当前使用的 `config.toml`：

```toml
[mcp_servers.paperdesk]
command = "/bin/sh"
args = ["/Users/qiye/Applications/Paperdesk.app/Contents/Resources/paperdesk-mcp.sh"]
startup_timeout_sec = 20
tool_timeout_sec = 60
```

macOS 使用系统自带的 nc 转发每条 stdio 连接，同一用户、同一安装版本共用一个 SDK 进程。每条连接独立处理请求和取消。通信只走用户私有目录的 Unix 套接字，不监听网络端口。最后一条连接断开 30 秒后共享进程退出。升级前已建立的连接继续使用原进程，重新连接后才切换。

其他机器请按实际安装位置调整路径。开发时运行 `npm run mcp`，需要 Node 22.13 或更新版本。传入以下任一参数时使用原有独立进程，避免跨工作区或权限混用。

可选参数：

| 参数 | 用途 |
|---|---|
| `--workspace <绝对目录>` | 连接指定桌面工作区，默认使用 PaperDesk 的正式工作区 |
| `--app <应用路径>` | 指定按需启动的应用，macOS 默认为 `~/Applications/Paperdesk.app` |
| `--no-autostart` | 只连接已打开的应用 |
| `--read-only` | 仅注册查询和读取工具，关闭修改及导出工具 |

## 可用能力

工具名称均带 `paperdesk_` 前缀。

| 范围 | 工具 |
|---|---|
| 工作区 | `workspace_status` |
| 题库 | `search_questions`、`get_question`、`question_history`、`create_question`、`update_question`、`batch_update_questions` |
| 回收站与版本 | `trash_questions`、`restore_questions`、`question_versions`、`restore_question_version` |
| 知识目录 | `list_folders`、`create_folder`、`move_folder`、`delete_folder` |
| 试卷专题 | `list_topics`、`create_topic`、`update_topic`、`delete_topic` |
| 试卷 | `list_papers`、`get_paper`、`create_paper`、`update_paper`、`delete_paper`、`collect_paper` |
| 学习分析（只读） | `get_learning_profile`、`get_exam_analysis`、`search_mistakes`、`list_corrections` |
| 作答与批改 | `list_attempts`、`get_attempt`、`import_attempt`、`collect_attempt_question`、`import_grading`、`import_solution` |
| 图片与文件 | `read_attachment`、`read_image`、`import_package`、`export_package` |
| 设置与暂停 | `get_settings`、`update_settings`、`set_exam_paused` |

`list_papers` 的作答、评分、封存、入库条件可组合，沿用桌面状态定义。目录移动会联动子目录、题目、常用筛选和录题草稿。题目编辑保留历史版本，删除题目进入回收站；删除试卷或专题不删除历史作答。

`create_paper` 按 `question_ids` 数组顺序保存选题，`question_order` 可设为 `fixed`（默认）或 `random`（每次开考打乱）。`update_paper.patch.questionOrder` 可修改此设置。随机生成的实际题序仅保存于本次作答，不重排试卷模板或已有历史；综合题小问与分区规则与桌面一致。

## 学习分析

正式考试期间（含暂停和补交阶段）禁止访问这四个查询。查询读取本地记录，不触发 AI。列表用 `offset`、`limit` 分页，汇总覆盖全部匹配数据。除单场分析外，可用 `folder`（含子目录）和 `days`（北京日期，含今天，默认 0 表示不限）筛选。

- `get_learning_profile` 的 items 按知识点列出掌握度，优先显示样本充足的薄弱项。行为统计含练习。能力画像只看归档考试，repeat 可取 first（默认）、again、all。能力评分至少需 5 条观察，trend 比较最近 14 天与此前 14 天，只纳入两期各有 5 条观察的相同难度。筛选窗口也适用于趋势。缺失结果为 null。
- `get_exam_analysis` 传入 list_attempts 返回的 attempt_id。逐题用时和预算以秒计，overtime 表示超过建议用时，skipped 表示有跳题记录。纸笔题不依据电子答案判空。未评分的失分为 null。分阶段统计以考试时长的 80% 为界。
- `search_mistakes` 和 `list_corrections` 支持 attempt_id、question_id、topic（标签）、query 和 status（all、pending、completed）。日期按作答日或阅读记录日期计算。错题可用 cause（分类名称、ID 或诊断名称）与 min_occurrences 筛选。次数按同一来源小题的全部历史场次统计，手动分类优先。
- `list_corrections` 包含已保存的订正和未写订正的已评分题。传入 include_content=true 读取正文，内嵌图片和 PDF 替换为附件标记。可用 get_attempt 或 get_question 读取关联资源。

## 推荐调用顺序

1. 用搜索或列表找到对象，再读取具体内容。列表默认每页 30 项，最大 100 项；通过 `offset`、`limit` 继续读取。
2. 每次查询返回 `version`。修改时填入 `expected_version`，版本冲突后重新读取再修改。版本包含进程标识，应用重启后旧版本也失效。
3. `get_attempt` 返回每个作答项的 `index`、题干、正式答案、模式、用时、评分和附件 URI。使用 `question_index` 可精确读取一题；草稿与考试事件需显式选择包含。
4. 图片通过 `read_attachment` 或 `read_image` 单独读取，以标准 MCP image 返回。PDF 作为资源返回。普通查询不内嵌大段图片字节。
5. 逐题批改与题解可直接传 JSON，不必先生成中转文件；已有 ZIP/JSON 文件也可用 `import_package`。

批改格式使用 `schema_version:1`、`kind:"grading"`、`attempt_id`、非空 `grades`。题解使用 `schema_version:2`、`kind:"solution"`、`paper_id`、`solutions`。`question_id` 取作答快照的 `sourceQuestionId`，缺省时取 `id`；`part_id` 取 `partId`。分数范围为该作答项满分以内，`null` 表示待批，0 表示零分。详细格式见 [FILE_PROTOCOL.md](FILE_PROTOCOL.md)。

导出支持题库 ZIP、未封存试卷 ZIP、完整作答 ZIP 与完整工作区备份。默认导出至 `workspace/exports`，显式备份至 `workspace/backups`；已有目标文件不会被覆盖。普通 MCP 修改不自动备份，托管备份目录最多保留最近三份。

## 导入历史作答

`paperdesk_import_attempt` 直接追加一份已完成的历史作答，填写最新 `expected_version`。支持三种题目来源：`question_ids` 按给定顺序关联题库；`paper_id` 关联本地试卷或稳定外部试卷号，可用 `question_ids` 选取该卷中的部分题；`attempt.questions` 则使用完整、已经展开小问的题目快照。直接快照与 `question_ids` 二选一。

```json
{
  "expected_version": "从 workspace_status 读取",
  "question_ids": ["题库中的题目编号"],
  "attempt": {
    "id": "external-practice-20261201-01",
    "title": "过往练习",
    "date": "2026-12-01",
    "elapsed": 600,
    "answers": ["我的历史作答，支持 Markdown 和公式"],
    "questionGrades": {
      "题库中的题目编号": {"score": 7, "comment": "批改意见"}
    }
  }
}
```

- `date` 为实际作答日期。`start` 可提供毫秒时间戳；`elapsed`、`times` 使用秒，省略总用时时按逐题用时求和。综合题从试卷或题库关联时自动展开，`answers` 等数组按独立小问顺序排列。
- `id` 建议使用稳定外部编号，省略则生成新编号。同号返回 `DUPLICATE`，不会覆盖已有历史。
- 附件使用按题排列的 `attachments`，每个附件提供 `name` 和 `data` URI 或本机绝对 `path`，支持图片与 PDF。省略 `modes` 时根据答案与附件推断电子、纸笔或混合模式。
- `questionGrades` 按作答快照的 `id` 保存 `{score, comment}`，零分计为已批，自动汇总总分。可保留原有整卷 `grade`、批改 `report`、草稿 `drafts`、事件 `events`。
- 代码历史可提供 `codeAnswers`，保留语言、各语言 `sources`、`stdin`、`sampleIndex` 和最近 `lastRun`。仅提供代码记录时可省略 `answers`，系统生成对应代码块；同时提供二者时须一致。
- `corrections` 可提供 `{questionId, content, completed}`，订正来源按新导入的作答重新关联，已有笔记保留。

已有作答文件使用 `paperdesk_import_package`，设置 `kind: "submission"` 与本地绝对 `path`，支持 PaperDesk 导出的 ZIP 或 JSON，也可附带 `paper_id` / `question_ids`。ZIP 中的图片、PDF 及订正图片会恢复；JSON 中的相对资源路径仅从文件所在目录读取，禁止越界。

导入成功返回 `attempt_id`、关联试卷、作答项/附件/订正数量和评分概要。导入后立即显示于历史、题库作答历史和对应试卷中，按实际时间排序。校验或保存失败时整份回滚；进行中的考试或练习期间拒绝导入，不会开启计时、修改原题或自动生成备份。

## 资源与提示词

- `paperdesk://workspace`：概况与版本。
- `paperdesk://protocol`：完整文件协议。
- `paperdesk://questions/{id}`、`paperdesk://papers/{id}`、`paperdesk://attempts/{id}`：对应内容。
- `paperdesk://attachments/{attempt_id}/{question_index}/{attachment_index}`：原始作答附件。
- `paperdesk://image/{collection}/{id}/{index}`：查询结果引用的内嵌图片。修改原内容后请重新读取资源 URI。

提供 `grade_attempt` 和 `write_solution` 两个提示词模板，分别指导完整读取答案图片、逐题评分和编写标准题解。

## 同步与运行规则

修改通过桌面主进程一次提交，成功后同步更新界面。提交前会保留批改草稿；正在录题、编辑弹窗或使用输入法组合输入时返回忙碌提示。旧的桌面快照不能覆盖 MCP 已完成的修改。

进行中的作答期间不修改题库、试卷、设置或历史。正式考试期间只提供状态和暂停/继续操作，学习内容及历史答案暂不开放；封存试卷保持题干隐藏，考后原题和答案从历史作答读取。

服务不监听 TCP 端口。socket 所在目录仅当前用户可访问，连接信息和随机令牌保存在权限为 600 的 `workspace/mcp-bridge.json`；客户端不需要在 Codex 配置中保存令牌。应用退出后移除连接信息。跨机器使用时，MCP 客户端须运行在拥有该本地工作区的机器上。

### 知研关联

`create_question` 的 question 和 `update_question` 的 patch 支持 `zhiyanPages`，例如 `[{"id":"article_1","title":"条件概率"}]`。先在知研核对有效页面 ID 和标题，再读取 PaperDesk 最新版本与题目。传入完整数组替换关联，最多 50 项，空数组解除全部关联，省略则保留。历史试卷与考试快照不改写。仅在学习状态使用。

macOS 用 `paperdesk://questions/<题目ID>` 打开题库题目，用 `zhiyan://pages/<页面ID>` 返回知研。自定义协议仅导航。知研通过本机用户专用的只读套接字按页面 ID 查询题目 ID、标题、目录和题型，不传题干、作答或答案。
