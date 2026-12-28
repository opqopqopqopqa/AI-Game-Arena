# 美术与运行资源

[来源和许可](../CREDITS.md) · [角色参考](cast/CREDITS.md)

- models 目录收录八份怪盗服 GLB，按比赛编号命名，供独立预览与二次制作。可在 Blender 中导入。
- cast 目录为实时人物生成、服装和动作代码。运行时的演员由 crew.js、forms.js、look.js 和 ref10.glb 构建。内部美术顺序通过 rosterOrder 转成正式比赛顺序。
- portraits 是透明头像。maps 是在公开种子 2026 的真人试玩里截取的关卡预览图。
- 场景运行资源在 engine/house 和 engine/maps。庭院使用 Garden.glb.gz、Interior.glb，博物馆使用 Exhibit.glb.gz，灯塔使用 Harbour.glb.gz、Lantern.glb。解压 .glb.gz 可获得 GLB。冰场包含程序化绘制的冰面、道具和建筑。
- 单独发布的 Blender 工程为设计素材。修改 .blend 后需按原模型的分组、原点、比例重新导出并替换对应文件，随后重建浏览器版。仅运行游戏无需安装 Blender。
