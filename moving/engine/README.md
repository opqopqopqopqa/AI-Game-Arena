# 从源码构建

建议使用 Node.js 22.23.5，最低 22.13。首次安装开发依赖需连接 npm。以下命令在仓库根目录运行。

```sh
npm ci
npm run build
npm run check
```

- build.cjs 以 speed-v2/bridge.js 为入口，为物理模块应用赛事使用的性能变换、碰撞观测与两处抓取事件修正。最终写入 workspace/engine.cjs。构建前后都核对 SHA-256，防止依赖漂移。
- browser.cjs 将两组场景、三维素材、人物动作及 viewer/playback.js 打包为 play.html 和 viewer/ 下的 courtyard.scene.js、museum-coast-ice.scene.js。第一关和其余三关按需加载。请保留目录结构。只改大厅样式无需重新打包。只构建浏览器版可执行 node engine/browser.cjs。
- build-practice.cjs 将本地工具包引擎、输入验证、事件处理、八位选手及示例打包到 viewer/practice.bundle.js。改动这些文件或 viewer/practice-worker.js 后，需要重新执行 node engine/build-practice.cjs。它只封装选手代码，不运行。
- `npm run check` 会比对重新构建的引擎，校验八份提交、浏览器程序包和场景，并核对赛事成绩。不会运行选手程序。正式 v1.5.1 的引擎 SHA-256 为 `dc337d73a31948f47bcc142c8d1a63b4e3e84dc577407ad248f55f735127fbc0`。
- 此构建脚本优先保证历史一致性。自行修改引擎建议在分支上工作。自定义构建需以 node engine/build.cjs --custom 显式关闭正式版本摘要检查。若变更引起压缩变量名变化，事件修补会停止，需同步调整抓取事件适配和校验基线。自定义版的成绩需单独标记。

## 看代码的顺序

1. house/01.json 定义第一关。maps/maps.js 读取博物馆、灯塔和冰场基础布局，maps/round.js 构造圆形灯塔。
2. pools.js、room-stock.js、balance.js 处理货单、布置与金额。浏览器的 house 和 maps 各保留一套对应文件，修改规则时请同步。
3. house/engine 和 maps/engine 的 arena.js 推进世界。grip.js 管抓放，throwing.js 管投掷，spring.js 管跳跃，wear.js 管损耗。地图与实时观察接口位于 survey-api.js。
4. play.js 接收键盘操作，render.js 绘制角色。回放依次处理抓放、蓄力释放与物理步。浏览器使用可视化引擎，AI 模拟器使用等价优化路径。回放末尾会显示是否与报告实得分一致。
5. 人工回归时可比较浏览器的 window.getMapInfo()、window.getGameState() 和 workspace/比赛读取器.cjs 的对应对象。不同进程的 roundId 不用于对比。

原始工具版本与游戏版本是两套编号。v1.5.1 沿用 v1.4.0 博物馆调整版关卡。发布目录未携带开发机路径、比赛种子或选手会话。

## 实时搭档

浏览器真人试玩通过 viewer/partners.js 读取 ai1 与 ai2，0 为真人，1 至 8 为参赛程序，9 为新手示例。修改模型只改变人物外观。viewer/partner-worker.js 在独立线程中按物理步调用策略，每个不同的策略各获得独立的状态副本，保留相应位置的返回值，与键盘输入合并后再推进场景。相同程序只初始化一次。按 R 重开会终止旧线程并清空状态。现场演示和手动重排布局保留在双真人模式。

修改策略或工作线程后，执行 node engine/build-practice.cjs 同时更新 practice.bundle.js 与 partners.bundle.js。修改控制逻辑后使用 node engine/browser.cjs 重建 play.html。

大厅赛事榜由 node tournament/score.cjs --export 校验 CSV 后生成 viewer/event-scores.js。浏览器本机榜由 viewer/leaderboard.js 按种子和时长维护，不写入赛事数据。
