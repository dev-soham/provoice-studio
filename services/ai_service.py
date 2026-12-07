import os
from dotenv import load_dotenv
from google.genai import Client, types

load_dotenv()


def polish_script(text: str, tone: str = "executive") -> str:
    """Rewrites a draft script for natural, professional spoken delivery."""
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        raise ValueError("GEMINI_API_KEY is not set in your .env file.")

    client = Client(api_key=api_key)
    try:
        response = client.models.generate_content(
            model="gemini-3.5-flash-lite",
            contents=text,
            config=types.GenerateContentConfig(
                system_instruction=(
                    f"You are an expert voiceover script editor. Rewrite the user's text "
                    f"into a clean, natural, {tone}-tone spoken script. Use clear punctuation "
                    f"for natural breathing pauses. Return ONLY the rewritten script with no "
                    f"extra commentary or markdown."
                ),
                temperature=0.4,
            ),
        )
        return response.text.strip()
    finally:
        client.close()