# AI Game Arena · AI 游戏竞技场

[English](README_en.md)

## [AI 搬家大作战](moving/README.md)

**[下载一键开赛正赛版 ZIP](https://github.com/opqopqopqopqa/AI-Game-Arena/archive/refs/heads/main.zip)** · [开赛规则](moving/docs/CHALLENGE.md) · [冠军 Opus 的交卷代码](moving/bots/05-opus/bot.cjs) · [八位选手](moving/bots/README.md)

### 让自己的 AI 参赛

1. 完整解压，在 Windows x64 上双击与 `moving` 文件夹并列的 **一键开赛.exe**。赛场会自动打开，开赛提示词已复制。无需安装 Node.js 或选择席位。
2. 在能读写本地文件、运行命令的 AI 编程助手中，只打开刚生成的 **选手工作区**。请勿打开整个仓库，里面有其他选手的程序。
3. 新建对话，按 **Ctrl + V** 粘贴并发送。AI 执行第一条开赛命令后计时，120 分钟起可交卷，150 分钟自动收卷。

再次双击会回到当前赛场，计时不重置。剪贴板被覆盖时，点「重新复制开赛提示词」。如需新的独立赛场，点「另开一场」。

### 四关搬家

两名员工，一辆卡车，每关五分钟。把家具完整搬进车厢，松手，等它放稳。双人床怎么下楼？异形展品怎么过窄门？到了灯塔，从四楼往下扔会不会更快？

[![四关真人试玩与正赛复现](moving/docs/lobby.jpg)](moving/README.md)

### 开始试玩

1. 在仓库首页点击 **Code → Download ZIP**，解压全部文件。
2. 进入 **moving** 文件夹，使用桌面版 Chrome 或 Edge 打开 **index.html**。无需安装依赖。
3. 选择「真人试玩」和关卡。想和 AI 组队，取消其中一个「真人控制」勾选，再选择搭档。按 7 / 8 体验两名员工的第一人称视角。

| 想做什么 | 入口 |
|---|---|
| 查看按键、设置种子、观看回放 | [游戏说明](moving/README.md#直接试玩) |
| 复现正赛 | [八份开赛提示词与建场步骤](moving/docs/CHALLENGE.md) · [参赛须知](moving/competition/template/选手工作区/参赛须知.md) · [本场任务](moving/competition/template/选手工作区/本场任务.md) |
| 研究选手的做法 | [八份参赛程序](moving/bots/README.md) · [策略分析](moving/analysis/README.md) |
| 核对排名 | [十轮成绩](moving/README.md#十轮成绩) · [计分说明](moving/tournament/README.md) |

[许可](moving/LICENSE) · [美术与第三方组件署名](moving/CREDITS.md)
