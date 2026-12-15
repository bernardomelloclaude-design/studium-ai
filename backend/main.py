import os
import asyncio
import base64
import json
import time
from pathlib import Path
from fastapi import FastAPI, UploadFile, File, Form, HTTPException, Request, Header
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from dotenv import load_dotenv
from google import genai
from google.genai import types
from pypdf import PdfReader
import io
import db

load_dotenv(Path(__file__).parent.parent / ".env")

gemini_client = genai.Client(api_key=os.environ["GEMINI_API_KEY"])

db.init_db()

app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:5174"],
    allow_methods=["*"],
    allow_headers=["*"],
)

NOTES_MODEL = "gemini-3.5-flash"
NOTES_FALLBACK = "gemini-2.5-flash"
MINDMAP_MODELS = ["gemini-3.1-pro-preview", "gemini-2.5-pro", "gemini-2.5-flash"]
IMAGE_MODEL = "gemini-3.1-flash-image"   # Nano Banana 2
IMAGE_FALLBACK = "imagen-4.0-fast-generate-001"

IMAGE_STYLE = "digital art, vibrant colors, educational poster style, high detail, clean composition, no text"

LANGUAGE_NAMES = {
    "pt": "Portuguese (Brazil)",
    "en": "English",
    "es": "Spanish",
    "fr": "French",
}

DETAIL_INSTRUCTIONS = {
    "minimum": "Be very brief. 2-3 key points per section maximum. Short summary.",
    "concise": "Be concise. 3-4 key points per section. Clear and direct.",
    "detailed": "Be detailed. 5-6 key points per section. Include explanations.",
    "comprehensive": "Be comprehensive. 6-7 key points per section. Deep explanations, examples, and connections.",
}

STYLE_INSTRUCTIONS = {
    "study": "Format as general study notes suitable for learning the topic.",
    "exam": "Focus on exam-relevant content. Highlight what's most likely to be tested.",
    "quick": "Quick review format. Bullet points only, no fluff, just essentials.",
    "deep": "Deep dive format. Include nuances, exceptions, and advanced concepts.",
}

FREE_LIMIT = 5
# Teto de gerações por dia somando todas as contas: protege os créditos do Gemini.
DAILY_TOTAL_LIMIT = int(os.environ.get("DAILY_TOTAL_LIMIT", "40"))
MAX_UPLOAD_BYTES = 15 * 1024 * 1024

JSON_CONFIG = types.GenerateContentConfig(response_mime_type="application/json")


def notes_prompt(language: str, detail: str, style: str) -> str:
    lang_name = LANGUAGE_NAMES.get(language, "English")
    return f"""You are an expert study assistant. Generate ALL output in {lang_name}.
Detail level: {DETAIL_INSTRUCTIONS.get(detail, DETAIL_INSTRUCTIONS["detailed"])}
Note style: {STYLE_INSTRUCTIONS.get(style, STYLE_INSTRUCTIONS["study"])}

Analyze the provided content and return a JSON object with EXACTLY this structure:
{{
  "title": "Main topic title",
  "summary": "2-3 sentence overview of the topic",
  "sections": [
    {{
      "heading": "Section title",
      "key_points": ["detailed point 1", "point 2", "point 3", "point 4", "point 5"],
      "visual_concept": "Highly specific image description — describe exactly what to draw, very visual and detailed"
    }}
  ],
  "key_terms": [
    {{ "term": "Term name", "definition": "Clear definition in 1 sentence" }}
  ],
  "exam_tips": [
    "Likely exam question or tip 1",
    "Likely exam question or tip 2",
    "Likely exam question or tip 3"
  ]
}}"""


def mindmap_prompt(language: str) -> str:
    lang_name = LANGUAGE_NAMES.get(language, "English")
    return f"""You are an expert knowledge cartographer who transforms study material into beautifully structured mind maps that help students see the whole subject at a glance. Generate ALL output in {lang_name}.

Analyze the provided content and build a mind map as a JSON object with EXACTLY this structure:

{{
  "root": "Central topic (2-4 words)",
  "branches": [
    {{
      "label": "Main branch",
      "children": [
        {{ "label": "Sub-concept", "children": ["specific detail", "specific detail"] }},
        {{ "label": "Another sub-concept", "children": ["detail"] }}
      ]
    }}
  ]
}}

Structural requirements:
- Exactly 4-7 main branches that together cover the entire topic with no overlap and no gaps
- Every main branch MUST contain 2-4 sub-concept objects (never bare strings at this level)
- Every sub-concept MUST contain 1-3 leaf details as strings — the map must reach 3 levels deep everywhere
- Balance the map: no branch should have more than double the nodes of another

Label style — labels are read at a glance on a diagram, not in a document:
- Root: 2-4 words. Main branches: 1-3 words. Sub-concepts: 2-4 words. Leaf details: 3-6 words
- Every label must carry concrete information ("Chlorophyll absorbs red/blue light"), never generic filler ("Important aspects", "Overview", "Details")
- No punctuation at the end of labels, no numbering, no articles where droppable

Ordering:
- Arrange branches in learning order: definitions/foundations first, then mechanisms/processes, then examples/applications, then implications/connections
- Within each branch, order children from most fundamental to most specific

Return ONLY the JSON object."""


def extract_pdf_text(file_bytes: bytes) -> str:
    reader = PdfReader(io.BytesIO(file_bytes))
    return "\n".join(page.extract_text() or "" for page in reader.pages)


def parse_json_response(text: str) -> dict:
    text = text.strip()
    if text.startswith("```"):
        text = text.split("\n", 1)[-1].rsplit("```", 1)[0].strip()
    return json.loads(text)


def gemini_call_with_retries(model: str, contents: str, retries: int = 3) -> str:
    last_error = None
    for attempt in range(retries + 1):
        try:
            response = gemini_client.models.generate_content(
                model=model, contents=contents, config=JSON_CONFIG,
            )
            return response.text
        except Exception as e:
            last_error = e
            if attempt < retries:
                time.sleep(4 * (attempt + 1))
    raise last_error


def generate_notes_sync(content: str, language: str, detail: str, style: str) -> dict:
    prompt = f"{notes_prompt(language, detail, style)}\n\nContent to analyze:\n{content}"
    try:
        return parse_json_response(gemini_call_with_retries(NOTES_MODEL, prompt, retries=1))
    except Exception as e:
        print(f"Notes with {NOTES_MODEL} failed: {e}")
        return parse_json_response(gemini_call_with_retries(NOTES_FALLBACK, prompt))


def generate_mindmap_sync(content: str, language: str) -> dict | None:
    prompt = f"{mindmap_prompt(language)}\n\nContent to analyze:\n{content}"
    for model in MINDMAP_MODELS:
        try:
            return parse_json_response(gemini_call_with_retries(model, prompt, retries=1))
        except Exception as e:
            print(f"Mind map with {model} failed: {e}")
    return None


def generate_image_sync(concept: str) -> str | None:
    prompt = f"{concept}, {IMAGE_STYLE}"
    # Nano Banana 2 (Gemini image model) — returns the image as inline data
    try:
        response = gemini_client.models.generate_content(
            model=IMAGE_MODEL,
            contents=f"Generate a single image: {prompt}",
        )
        for part in response.candidates[0].content.parts:
            if getattr(part, "inline_data", None) and part.inline_data.data:
                return base64.b64encode(part.inline_data.data).decode("utf-8")
    except Exception as e:
        print(f"Nano Banana image failed: {e}")
    # Fallback: Imagen 4 fast
    try:
        result = gemini_client.models.generate_images(
            model=IMAGE_FALLBACK,
            prompt=prompt,
            config=types.GenerateImagesConfig(number_of_images=1),
        )
        if result.generated_images:
            return base64.b64encode(result.generated_images[0].image.image_bytes).decode("utf-8")
    except Exception as e:
        print(f"Imagen fallback failed: {e}")
    return None


def bearer(authorization: str | None) -> str | None:
    if authorization and authorization.startswith("Bearer "):
        return authorization[7:].strip() or None
    return None


def current_user(authorization: str | None) -> dict | None:
    return db.user_from_token(bearer(authorization))


# ── Auth (self-hosted, see db.py) ───────────────────────────────────────────
def auth_error(e: db.AuthError):
    raise HTTPException(e.status, str(e))


@app.post("/auth/signup")
async def auth_signup(request: Request):
    body = await request.json()
    try:
        token, user = db.signup(body.get("email"), body.get("password"), body.get("name", ""))
    except db.AuthError as e:
        auth_error(e)
    return {"token": token, "user": user}


@app.post("/auth/login")
async def auth_login(request: Request):
    body = await request.json()
    try:
        token, user = db.login(body.get("email"), body.get("password"))
    except db.AuthError as e:
        auth_error(e)
    return {"token": token, "user": user}


@app.post("/auth/logout")
async def auth_logout(authorization: str = Header(None)):
    token = bearer(authorization)
    if token:
        db.logout(token)
    return {"ok": True}


@app.post("/generate")
async def generate_notes(
    topic: str = Form(None),
    file: UploadFile = File(None),
    language: str = Form("en"),
    detail: str = Form("detailed"),
    style: str = Form("study"),
    include_images: str = Form("true"),
    authorization: str = Header(None),
):
    user = current_user(authorization)
    if not user:
        raise HTTPException(401, "Please sign in to generate notes.")

    if not user["is_pro"] and db.usage_today(user["id"]) >= FREE_LIMIT:
        raise HTTPException(429, f"Free limit reached ({FREE_LIMIT}/day). Upgrade to Pro for unlimited notes!")

    if not topic and not file:
        raise HTTPException(400, "Provide either a topic or a PDF file.")

    content = topic or ""
    if file:
        file_bytes = await file.read(MAX_UPLOAD_BYTES + 1)
        if len(file_bytes) > MAX_UPLOAD_BYTES:
            raise HTTPException(413, "File too large (15 MB max).")
        content = extract_pdf_text(file_bytes) if (file.filename or "").lower().endswith(".pdf") else file_bytes.decode("utf-8", errors="ignore")

    if not content.strip():
        raise HTTPException(400, "Could not extract content.")

    content = content[:30000]

    # Reserva a vaga antes de chamar o Gemini, para pedidos simultâneos não furarem o teto
    if not db.reserve_generation(user["id"], None if user["is_pro"] else FREE_LIMIT, DAILY_TOTAL_LIMIT):
        raise HTTPException(429, "Studium AI reached today's limit. Please try again tomorrow.")

    # Notes (flash) and mind map (pro) run in parallel
    notes_task = asyncio.to_thread(generate_notes_sync, content, language, detail, style)
    mindmap_task = asyncio.to_thread(generate_mindmap_sync, content, language)
    try:
        notes, mind_map = await asyncio.gather(notes_task, mindmap_task)
    except json.JSONDecodeError as e:
        db.release_generation(user["id"])
        print(f"Failed to parse notes: {e}")
        raise HTTPException(500, "Failed to build the notes. Please try again.")
    except Exception as e:
        db.release_generation(user["id"])
        print(f"Gemini unavailable: {e}")
        raise HTTPException(503, "The AI is unavailable right now. Please try again.")

    notes["mind_map"] = mind_map

    # All section images in parallel
    if include_images == "true":
        sections = notes.get("sections", [])
        images = await asyncio.gather(*[
            asyncio.to_thread(generate_image_sync, s.get("visual_concept", ""))
            for s in sections
        ])
        for section, img in zip(sections, images):
            section["image_b64"] = img

    db.save_generation(user["id"], notes.get("title", "Untitled"))

    return JSONResponse(notes)


@app.post("/rate")
async def rate_generation(request: Request, authorization: str = Header(None)):
    body = await request.json()
    rating = body.get("rating")
    if rating not in [1, 2, 3, 4, 5]:
        raise HTTPException(400, "Invalid rating")
    user = current_user(authorization)
    if user:
        db.rate_last_generation(user["id"], rating)
    return {"ok": True}


@app.get("/me")
async def get_me(authorization: str = Header(None)):
    user = current_user(authorization)
    if not user:
        raise HTTPException(401, "Not authenticated")
    return {
        **user,
        "generations_today": db.usage_today(user["id"]),
        "free_limit": FREE_LIMIT,
        "recent_generations": db.recent_generations(user["id"]),
    }


@app.get("/health")
def health():
    return {"status": "ok"}


# ── Site (frontend compilado) ───────────────────────────────────────────────
DIST = (Path(__file__).parent.parent / "frontend" / "dist").resolve()
if DIST.is_dir():
    app.mount("/assets", StaticFiles(directory=DIST / "assets"), name="assets")

    @app.get("/{path:path}", include_in_schema=False)
    def site(path: str):
        # As rotas do React (/login, /pricing...) recebem sempre o index.html
        return FileResponse(DIST / "index.html", headers={"Cache-Control": "no-cache"})
