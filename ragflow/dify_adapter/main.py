"""
RAGFlow → Dify 外部知识库适配器
================================

Dify 的「外部知识库」要求实现一个简单的检索协议：

    POST /retrieval
    Authorization: Bearer <API_KEY>
    {
      "knowledge_id": "知识库 ID",
      "query": "用户问题",
      "retrieval_setting": { "top_k": 4, "score_threshold": 0.5 }
    }

    响应：
    { "records": [ { "content": "...", "score": 0.86, "title": "...", "metadata": {...} } ] }

本文件把该协议翻译为 RAGFlow 的 `/api/v1/retrieval` 接口，
让 Dify 工作流里的知识检索节点可以直接调用 RAGFlow 的解析与检索能力。

运行：
    pip install -r requirements.txt
    uvicorn main:app --host 0.0.0.0 --port 8090

环境变量：
    RAGFLOW_BASE_URL   RAGFlow 地址，默认 http://127.0.0.1
    RAGFLOW_API_KEY    RAGFlow 控制台「API」页面创建的密钥
    ADAPTER_API_KEY    适配器自身的鉴权密钥（填到 Dify 外部知识库 API Key）
    DATASET_MAP        可选 JSON，把 knowledge_id 映射为 RAGFlow dataset id 列表，
                       例如 {"ecommerce-kb": ["dataset-id-1", "dataset-id-2"]}
                       未配置时直接把 knowledge_id 当作单个 dataset id 使用
"""

from __future__ import annotations

import json
import os
from typing import Optional

import requests
from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel, Field

RAGFLOW_BASE_URL = os.getenv("RAGFLOW_BASE_URL", "http://127.0.0.1").rstrip("/")
RAGFLOW_API_KEY = os.getenv("RAGFLOW_API_KEY", "")
ADAPTER_API_KEY = os.getenv("ADAPTER_API_KEY", "")

try:
    DATASET_MAP: dict[str, list[str]] = json.loads(os.getenv("DATASET_MAP", "{}"))
except json.JSONDecodeError:
    DATASET_MAP = {}

app = FastAPI(title="RAGFlow → Dify External Knowledge Adapter", version="1.0.0")


class RetrievalSetting(BaseModel):
    top_k: int = Field(default=4, ge=1, le=20)
    score_threshold: float = Field(default=0.0, ge=0.0, le=1.0)


class RetrievalRequest(BaseModel):
    knowledge_id: str
    query: str
    retrieval_setting: RetrievalSetting = Field(default_factory=RetrievalSetting)


@app.get("/health")
def health() -> dict:
    return {
        "status": "ok",
        "ragflow_configured": bool(RAGFLOW_BASE_URL and RAGFLOW_API_KEY),
    }


@app.post("/retrieval")
def retrieval(
    req: RetrievalRequest,
    authorization: Optional[str] = Header(default=None),
) -> dict:
    if ADAPTER_API_KEY and authorization != f"Bearer {ADAPTER_API_KEY}":
        raise HTTPException(status_code=401, detail="invalid api key")

    if not RAGFLOW_API_KEY:
        raise HTTPException(status_code=500, detail="RAGFLOW_API_KEY is not configured")

    dataset_ids = DATASET_MAP.get(req.knowledge_id, [req.knowledge_id])
    top_k = req.retrieval_setting.top_k

    payload = {
        "question": req.query,
        "dataset_ids": dataset_ids,
        # RAGFlow 不同版本参数略有差异：top_k 控制返回条数，similarity_threshold 为相似度阈值
        "top_k": max(top_k * 2, 10),
        "page": 1,
        "page_size": top_k,
        "similarity_threshold": req.retrieval_setting.score_threshold or 0.1,
        "vector_similarity_weight": 0.3,
    }

    try:
        upstream = requests.post(
            f"{RAGFLOW_BASE_URL}/api/v1/retrieval",
            headers={
                "Authorization": f"Bearer {RAGFLOW_API_KEY}",
                "Content-Type": "application/json",
            },
            json=payload,
            timeout=30,
        )
    except requests.RequestException as exc:
        raise HTTPException(status_code=502, detail=f"RAGFlow unreachable: {exc}") from exc

    if upstream.status_code != 200:
        raise HTTPException(
            status_code=502,
            detail=f"RAGFlow error {upstream.status_code}: {upstream.text[:300]}",
        )

    body = upstream.json()
    if body.get("code") not in (0, None):
        raise HTTPException(status_code=502, detail=f"RAGFlow error: {body.get('message')}")

    chunks = (body.get("data") or {}).get("chunks") or []
    records = []
    for chunk in chunks:
        score = float(chunk.get("similarity") or 0)
        if score < req.retrieval_setting.score_threshold:
            continue
        records.append(
            {
                "content": chunk.get("content") or chunk.get("content_with_weight") or "",
                "score": score,
                "title": chunk.get("document_keyword")
                or chunk.get("document_name")
                or chunk.get("document_id")
                or "RAGFlow 知识片段",
                "metadata": {
                    "source": "ragflow",
                    "document_id": chunk.get("document_id", ""),
                    "dataset_id": chunk.get("dataset_id", ""),
                },
            }
        )

    records.sort(key=lambda item: item["score"], reverse=True)
    return {"records": records[:top_k]}
