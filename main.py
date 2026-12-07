from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from services.tts_service import generate_speech, get_available_voices
from services.ai_service import polish_script
from pathlib import Path

app = FastAPI(title="ProVoice Studio API")

@app.get("/api/download/{filename}")
async def download_file(filename: str):
    file_path = Path("outputs") / Path(filename).name
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="File not found.")
    return FileResponse(
        path=file_path,
        filename=file_path.name,
        media_type="application/octet-stream",
        content_disposition_type="attachment",
    )

# Serve static frontend files and generated audio outputs
app.mount("/static", StaticFiles(directory="static"), name="static")
app.mount("/outputs", StaticFiles(directory="outputs"), name="outputs")

class TTSRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=15000)
    voice: str = "en-US-AndrewNeural"
    rate: str = "-5%"
    pitch: str = "-2Hz"

class PolishRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=15000)
    tone: str = "executive"

@app.get("/")
async def serve_ui():
    return FileResponse("static/index.html")

@app.get("/api/voices")
async def list_voices():
    try:
        voices = await get_available_voices()
        return {"voices": voices}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/generate")
async def create_audio(req: TTSRequest):
    try:
        result = await generate_speech(
            text=req.text,
            voice=req.voice,
            rate=req.rate,
            pitch=req.pitch,
        )
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/polish")
async def polish_text(req: PolishRequest):
    try:
        polished = polish_script(req.text, req.tone)
        return {"polished_text": polished}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/download/{filename}")
async def download_file(filename: str):
    file_path = Path("outputs") / Path(filename).name
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="File not found.")
    return FileResponse(
        path=file_path,
        filename=file_path.name,
        media_type="application/octet-stream",
        content_disposition_type="attachment",
    )
if __name__ == "__main__":
    import webbrowser
    import uvicorn

    webbrowser.open("http://127.0.0.1:8000")
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)