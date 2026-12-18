import os
from collections import defaultdict

import httpx
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

app = FastAPI(title="ULTRON AI", version="1.0.0")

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

memory = defaultdict(list)


class ChatRequest(BaseModel):
    message: str
    session_id: str = "default"


@app.get("/")
def home():
    return {"name": "ULTRON AI", "status": "online"}


@app.get("/health")
def health():
    return {"status": "healthy"}


@app.post("/api/chat")
async def chat(data: ChatRequest):
    if not data.message.strip():
        raise HTTPException(400, "Message is empty")

    if not API_KEY:
        raise HTTPException(503, "OpenRouter API key not configured")

    messages = list(memory[data.session_id][-10:])
    messages.append({
        "role": "user",
        "content": data.message
    })

    try:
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

        if response.status_code != 200:
            raise HTTPException(
                502,
                "OpenRouter provider request failed"
            )

        result = response.json()
        answer = result["choices"][0]["message"]["content"]

        if not isinstance(answer, str) or not answer.strip():
            raise HTTPException(502, "Empty AI response")

        memory[data.session_id].extend([
            {"role": "user", "content": data.message},
            {"role": "assistant", "content": answer},
        ])

        memory[data.session_id] = memory[data.session_id][-20:]

        return {
            "reply": answer,
            "session_id": data.session_id
        }

    except httpx.RequestError:
        raise HTTPException(502, "OpenRouter connection failed")


@app.delete("/api/memory/{session_id}")
def clear_memory(session_id: str):
    memory.pop(session_id, None)
    return {"status": "cleared"}
