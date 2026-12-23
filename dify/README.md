# Dify 工作流：电商 AI 智能分析师

本目录包含从本地 Dify 导出的 DSL 文件 [`ecommerce-analyst.workflow.yml`](./ecommerce-analyst.workflow.yml)（应用模式：**Chatflow / advanced-chat**），以及导入后需要重新配置的项。

> 公开版本已把数据库密码与知识库 ID 替换为占位符（`YOUR_DB_PASSWORD`、`YOUR_DATASET_ID`），导入后请按下面步骤改成你自己的配置。

## 一、工作流做了什么

```text
开始
 └─ 用户意图分析（LLM）
     └─ JSON 解析（json_process）
         └─ 条件分支
             ├─ 数据分析类（sales_analysis / product_query 中的 SQL 分支）
             │   ├─ 读取数据库表结构与示例数据（db_query）
             │   ├─ 根据用户问题生成 SQL（LLM）
             │   ├─ 执行 SQL（db_query）
             │   ├─ 判断结果是否适合画图，并选择 line / bar / pie（LLM）
             │   ├─ 按类型调用 ECharts 插件生成图表配置（pie_chart / line_chart / bar_chart）
             │   ├─ 整合图输出（Code 节点，把图表配置拼进回答）
             │   └─ 直接回复（分析结论 + 图表配置文本）
             ├─ 商品知识类（product_query）
             │   ├─ 知识检索（Dify 知识库，可替换为 RAGFlow 外部知识库）
             │   └─ 基于检索结果生成回答（LLM）→ 直接回复
             └─ 其他问题（ELSE）
                 └─ 大模型直接回复（LLM）→ 直接回复
```

前端并不会把图表配置当成文字展示：`src/lib/charts.ts` 会识别回答中的 ECharts option JSON，剥离后交给 `ChartBlock` 用 ECharts 重新渲染成可交互图表。

## 二、依赖插件

导入时 Dify 会提示安装以下插件（版本为导出时的版本，可安装更新版本）：

| 插件 | 版本 | 用途 |
| --- | --- | --- |
| `langgenius/tongyi` | 0.3.0 | 通义千问模型 Provider（示例中使用 `qwen4-max`） |
| `junjiem/db_query` | 0.0.11 | 连接 MySQL 并执行 SQL |
| `langgenius/echarts` | 0.0.4 | 生成折线图 / 柱状图 / 饼图配置 |
| `langgenius/json_process` | 0.0.5 | 解析意图识别 LLM 输出的 JSON |

> `qwen4-max` 可能是导出环境中的自定义模型名。导入后请把各 LLM 节点的模型改成你环境中已配置的模型（如 `qwen-max`、`qwen-plus`、`deepseek-chat` 等）。

## 三、导入步骤

1. 打开 Dify 控制台 → **工作室** → **导入 DSL 文件** → 选择 `dify/ecommerce-analyst.workflow.yml`。
2. 按提示安装上表依赖插件。
3. 修改数据库连接（搜索 `YOUR_DB_PASSWORD`，共有 4 处 `db_query` 工具节点）：
   - `db_host`：Dify 用 Docker 部署时填 `host.docker.internal`；MySQL 在其他机器时填其内网 / 公网地址
   - `db_port`：默认 `3306`
   - `db_name`：示例为 `sales_analysis_db`，改成你的电商业务库
   - `db_username` / `db_password`：改成你的账号密码
4. 修改「知识检索」节点：删除占位的 `YOUR_DATASET_ID`，重新选择你自己的知识库。
   - 用 Dify 内置知识库：直接把商品手册、售后政策等文档上传到知识库即可。
   - 想实时调用 **RAGFlow**：见 [`../ragflow/README.md`](../ragflow/README.md)，把该节点替换为「外部知识库检索」节点。
5. 把各 LLM 节点的模型改成你已配置好的模型，必要时调整温度、上下文变量。
6. 点击右上角 **发布** → **更新**。
7. 左侧 **访问 API** → **API 密钥** → 创建密钥，得到 `app-xxxxxxxx`，填入前端的 `DIFY_API_KEY`。

> 工作流通过 `information_schema` 动态读取表结构，不需要在提示词里硬编码表名；只要数据库可连接、有业务表与注释即可运行。建议给数据库账号只授予只读权限（`SELECT`），避免 LLM 生成的 SQL 误改数据。

## 四、本地验证工作流

发布后可以在 Dify 页面直接提问验证：

- 「最近 7 天销售额的每日趋势是怎样的？」→ 应走 SQL + 折线图分支
- 「各品类销售额占比是多少？」→ 应走 SQL + 饼图分支
- 「主推商品有哪些核心卖点？」→ 应走知识检索分支

如果前端能正常对话但看不到图表，请检查回答中是否包含 ECharts option JSON（点击回答下方的「查看 ECharts 配置」或打开浏览器控制台排查）。
