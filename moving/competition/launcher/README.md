# 一键开赛 · Windows x64

下载包顶层的 `一键开赛.exe` 是本目录 Windows Forms 程序的编译产物，使用 .NET Framework 4.x。它核对随包提供的 Node.js、建场脚本和开赛清单，运行 [quick-room.cjs](../quick-room.cjs) 准备本地赛场，复制提示词并打开文件夹。它不会执行选手程序、启动比赛计时、安装系统软件或修改系统 PATH。

[05 号原稿](../prompts/05.txt)是当时使用便携 Node.js 的异地参赛稿。独立参赛仅修改“你的参赛身份是”这一行。开赛资料和工具仍由 [manifest.json](../manifest.json) 逐项校验。主办方的两个 cmd 快捷方式调用随场的 Node.js。完整提交与收卷工具保留在选手目录外。

## 从源码重新构建

在 Windows x64 仓库根目录使用 PowerShell 运行下面的命令。构建过程使用系统自带的 .NET Framework C# 编译器，生成图标和内嵌校验清单，并更新包顶层的可执行文件。

```powershell
.\moving\competition\launcher\build.ps1
.\moving\competition\runtime\node.exe moving\verify.cjs
```

便携运行时取自 [Node.js 官方 Windows x64 发行版](https://nodejs.org/dist/v22.23.5/win-x64/node.exe)。可对照[官方 SHA-256](https://nodejs.org/dist/v22.23.5/SHASUMS256.txt) 中的 `win-x64/node.exe`。版本和文件与原异地参赛包一致。[许可](../runtime/NODE-LICENSE.txt)。
