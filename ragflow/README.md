# RAGFlow 知识库接入

在这个项目里，两类问题走不同的链路：

- **经营数据问题**（趋势、排行、占比…）→ Dify 工作流中的 Text-to-SQL + MySQL + ECharts
- **商品 / 运营知识问题**（卖点、成分、售后政策、统计口径…）→ 知识检索（RAG）

我们推荐把商品手册、客服 FAQ、运营口径这类非结构化文档交给 **RAGFlow** 解析和检索：它对 PDF、Word、表格、扫描件有更细致的深度解析（DeepDoc），检索支持向量 + 关键词混合召回，并返回可解释的相似度分数。Dify 负责编排整个对话与工具调用，RAGFlow 负责知识层。

## 方式 A：Dify 外部知识库实时调用 RAGFlow（推荐）

Dify 支持通过「外部知识库 API」把检索请求转发给第三方服务。RAGFlow 的检索接口协议与 Dify 略有不同，因此仓库里附带了一个单文件适配器：[`dify_adapter/main.py`](./dify_adapter/main.py)。

### 1. 准备 RAGFlow 知识库

1. 部署并启动 RAGFlow（官方 docker compose 即可，建议 ≥ 16GB 内存）。
2. 在 RAGFlow 中创建知识库，例如「电商商品与运营知识库」，上传商品手册、客服 FAQ、统计口径说明等文档并完成解析、切片。
3. 在 RAGFlow 的 **API** 页面创建一个 API Key（`ragflow-xxxxxxxx`）。
4. 进入知识库详情页，从 URL 或配置中复制 **Dataset ID**（一串 32 位左右的 ID），后面会用到。

### 2. 启动适配器

```bash
cd ragflow/dify_adapter
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt

# Linux / macOS
export RAGFLOW_BASE_URL=http://127.0.0.1
export RAGFLOW_API_KEY=ragflow-xxxxxxxx
export ADAPTER_API_KEY=adapter-secret        # 自定义，后面填到 Dify
uvicorn main:app --host 0.0.0.0 --port 8090

# Windows PowerShell
# $env:RAGFLOW_BASE_URL="http://127.0.0.1"; $env:RAGFLOW_API_KEY="ragflow-xxx"; $env:ADAPTER_API_KEY="adapter-secret"
# uvicorn main:app --host 0.0.0.0 --port 8090
```

自测：

```bash
curl http://127.0.0.1:8090/health

curl -X POST http://127.0.0.1:8090/retrieval \
  -H "Authorization: Bearer adapter-secret" \
  -H "Content-Type: application/json" \
  -d '{
    "knowledge_id": "你的 RAGFlow Dataset ID",
    "query": "主推修护精华有哪些核心卖点？",
    "retrieval_setting": { "top_k": 4, "score_threshold": 0.4 }
  }'
```

如果 `knowledge_id` 想用更友好的别名（比如 `ecommerce-kb`），可以配置环境变量：

```bash
export DATASET_MAP='{"ecommerce-kb":["dataset-id-1","dataset-id-2"]}'
```

### 3. 在 Dify 中添加外部知识库

1. Dify 控制台 → **知识库** → **外部知识库 API** → 添加：
   - API Endpoint：`http://host.docker.internal:8090`（Dify 在 Docker 中、适配器跑在宿主机时；其他部署填可达地址）
   - API Key：上面设置的 `ADAPTER_API_KEY`
2. 回到 **知识库** → **创建知识库** → 选择 **外部知识库**：
   - 外部知识库 API：选择刚才创建的连接
   - 外部知识库 ID：RAGFlow 的 Dataset ID（或 `DATASET_MAP` 里的别名）
   - 召回测试通过后保存
3. 打开 Dify 工作室中的「电商 AI 智能分析师」工作流，把「知识检索」节点替换为 **外部知识库检索** 节点，绑定这个外部知识库，并保持变量为 `sys.query`、top_k 为 4 左右。
4. 发布更新。之后「商品知识」分支就会实时调用 RAGFlow 的检索能力，前端的「知识来源」卡片会展示 RAGFlow 返回的文档标题与相似度。

> 不同 RAGFlow 版本的 `/api/v1/retrieval` 参数名（`top_k`、`page_size`、`similarity_threshold`）可能略有差异，如返回 400，请对照你所用版本的接口文档微调 `main.py` 中的 `payload`。

## 方式 B：RAGFlow 解析 + Dify 内置知识库（最快跑通）

如果暂时不想额外部署适配器，也可以：

1. 用 RAGFlow 完成文档解析与切片验证，确认召回效果；
2. 直接在 Dify 的「知识库」中上传原始文档（Dify 会用自己的解析器切片，简单场景完全够用）；
3. 保持仓库自带的工作流不动——「知识检索」节点默认使用的就是 Dify 内置知识库。

当前公开的工作流 YAML 默认走方式 B；想完整体验 Dify + RAGFlow 的联动，请按方式 A 接入外部知识库。

## 知识库整理建议

- 把文档拆成三类：**商品知识**（卖点、成分、规格）、**售后政策**、**数据口径**（如「销售额 = 订单实付金额之和，剔除退款订单」），后续路由与排障都更清晰。
- 切片长度建议 300–500 字，保留标题层级；表格类内容尽量转成 Markdown 表格再上传。
- 工作流 LLM 6 节点的提示词要求「只能基于上下文回答，信息不足时明确说明无法回答」，因此知识库覆盖率直接决定回答质量，建议把高频客服问题沉淀进知识库。
