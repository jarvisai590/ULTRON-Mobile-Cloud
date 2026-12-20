import os
from urllib.parse import quote

import httpx
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

app = FastAPI(title="ULTRON AI", version="2.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "capacitor://localhost",
        "http://localhost",
        "https://localhost",
        "http://localhost:5173",
    ],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

API_KEY = os.getenv("OPENROUTER_API_KEY", "")
MODEL = os.getenv("OPENROUTER_MODEL", "openrouter/auto")
API_URL = "https://openrouter.ai/api/v1/chat/completions"

SUPABASE_URL = os.getenv("SUPABASE_URL", "").rstrip("/")
SUPABASE_KEY = os.getenv("SUPABASE_SECRET_KEY", "")


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=10000)
    session_id: str = Field(default="default", min_length=1, max_length=120)


def database_headers():
    if not SUPABASE_URL or not SUPABASE_KEY:
        raise HTTPException(503, "Supabase is not configured")

    return {
        "apikey": SUPABASE_KEY,
        "Authorization": f"Bearer {SUPABASE_KEY}",
        "Content-Type": "application/json",
    }


async def load_memory(session_id):
    url = f"{SUPABASE_URL}/rest/v1/ultron_messages"

    async with httpx.AsyncClient(timeout=30) as client:
        response = await client.get(
            url,
            headers=database_headers(),
            params={
                "session_id": f"eq.{session_id}",
                "select": "role,content",
                "order": "created_at.desc",
                "limit": "10",
            },
        )
        response.raise_for_status()
        return list(reversed(response.json()))


async def save_memory(session_id, user_message, assistant_message):
    url = f"{SUPABASE_URL}/rest/v1/ultron_messages"

    records = [
        {
            "session_id": session_id,
            "role": "user",
            "content": user_message,
        },
        {
            "session_id": session_id,
            "role": "assistant",
            "content": assistant_message,
        },
    ]

    async with httpx.AsyncClient(timeout=30) as client:
        response = await client.post(
            url,
            headers={
                **database_headers(),
                "Prefer": "return=minimal",
            },
            json=records,
        )
        response.raise_for_status()


@app.get("/")
def home():
    return {"name": "ULTRON AI", "status": "online"}


@app.get("/health")
def health():
    return {
        "status": "healthy",
        "memory": "supabase",
    }


@app.post("/api/chat")
async def chat(data: ChatRequest):
    message = data.message.strip()
    if not message:
        raise HTTPException(400, "Message is empty")

    if not API_KEY:
        raise HTTPException(503, "OpenRouter API key not configured")

    try:
        history = await load_memory(data.session_id)

        messages = [
            {
                "role": "system",
                "content": (
                    "You are ULTRON, a helpful AI assistant. "
                    "Communicate naturally and support Bengali, "
                    "English and Hindi."
                ),
            },
            *history,
            {"role": "user", "content": message},
        ]

        async with httpx.AsyncClient(timeout=60) as client:
            response = await client.post(
                API_URL,
                headers={
                    "Authorization": f"Bearer {API_KEY}",
                    "Content-Type": "application/json",
                    "X-Title": "ULTRON AI",
                },
                json={
                    "model": MODEL,
                    "messages": messages,
                },
            )
            response.raise_for_status()

        result = response.json()
        answer = result["choices"][0]["message"]["content"]

        if not isinstance(answer, str) or not answer.strip():
            raise HTTPException(502, "Empty AI response")

        await save_memory(data.session_id, message, answer)

        return {
            "reply": answer,
            "session_id": data.session_id,
            "memory": "saved",
        }

    except HTTPException:
        raise
    except httpx.HTTPStatusError as error:
        print("External service error:", error.response.status_code)
        raise HTTPException(502, "Cloud service request failed")
    except httpx.RequestError:
        raise HTTPException(502, "Cloud connection failed")
    except Exception as error:
        print("ULTRON error:", str(error))
        raise HTTPException(500, "Internal server error")


@app.get("/api/memory/{session_id}")
async def get_memory(session_id: str):
    if not session_id or len(session_id) > 120:
        raise HTTPException(400, "Invalid session ID")

    url = f"{SUPABASE_URL}/rest/v1/ultron_messages"

    try:
        async with httpx.AsyncClient(timeout=30) as client:
            response = await client.get(
                url,
                headers=database_headers(),
                params={
                    "session_id": f"eq.{session_id}",
                    "select": "role,content,created_at",
                    "order": "created_at.asc",
                    "limit": "100",
                },
            )
            response.raise_for_status()

        return {
            "session_id": session_id,
            "messages": response.json(),
        }

    except HTTPException:
        raise
    except httpx.HTTPError:
        raise HTTPException(502, "Could not load cloud memory")


@app.delete("/api/memory/{session_id}")
async def clear_memory(session_id: str):
    if not session_id or len(session_id) > 120:
        raise HTTPException(400, "Invalid session ID")

    url = f"{SUPABASE_URL}/rest/v1/ultron_messages"

    try:
        async with httpx.AsyncClient(timeout=30) as client:
            response = await client.delete(
                url,
                headers=database_headers(),
                params={"session_id": f"eq.{session_id}"},
            )
            response.raise_for_status()

        return {"status": "cleared"}

    except HTTPException:
        raise
    except httpx.HTTPError:
        raise HTTPException(502, "Could not clear cloud memory")


# ULTRON_SAFE_UPGRADE_V1
from typing import Literal

class MemoryRestoreRequest(BaseModel):
    messages: list[dict] = Field(min_length=1, max_length=100)

class CodingRequest(BaseModel):
    task: str = Field(min_length=3, max_length=4000)
    code: str = Field(default="", max_length=12000)

@app.get("/api/memory/{session_id}/backup")
async def backup_memory(session_id: str):
    if not session_id or len(session_id) > 120:
        raise HTTPException(400, "Invalid session ID")
    url = f"{SUPABASE_URL}/rest/v1/ultron_messages"
    try:
        async with httpx.AsyncClient(timeout=30) as client:
            response = await client.get(
                url,
                headers=database_headers(),
                params={
                    "session_id": f"eq.{session_id}",
                    "select": "role,content,created_at",
                    "order": "created_at.asc",
                    "limit": "100",
                },
            )
            response.raise_for_status()
        return {"session_id": session_id, "messages": response.json()}
    except HTTPException:
        raise
    except httpx.HTTPError:
        raise HTTPException(502, "Backup could not be created")

@app.post("/api/memory/{session_id}/restore")
async def restore_memory(session_id: str, data: MemoryRestoreRequest):
    if not session_id or len(session_id) > 120:
        raise HTTPException(400, "Invalid session ID")

    records = []
    for item in data.messages:
        role = item.get("role")
        content = item.get("content")
        if role not in ("user", "assistant") or not isinstance(content, str):
            raise HTTPException(400, "Invalid backup message")
        content = content.strip()
        if not content or len(content) > 10000:
            raise HTTPException(400, "Invalid message content")
        records.append({
            "session_id": session_id,
            "role": role,
            "content": content,
        })

    url = f"{SUPABASE_URL}/rest/v1/ultron_messages"
    try:
        async with httpx.AsyncClient(timeout=45) as client:
            response = await client.post(
                url,
                headers={**database_headers(), "Prefer": "return=minimal"},
                json=records,
            )
            response.raise_for_status()
        return {"status": "restored", "count": len(records),
                "mode": "append"}
    except HTTPException:
        raise
    except httpx.HTTPError:
        raise HTTPException(502, "Restore failed")

@app.post("/api/coding")
async def coding_assistant(data: CodingRequest):
    if not API_KEY:
        raise HTTPException(503, "OpenRouter API key not configured")
    task = data.task.strip()
    if not task:
        raise HTTPException(400, "Coding task is empty")

    prompt = (
        "You are ULTRON Coding Assistant. Help with programming, "
        "debugging, explanations and safe code changes. "
        "Never claim to have executed code or changed files. "
        "Do not provide commands that delete user data or expose secrets. "
        "Explain proposed changes and ask the user to review before applying. "
        "The user works in Android Termux. Reply in the language used by the user. "
        "\n\nTask:\n" + task +
        "\n\nExisting code (may be empty):\n" + data.code
    )
    try:
        async with httpx.AsyncClient(timeout=90) as client:
            response = await client.post(
                API_URL,
                headers={
                    "Authorization": f"Bearer {API_KEY}",
                    "Content-Type": "application/json",
                    "X-Title": "ULTRON Coding Assistant",
                },
                json={
                    "model": MODEL,
                    "messages": [
                        {"role": "system",
                         "content": "You are a careful coding assistant."},
                        {"role": "user", "content": prompt},
                    ],
                },
            )
            response.raise_for_status()
        answer = response.json()["choices"][0]["message"]["content"]
        if not isinstance(answer, str) or not answer.strip():
            raise HTTPException(502, "Empty coding response")
        return {"reply": answer}
    except HTTPException:
        raise
    except httpx.HTTPError:
        raise HTTPException(502, "Coding service request failed")
    except Exception:
        raise HTTPException(502, "Could not generate coding response")
