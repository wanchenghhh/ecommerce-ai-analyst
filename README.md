# 电商 AI 智能分析师 · Analytics Copilot

> 用自然语言问电商数据，自动返回 **SQL 查询结果 + 可交互 ECharts 图表 + 经营结论**；商品知识类问题由 **RAG** 检索回答。
> 编排层用 **Dify 工作流**，知识层可接 **RAGFlow**，前端是一个可一键部署到 **Vercel** 的对话式分析工作台。

[![License: MIT](https://img.shields.io/badge/License-MIT-3557F6.svg)](./LICENSE)
![React](https://img.shields.io/badge/React-18-149ECA.svg)
![Vite](https://img.shields.io/badge/Vite-6-646CFF.svg)
![Dify](https://img.shields.io/badge/Dify-Chatflow-1C64F2.svg)
![Vercel](https://img.shields.io/badge/Deploy-Vercel-000000.svg)

![首页](docs/images/home.png)

## ✨ 为什么做这个项目

Dify 自带的工作流调试页面适合开发，但不适合直接发给别人体验：没有业务化的欢迎页、图表只是文本、也没法方便地分享链接。

这个项目把本地 Dify 中的「电商 AI 智能分析师」工作流完整包装成一个开源项目：

- 🗣 **对话式数据分析**：提问「最近 7 天销售额趋势」「各品类销售额占比」，工作流自动识别意图 → 生成 SQL → 查询 MySQL → 生成图表
- 📊 **图表还原**：Dify 的 echarts 插件输出的是 option JSON 文本，前端自动提取并渲染为可缩放的 ECharts 图表，支持下载 PNG、查看 / 复制配置
- ⏱ **工作流进度可视化**：基于 Dify 流式事件展示「意图分析 → 生成 SQL → 数据查询 → 生成图表」实时步骤
- 📚 **知识来源可追溯**：商品卖点、售后政策等问题走知识检索，展示引用文档、知识库与相关度（可接 RAGFlow）
- 💬 **完整会话体验**：流式输出、停止生成、失败重试、多轮上下文、本地历史记录、Markdown 渲染、移动端适配
- 🧪 **演示模式**：未配置 Dify 时自动使用内置示例数据，任何人打开页面都能先体验交互与图表
- 🔒 **密钥不进浏览器**：`/api/chat` 服务端代理转发 Dify API，支持公开演示体验码、请求校验与长度限制

| 数据分析 + ECharts 图表 | 知识检索与来源 |
| --- | --- |
| ![图表](docs/images/chat-chart.png) | ![知识来源](docs/images/knowledge-sources.png) |

> 以上截图来自**演示模式**（内置虚构示例数据），连接真实 Dify 后查询的是你自己的数据库。

## 🧠 系统架构

```mermaid
flowchart LR
    U["浏览器<br/>React + ECharts"] -->|"POST /api/chat（SSE）"| P["同源代理<br/>Vercel Edge / Vite 中间件"]
    P -->|"Bearer API Key<br/>/v1/chat-messages"| D["Dify 工作流"]

    subgraph Dify 工作流
        I["意图识别"] --> B{"路由"}
        B -->|"经营数据"| S["Text-to-SQL"]
        S --> DB[("MySQL 电商库")]
        S --> C["ECharts 图表生成"]
        B -->|"商品知识"| K["知识检索"]
        B -->|"其他"| L["LLM 直接回答"]
    end

    K -.->|"外部知识库 API / 适配器"| R["RAGFlow 知识库"]
```

更详细的请求时序与模块职责见 [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md)。

## 🚀 快速开始（本地）

### 1. 准备 Dify 工作流

按 [`dify/README.md`](./dify/README.md) 将 [`dify/ecommerce-analyst.workflow.yml`](./dify/ecommerce-analyst.workflow.yml) 导入本地 Dify：

- 安装依赖插件（通义千问 Provider、`db_query`、`echarts`、`json_process`）
- 修改 4 处数据库连接参数（搜索 `YOUR_DB_PASSWORD`）
- 为「知识检索」节点重新选择知识库（替换 `YOUR_DATASET_ID`）
- 把 LLM 节点的模型改成你环境中可用的模型
- 发布应用，并在「访问 API」中创建 API Key

### 2. 配置并启动前端

```bash
git clone https://github.com/your-github/ecommerce-ai-analyst.git
cd ecommerce-ai-analyst
npm install
cp .env.example .env.local
```

编辑 `.env.local`：

```dotenv
DIFY_API_BASE=http://127.0.0.1/v1
DIFY_API_KEY=app-你的Dify应用密钥
```

```bash
npm run dev
```

打开 <http://127.0.0.1:5173>，右上角显示 **Dify 在线** 即可开始提问。

> 还没配置 Dify？直接启动也没关系——页面会自动进入**演示模式**，点击示例问题即可预览完整交互与图表。

### 3. 接入 RAGFlow（可选）

工作流中的知识检索节点默认使用 Dify 内置知识库；想实时调用 RAGFlow 的深度文档解析与混合检索：

1. 在 RAGFlow 中创建知识库并上传商品手册 / 客服 FAQ / 运营口径文档；
2. 启动 [`ragflow/dify_adapter`](./ragflow/dify_adapter/main.py) 适配器；
3. 在 Dify 中添加外部知识库 API 与外部知识库，并把「知识检索」节点替换为「外部知识库检索」。

完整步骤见 [`ragflow/README.md`](./ragflow/README.md)。

## ☁️ 发布到 Vercel（公开在线体验）

> **关键前提**：Vercel 的函数运行在云端，访问不到你电脑的 `127.0.0.1`。需要先给本地 Dify 一个公网 HTTPS 地址（内网穿透或云服务器部署）。

1. **把本地 Dify 暴露到公网**（临时演示最快）：

   ```bash
   cloudflared tunnel --url http://localhost:80
   # 得到 https://xxxx.trycloudflare.com
   ```

2. **推送到 GitHub**（见下方「发布到 GitHub」）。
3. 打开 <https://vercel.com/new> 导入仓库（自动识别 Vite），添加环境变量：

   | 变量 | 值 | 必填 |
   | --- | --- | --- |
   | `DIFY_API_BASE` | `https://xxxx.trycloudflare.com/v1` | ✅ |
   | `DIFY_API_KEY` | `app-xxxxxxxx` | ✅ |
   | `DEMO_ACCESS_CODE` | 自定的体验码，可留空 | 推荐 |
   | `APP_NAME` | `电商 AI 智能分析师` | 可选 |
   | `VITE_REPO_URL` | 你的 GitHub 仓库链接 | 可选 |

4. 点击 **Deploy**。访问 `https://<你的项目>.vercel.app` 即可分享给朋友体验。
5. 修改环境变量或隧道地址后，需要在 Vercel 中 **Redeploy** 才会生效。

更详细的隧道方案对比、安全清单、排障表见 [`docs/DEPLOY.md`](./docs/DEPLOY.md)。

### 公开演示安全提示

- 设置 `DEMO_ACCESS_CODE`，避免链接被转发后无限刷模型额度；这属于轻量门槛，不是强认证。
- 数据库账号只授予 **只读（SELECT）** 权限；演示用 Dify API Key 单独创建，便于随时吊销。
- 临时 Quick Tunnel 用完及时关闭；长期运行建议把 Dify 部署到云服务器并使用固定域名。
- `.env.local`、数据库密码、Dify Key 永不入仓；导出的工作流 YAML 已用占位符脱敏。

## 🗂 项目结构

```text
ecommerce-ai-analyst/
├─ api/                  # Vercel Edge Functions：/api/chat、/api/config
├─ shared/proxy.ts       # 代理核心（鉴权、体验码、SSE 透传、错误映射）
├─ src/                  # React 前端（组件、SSE 解析、图表提取、演示模式）
├─ dify/                 # 脱敏工作流 YAML + 导入说明
├─ ragflow/              # RAGFlow 接入指南 + Dify 外部知识库适配器
├─ docs/                 # 架构、部署、截图
├─ vercel.json
└─ .env.example
```

## 🛠 常用命令

```bash
npm run dev        # 本地开发（同时启用 /api 本地代理）
npm run build      # 类型检查 + 生产构建
npm run preview    # 预览构建产物（注意：vite preview 不含 /api，本地调试请用 npm run dev）
npm run typecheck  # 仅 TypeScript 类型检查
```

## 🗺 Roadmap

- [ ] 接入 Upstash Redis 做按 IP 的每日配额限流
- [ ] 支持上传 CSV / 截图作为分析输入（Dify 文件上传）
- [ ] 多 Dify 应用切换（不同数据集、不同分析主题）
- [ ] 会话导出为 Markdown / 报告图片
- [ ] 可选的登录态（Supabase / Clerk）与用户级会话云同步

## 🤝 发布到 GitHub

```bash
git init
git add .
git commit -m "feat: ecommerce AI analyst with Dify workflow and Vercel frontend"
git branch -M main
git remote add origin https://github.com/<你的用户名>/ecommerce-ai-analyst.git
git push -u origin main
```

推送后记得把 `src/lib/links.ts` 中的默认仓库地址、README 中的 `your-github` 替换成你的 GitHub 用户名（或在 Vercel 设置 `VITE_REPO_URL`）。

## 📄 License

[MIT](./LICENSE)

> 本项目仅提供前端包装与工作流示例，演示模式中的数据均为虚构；工作流涉及数据库查询，请自行评估并在生产环境使用只读账号与必要的权限控制。
