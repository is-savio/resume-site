# Resume2Portfolio

Upload a PDF resume, get a portfolio website, and customise it by chatting.

- **Live app: https://resume-site-wine-five.vercel.app
- **Backend health check:** https://resume-site-bauo.onrender.com/health

The free backend sleeps when idle, so the first request can take about a minute.

## Features
- PDF resume upload and text extraction
- Resume parsing into structured data
- AI-generated HTML and CSS portfolio
- Chat-based editing of the existing code, with Undo
- Monaco code editor, sandboxed live preview and file download

## Tech stack
| Part | Tool |
|---|---|
| Frontend | React, Vite, Monaco Editor |
| Backend | Python, FastAPI, Pydantic |
| PDF text | PyMuPDF |
| LLM | Gemini API (`gemini-3.5-flash-lite`) |
| Hosting | Vercel (frontend), Render (backend) |

## How it works
1. `POST /upload`: PyMuPDF extracts the text, and the LLM turns it into resume JSON.
2. `POST /generate`: the LLM turns the JSON into HTML and CSS.
3. `POST /edit`: the current code, the instruction, the resume and recent chat go to the LLM, which returns the updated code.

## Run locally (Windows)
You need Python, Node.js and a Gemini API key.

Backend:

```powershell
cd backend
python -m venv env
.\env\Scripts\activate
pip install -r requirements.txt
```

Create `backend/.env` containing `GEMINI_API_KEY=your_key`, then run:

```powershell
uvicorn main:app --reload
```

Frontend, in a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open http://localhost:5173

## Deployment
| Variable | Where | Value |
|---|---|---|
| `GEMINI_API_KEY` | Render | Gemini key |
| `FRONTEND_URL` | Render | Vercel address, no trailing slash |
| `VITE_API_URL` | Vercel | Render address, no trailing slash |



## Security and privacy
- The preview is a sandboxed iframe with scripts disabled.
- The API key stays on the server and is not committed to Git.
- Resume text is sent to Gemini. On the free tier, Google may use it to improve its products.

## Limitations
- Scanned (image-only) PDFs are not supported.
- AI output can contain mistakes, so check it against your resume.
- Each edit rewrites both files, which is slow and may change more than asked.
- Refreshing the page loses your work.