# 架构说明

## 整体架构

```mermaid
flowchart LR
    subgraph Browser["浏览器"]
        UI["React 对话界面<br/>Markdown / ECharts / 工作流进度"]
    end

    subgraph Edge["同源代理层"]
        API["/api/chat + /api/config<br/>Vercel Edge Function 或 Vite 中间件"]
    end

    subgraph Orchestration["Dify 工作流（编排层）"]
        INTENT["意图识别"] --> ROUTER{"条件分支"}
        ROUTER -->|经营数据| SQL["Text-to-SQL"]
        ROUTER -->|商品知识| RAG["知识检索"]
        ROUTER -->|其他| CHAT["大模型直接回答"]
        SQL --> DB[("MySQL 电商库")]
        SQL --> CHART["ECharts 图表生成"]
    end

    subgraph Knowledge["知识层"]
        RF["RAGFlow<br/>深度文档解析 + 混合检索"]
        DKB["Dify 内置知识库<br/>（可替代方案）"]
    end

    UI -->|"POST /api/chat（SSE）"| API
    API -->|"Bearer DIFY_API_KEY<br/>/v1/chat-messages"| INTENT
    RAG -.->|"外部知识库 API / 适配器"| RF
    RAG -.->|"内置检索"| DKB

    classDef accent fill:#eef1fe,stroke:#3557f6,color:#11151c;
    class API,CHART,RAG accent;
```

### 分层职责

| 层 | 组件 | 职责 |
| --- | --- | --- |
| 交互层 | React + TypeScript + ECharts | 对话、流式渲染、工作流节点进度、图表还原、知识来源展示、会话本地持久化 |
| 代理层 | `shared/proxy.ts`（`api/chat.ts`、`api/config.ts` 与 Vite 中间件共用） | 隐藏 Dify API Key、校验请求、体验码、SSE 原样透传 |
| 编排层 | Dify Chatflow 工作流 | 意图识别、Text-to-SQL、SQL 执行、图表决策、知识问答路由、多轮会话 |
| 数据层 | MySQL | 电商业务数据（订单、商品、用户等），建议只读账号接入 |
| 知识层 | RAGFlow / Dify 知识库 | 商品手册、客服 FAQ、运营口径等非结构化文档的解析与检索 |

## 一次提问的完整链路

```mermaid
sequenceDiagram
    participant U as 浏览器
    participant P as /api/chat 代理
    participant D as Dify 工作流
    participant M as MySQL
    participant R as RAGFlow

    U->>P: POST { query, conversation_id }
    P->>P: 校验体验码 / 长度 / 方法
    P->>D: POST /v1/chat-messages (streaming)
    D-->>P: event: node_started（意图分析）
    D-->>P: event: node_started（生成 SQL）
    D->>M: 执行 SQL（db_query）
    M-->>D: 查询结果
    D-->>P: event: node_finished / 图表配置
    D-->>P: event: message（答案 chunk）
    P-->>U: SSE 透传
    U->>U: 累积文本 → 提取 ECharts JSON → 渲染图表
    D-->>P: event: message_end（metadata.retriever_resources）
    P-->>U: 结束事件与会话 ID
    Note over U,R: 商品知识类问题由 Dify 调用 RAGFlow 检索后生成回答
```

关键设计点：

1. **流式透传**：代理不缓冲完整回答，直接把 Dify 的 `text/event-stream` 交给浏览器；Vercel Edge 与 Vite 中间件都按 chunk 转发，保证「节点进度 → 文字 → 图表」实时出现。
2. **客户端解析图表**：Dify echarts 插件把 option 当文本拼进回答，前端 `src/lib/charts.ts` 扫描围栏代码块与裸 JSON（括号配对，兼容流式半截 JSON），把合法 ECharts option 抽出来渲染成可交互图表，并从正文中移除原始 JSON，避免"大段代码"影响阅读。
3. **工作流进度可视化**：监听 Dify 的 `node_started` / `node_finished` 事件，在消息上方展示「用户意图分析 → 生成 SQL → 数据查询 → 生成图表」等步骤及耗时状态；结束后自动折叠为「已完成 N 步分析」。
4. **知识来源**：消费 `message_end` 中的 `retriever_resources`，渲染文档标题、所属知识库、相关度与片段摘要。
5. **无密钥前端**：`DIFY_API_KEY` 只存在于服务端环境变量；`/api/config` 只暴露是否已配置、是否需要体验码等公开信息。体验码弹窗提交时先调用 `/api/verify` 即时校验，避免填错后要等到提问失败才发现。
6. **多轮会话**：`message_end` 返回的 `conversation_id` 会保存在当前会话中，下一轮请求自动回传；本地历史记录与会话 ID 一并存入 `localStorage`。
7. **优雅降级**：未配置 Dify 时自动进入演示模式（`src/lib/demo.ts` 内置趋势 / 占比 / 排行 / 知识问答四类示例，含步骤动画、图表与来源），方便访客先体验界面与交互。

## 目录结构

```text
ecommerce-ai-analyst/
├─ api/                      # Vercel Edge Functions（生产环境入口）
│  ├─ chat.ts                #   POST /api/chat → 转发 Dify 流式对话
│  ├─ config.ts              #   GET  /api/config → 前端公开配置
│  └─ verify.ts              #   POST /api/verify → 体验码即时校验
├─ shared/
│  └─ proxy.ts               # 代理核心逻辑（校验、体验码、SSE 透传、错误映射）
├─ src/
│  ├─ App.tsx                # 会话状态机、发送/停止/重试、配置加载
│  ├─ components/
│  │  ├─ Sidebar.tsx         # 会话历史、状态卡
│  │  ├─ EmptyState.tsx      # 欢迎页、流程条、示例问题
│  │  ├─ MessageBubble.tsx   # 消息渲染、来源、错误重试
│  │  ├─ ChartBlock.tsx      # ECharts 懒加载渲染、下载 PNG、查看配置
│  │  ├─ WorkflowSteps.tsx   # 工作流步骤进度
│  │  ├─ Composer.tsx        # 输入框、快捷键、字数限制
│  │  ├─ Markdown.tsx        # Markdown + 代码块复制
│  │  └─ AccessDialog.tsx    # 体验码弹窗
│  ├─ lib/
│  │  ├─ dify.ts             # SSE 解析与 Dify 事件映射
│  │  ├─ charts.ts           # 从回答文本提取 ECharts option
│  │  ├─ demo.ts             # 演示模式脚本数据
│  │  ├─ storage.ts          # localStorage 会话持久化
│  │  └─ types.ts            # 数据类型
│  └─ styles.css             # 设计系统与响应式样式
├─ dify/
│  ├─ ecommerce-analyst.workflow.yml   # 脱敏后的 Dify DSL
│  └─ README.md              # 工作流说明与导入配置
├─ ragflow/
│  ├─ README.md              # RAGFlow 接入指南
│  └─ dify_adapter/          # RAGFlow → Dify 外部知识库适配器
├─ docs/
│  ├─ DEPLOY.md              # 本地 / Vercel 部署与排障
│  ├─ ARCHITECTURE.md        # 本文档
│  └─ images/                # README 截图
├─ vite.config.ts            # Vite + 本地 /api 中间件
├─ vercel.json               # Vercel 构建配置
└─ .env.example              # 环境变量模板
```

## 扩展方向

- **限流与配额**：在 `shared/proxy.ts` 接入 Upstash Redis / Vercel KV，按 IP 或体验码限制每日提问次数。
- **真正的登录态**：体验码只是轻量门槛，可换成 Auth0 / Clerk / Supabase Auth，或直接用 Vercel 的 Deployment Protection。
- **更多图表类型**：目前按需注册了 line / bar / pie；如需散点、漏斗、仪表盘，在 `ChartBlock.tsx` 的 `echarts.use([...])` 中补充即可。
- **文件上传**：工作流 YAML 中 `file_upload.enabled` 目前为 `false`，如需支持上传报表截图，可在前端增加上传并转发 Dify 的 `files` 参数。
- **多工作流切换**：`/api/chat` 可按 header / 路由选择不同的 Dify 应用 Key，扩展成分析工作台。
