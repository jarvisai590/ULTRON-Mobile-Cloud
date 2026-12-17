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

API_KEY = os.getenv("GEMINI_API_KEY", "")
MODEL = "gemini-2.5-flash"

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
        raise HTTPException(503, "Gemini API key not configured")

    contents = list(memory[data.session_id][-10:])
    contents.append({
        "role": "user",
        "parts": [{"text": data.message}]
    })

    url = (
        "https://generativelanguage.googleapis.com/"
        f"v1beta/models/{MODEL}:generateContent"
    )

    try:
        async with httpx.AsyncClient(timeout=60) as client:
            response = await client.post(
                url,
                params={"key": API_KEY},
                json={"contents": contents}
            )

        if response.status_code != 200:
            raise HTTPException(502, "AI provider request failed")

        result = response.json()
        answer = result["candidates"][0]["content"]["parts"][0]["text"]

        memory[data.session_id].extend([
            {"role": "user", "parts": [{"text": data.message}]},
            {"role": "model", "parts": [{"text": answer}]}
        ])

        memory[data.session_id] = memory[data.session_id][-20:]

        return {"reply": answer, "session_id": data.session_id}

    except httpx.RequestError:
        raise HTTPException(502, "AI connection failed")


@app.delete("/api/memory/{session_id}")
def clear_memory(session_id: str):
    memory.pop(session_id, None)
    return {"status": "cleared"}
