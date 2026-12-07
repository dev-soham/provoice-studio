<img width="1897" height="967" alt="image" src="https://github.com/user-attachments/assets/75643cb8-fae9-4bbf-b672-6fd015f60d9d" />

# ProVoice Studio

![Python](https://img.shields.io/badge/Python-3.10%2B-3776AB?style=for-the-badge&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)
![Web Audio API](https://img.shields.io/badge/Web_Audio_API-6366F1?style=for-the-badge)

**ProVoice Studio** is a full-stack Neural Text-to-Speech (TTS) and Subtitle Workstation built with **FastAPI**, **edge-tts**, **Web Audio API**, and **Google Gemini**. It converts scripts into natural studio-grade voiceovers with real-time waveform playback, vocal EQ mastering, and time-synced `.srt` captions—completely free and locally hosted.

---

## Key Features

- **Neural Voice Synthesis:** Powered by `edge-tts` with instant search and filtering across English accents (`en-US`, `en-GB`, `en-IN`, `en-AU`, and more).
- **Delivery Presets & Prosody Controls:** Switch between **Executive**, **Presenter**, **Documentary**, and **Energetic** presets, or fine-tune **Speaking Rate** (`-30%` to `+30%`) and **Vocal Pitch** (`-15Hz` to `+15Hz`).
- **AI Script Polisher:** Integrated with Google Gemini (`gemini-3.5-flash-lite`) to rewrite rough drafts into smooth, natural spoken scripts with proper breathing pauses.
- **Studio Monitor & Web Audio Mastering:**
  - Interactive, scrubbable HTML5 Canvas waveform visualizer.
  - Real-time **Clarity EQ** toggle applying a 3 kHz vocal presence boost via the Web Audio API (`BiquadFilterNode`).
- **Automated Subtitles & Direct Downloads:** Generates high-quality `.mp3` audio alongside word/sentence-synced `.srt` subtitle files with forced-attachment downloads.
- **Session Takes History:** Keeps a live session log of generated takes with quick-load playback and one-click MP3 download actions.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Backend** | Python, FastAPI, Uvicorn, Pydantic |
| **Speech & Captions** | `edge-tts` (Microsoft Neural Voices & SubMaker) |
| **AI Script Editing** | Google GenAI SDK (`gemini-3.5-flash-lite`) |
| **Frontend** | HTML5, Tailwind CSS, Vanilla JavaScript |
| **Audio Engine** | Browser Web Audio API (`AudioContext`, `BiquadFilterNode`) |

---

## Project Structure

```text
provoice-studio/
├── main.py                  # FastAPI application, static mounts & download routes
├── requirements.txt         # Python dependencies
├── .env.example             # Environment variable template
├── .gitignore               # Excludes venv, .env, and generated audio files
├── services/
│   ├── __init__.py
│   ├── tts_service.py       # Neural TTS synthesis & SRT subtitle generation
│   └── ai_service.py        # Gemini-powered script polishing service
├── static/
│   ├── index.html           # Studio workstation UI
│   ├── styles.css           # Custom dark-studio glassmorphism & slider styles
│   └── app.js               # Waveform rendering, Web Audio EQ & state management
└── outputs/                 # Local storage for generated MP3 and SRT files
```

---

## Getting Started

### 1. Clone the Repository
```bash
git clone [https://github.com/dev-soham/provoice-studio.git](https://github.com/dev-soham/provoice-studio.git)
cd provoice-studio
```

### 2. Create & Activate a Virtual Environment
```bash
python -m venv venv

# Windows:
venv\Scripts\activate

# macOS / Linux:
source venv/bin/activate
```

### 3. Install Dependencies
```bash
pip install -r requirements.txt
```

### 4. Configure Environment Variables (Optional)
The TTS engine works out of the box without any API key. To enable the **AI Polish Script** feature:
1. Get a free API key from [Google AI Studio](https://aistudio.google.com/apikey).
2. Rename `.env.example` to `.env` and add your key:
   ```env
   GEMINI_API_KEY=your_api_key_here
   ```

### 5. Run the Application
```bash
python main.py
```
The server will start at **`http://127.0.0.1:8000/`** and automatically open in your default browser.

---

## API Reference

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/` | Serves the ProVoice Studio web interface |
| `GET` | `/api/voices` | Returns available English neural voices |
| `POST` | `/api/generate` | Synthesizes `.mp3` audio and synced `.srt` subtitles |
| `POST` | `/api/polish` | Rewrites script text for spoken delivery using Gemini |
| `GET` | `/api/download/{filename}` | Streams generated `.mp3` or `.srt` files as downloads |
