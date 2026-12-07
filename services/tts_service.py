import uuid
from pathlib import Path
import edge_tts

OUTPUT_DIR = Path("outputs")
OUTPUT_DIR.mkdir(exist_ok=True)

async def get_available_voices() -> list[dict]:
    """Fetch English neural voices from edge-tts."""
    voices = await edge_tts.list_voices()
    english_voices = [
        {
            "id": v["ShortName"],
            "name": v["FriendlyName"].replace("Microsoft ", "").replace(" Online (Natural)", ""),
            "gender": v["Gender"],
            "locale": v["Locale"],
        }
        for v in voices
        if v["Locale"].startswith("en-")
    ]
    return english_voices

async def generate_speech(
    text: str,
    voice: str = "en-US-AndrewNeural",
    rate: str = "-5%",
    pitch: str = "-2Hz",
) -> dict:
    """Generates an MP3 audio file and a synced SRT subtitle file."""
    file_id = uuid.uuid4().hex[:10]
    mp3_path = OUTPUT_DIR / f"provoice_{file_id}.mp3"
    srt_path = OUTPUT_DIR / f"provoice_{file_id}.srt"

    communicate = edge_tts.Communicate(text=text, voice=voice, rate=rate, pitch=pitch)
    submaker = edge_tts.SubMaker()

    with open(mp3_path, "wb") as audio_file:
        async for chunk in communicate.stream():
            if chunk["type"] == "audio":
                audio_file.write(chunk["data"])
            elif chunk["type"] in ("WordBoundary", "SentenceBoundary"):
                submaker.feed(chunk)

    srt_content = submaker.get_srt()
    srt_path.write_text(srt_content, encoding="utf-8")

    return {
        "id": file_id,
        "audio_url": f"/outputs/{mp3_path.name}",
        "srt_url": f"/outputs/{srt_path.name}",
        "mp3_filename": mp3_path.name,
        "srt_filename": srt_path.name,
    }