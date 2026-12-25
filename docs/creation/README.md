# 创作模块文档

`/agent/creation` 是创作模块的公开首页，已收录在站点地图中。大厅顶栏的「创作」标志返回该首页。首页首次打开时，小说样稿通过项目的 Markdown 流式组件逐字显现；启用减少动态效果时直接显示全文。`/agent/creation/works`（我的作品）、`/agent/creation/templates`（预设模板）与 `/agent/creation/[roomId]`（作品详情）沿用 `/agent` 的登录保护。

创作模块专注于**小说模式**：Writer 按章创作，Editor 润色与整理剧情，Archivist 归档摘要，Setting Extractor 从正文提取模板，作者手动触发任务；章节与小说设定保存在当前浏览器的 IndexedDB，作品配置与预设保存在服务端 libSQL。

| 文档 | 内容 |
| --- | --- |
| [运行架构](./architecture.md) | 页面与模块分层、数据归属、接口、Agent 与代理会话、模板 / 预设 / 复制 |
| [小说模式](./novel-mode.md) | 数据模型、Writer 任务与上下文、章节生成、编辑与润色、剧情整理、续写摘要归档、Fork、导入导出 |
| [小说模式迭代](./novel-iterations.md) | 产品定位、迭代表和每行状态 |
| [流程图](./flowcharts.md) | 小说模块关系、小说任务时序 |

本目录以当前代码为准。项目级信息见[文档索引](../README.md)和[架构总览](../architecture.md)。
