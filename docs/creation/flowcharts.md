# 创作模块流程图

对应的文字说明见[小说模式](./novel-mode.md)和[运行架构](./architecture.md)。

## 小说模块关系

```mermaid
flowchart TD
  Room[CreationRoomView] --> Panel[NovelPanel]
  Room --> Settings[SettingsSheet + CreationEditor：背景设定与小说设定]
  Settings -->|保存小说设定| Hook
  Settings -->|"configure（storyGoal = 大纲）"| CreationAPI["/api/creation"]
  Panel --> Editor[ChapterEditor / RewritePanel]
  Panel --> Plot[PlotSheet]
  Panel --> Context[ContextControls]
  Panel --> Files[NovelFileControls]
  Panel --> Hook[useNovel]
  Editor --> Hook
  Plot --> Hook
  Context --> Hook
  Files --> Hook
  Hook --> Model[model.ts / plot-edit.ts / context-compression.ts / import-novel.ts]
  Hook --> DB[(IndexedDB world-novels)]
  Hook --> Core[useChatStreamCore + aiSdkChatStreamAdapter]
  Hook -->|文件菜单 Fork：复制小说作品| CreationAPI
  Core --> API["POST /api/novel：登录、同源、所有权"]
  API --> Agents[Writer / Editor / Archivist]
  Agents --> LLM[开发环境走 Magpie，生产环境直连 DeepSeek]
```

## 小说任务时序

续写、润色、剧情整理和总结都通过小说 API 提交，由服务端选择对应的 Agent。

```mermaid
sequenceDiagram
  actor User as 用户
  participant UI as NovelPanel / 编辑器 / 对话框
  participant Hook as useNovel
  participant API as /api/novel + 任务 Agent
  participant DB as IndexedDB
  User->>UI: 触发任务
  UI->>Hook: generate / rewrite / editPlot / compressContext
  Hook->>Hook: 检查就绪与重复提交，构造 prompt 并校验长度
  opt 续写上下文需要压缩
    loop 分批整理前文
      Hook->>API: summary 请求
      API-->>Hook: 返回更新后的剧情摘要
    end
  end
  Hook->>API: { roomId, prompt, task }
  loop 正文流
    API-->>Hook: UIMessageChunk
    Hook-->>UI: preview（剧情整理不显示）
  end
  alt finish 为 stop，流已结束且正文非空
    alt 续写
      Hook->>Hook: 追加到 chapters
      Hook->>DB: 进入写入队列，保存整本
    else 润色 / 剧情整理
      Hook-->>UI: 待应用草稿
      User->>UI: 应用
      Hook->>Hook: 校验小说与 version 未变
      Hook->>DB: 保存（剧情整理先写库再更新页面）
    else 背景总结
      Hook-->>User: 下载背景总结 .md
    else 上下文压缩
      Hook->>DB: 写入完整 checkpoint 摘要
    end
  else 停止、截断、报错或连接提前结束
    Hook-->>UI: 显示错误，不保存
  end
```
