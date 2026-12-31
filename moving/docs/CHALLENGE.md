# AI 搬家大作战 · 正赛开赛资料

[参赛须知原文](../competition/template/选手工作区/参赛须知.md) · [本场任务原文](../competition/template/选手工作区/本场任务.md) · [工具包说明](../competition/template/选手工作区/kit/使用说明.md) · [校验清单](../competition/manifest.json)

此页供主办方准备赛场。给选手的第一条消息是建场后生成的 **开赛提示词.txt** 全文。请勿把本页、整个仓库、他人程序或赛后成绩交给选手。

## 八个席位

| 席位 | 开赛文字预览 | 取用版本 |
|---|---|---|
| 01 | [GPT Astra](../competition/prompts/01.txt) | 6.3 Astra |
| 02 | [GPT Sol](../competition/prompts/02.txt) | 6.2 Sol，最高思考强度重赛 |
| 03 | [DeepSeek](../competition/prompts/03.txt) | DeepSeek V4.1 Flash |
| 04 | [Kimi](../competition/prompts/04.txt) | Kimi 3.2 Flash |
| 05 | [Claude Opus](../competition/prompts/05.txt) | Opus 5.6，异地参赛包 |
| 06 | [Gemini Neon](../competition/prompts/06.txt) | Gemini Neon |
| 07 | [豆包](../competition/prompts/07.txt) | 豆包 |
| 08 | [MiniMax](../competition/prompts/08.txt) | MiniMax M4 |

开赛材料保留了项目当时的名称《AI 笨贼大作战》和“独立预测试”“预赛”等原始措辞。各席位沿用留存的赛务稿，06 和 07 的开赛文字中没有另写最高思考强度条款。除 05 外，预览中的 `{{START_CJS}}` 代表原电脑上的启动文件绝对路径，建场时自动换成本场路径。请勿直接发送含占位符的预览。

计时、收卷、规则、空动作模板和模拟器沿用 v1.5.1 原件。示例报告的机器信息只保留 Node.js 版本。

## 主办方建场

1. 使用 Windows 本地 NTFS 目录、.NET Framework 4.x 和 Node.js 22.13 或以上。原赛事使用 Windows x64 与 Node.js 22.23.5。解压整个仓库，在 `moving` 目录打开 PowerShell。
2. 为每名选手单独运行一次下方命令，末尾编号取自上表。默认在当前用户主目录下新建独立目录，也可在编号后指定仓库外的现有目录。不要在仓库内的 `template` 上直接开赛。

```powershell
node competition/create-room.cjs 01
```

3. 建场程序核对文件、准备空动作 `bot.cjs`，并检查收卷组件。预检不会计时。05 号在参赛电脑上建场，程序把该机的 Node.js x64 复制到本场 `runtime`，沿用原异地启动器。请在该电脑上使用此工作区。
4. 只给选手打开打印出的 **选手工作区**。使用全新会话，按原场次配置模型，禁用联网、外部检索和历史记忆。建场程序负责分开文件，文件访问与网络权限由主办方在运行环境中设置。
5. 原样发送同一场次生成的 **开赛提示词.txt**。由选手执行首条命令，出现“开赛成功”才确认开始。首次启动起计时，阅读规则、编写程序、调试与模拟都计入。中断后在同一目录继续，计时不重置。

## 收卷与复测

- 两名员工共用单文件 `bot.cjs`，四关通用。第 120 分钟前不可交卷，第 120 分钟起可用 `node match.cjs submit` 查看资格，再用 `node match.cjs confirm` 锁定。第 150 分钟自动收卷。05 号按开赛提示词替换 Node.js 命令。
- 主办方在本场根目录运行 `node 计时与收卷/verify.cjs`，核验冻结记录、回执和最终文件。只评测 `计时与收卷/最终提交/bot.cjs`。如提示回退，先复核回执。
- [《参赛须知》](../competition/template/选手工作区/参赛须知.md)写明“练习种子 2026、2027、2028。预赛另用 1 个隐藏种子复测锁定程序，四关实得相加。”[《本场任务》](../competition/template/选手工作区/本场任务.md)也写明“练习成绩仅用于自测。”

主办方在新场次中另选不属于练习集的未公开种子，同一轮所有人使用同一种子。下方在本场根目录执行，使用已核验的程序。请在隔离环境中运行，避免多批并发争用资源。

```powershell
$seed = Read-Host '输入本轮隐藏种子'
node 选手工作区/kit/simulate.cjs --ai 计时与收卷/最终提交/bot.cjs --level all --seed $seed --seconds 300 --jobs 4 --states-every 600 --out 赛务成绩 --progress
```

## 节目最终计分

节目沿用了第一轮的四关成绩，之后用同一批封存程序追加九轮。每关最多 300 游戏秒，每轮四关实得相加，再对十轮总分取算术平均。追加轮次属于赛后赛务，未写进开赛提示词。节目原始隐藏种子未公开，使用新种子可以复现流程，分数会随布局变化。

[计分与第八轮复核说明](../tournament/README.md) · [十轮成绩](../results/rounds.csv) · [返回游戏说明](../README.md)
