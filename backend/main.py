"""Resume2Portfolio backend: Stage 1 (HTTP basics) and Stage 2 (PDF to text)."""

import pymupdf  # PyMuPDF: opens PDF files and reads their text
from fastapi import FastAPI, File, HTTPException, UploadFile
from pydantic import BaseModel  # describes and validates the shape of data
from resume import Resume, parse_resume
from generate import generate_site
from fastapi.middleware.cors import CORSMiddleware
from edit import EditRequest, edit_site
import os

app = FastAPI()  # the application object that uvicorn runs

app.add_middleware(
    CORSMiddleware,
   allow_origins=["http://localhost:5173", os.getenv("FRONTEND_URL", "")],
    allow_methods=["*"],                      # any HTTP method
    allow_headers=["*"],                      # any request header
)

MAX_SIZE = 5 * 1024 * 1024  # 5 MB written in bytes


# ---------- Stage 1: HTTP basics ----------

class EchoRequest(BaseModel):
    # The JSON body must contain "text" and it must be a string.
    # If not, FastAPI replies with error 422 by itself.
    text: str


@app.get("/health")  # decorator: run the function below for GET /health
def health():
    return {"status": "ok"}  # FastAPI converts the dict to JSON


@app.get("/greet/{name}")  # {name} is a "path parameter"
def greet(name: str):  # its value from the URL arrives in this argument
    return {"message": f"Hello, {name}!"}  # f-string inserts the variable


@app.post("/echo")
def echo(body: EchoRequest):  # a BaseModel type means "read the JSON body"
    words = body.text.split()  # split on spaces and new lines into a list
    return {"text": body.text, "word_count": len(words)}


# ---------- Stage 2: upload a resume and extract its text ----------

def extract_text(pdf_bytes: bytes) -> str:
    """Take the raw bytes of a PDF and return all of its text."""
    # stream= opens the PDF from memory, so nothing is saved to disk.
    # "with" closes the document automatically, even if an error occurs.
    with pymupdf.open(stream=pdf_bytes, filetype="pdf") as doc:
        # A document can be looped over page by page.
        # sort=True orders text top-to-bottom, then left-to-right.
        pages = [page.get_text(sort=True) for page in doc]
    return "\n".join(pages).strip()  # join pages, trim outer whitespace


@app.post("/upload")
def upload(file: UploadFile = File(...)):  # File(...) means a file is required
    # file.file is the underlying file object. Reading at most MAX_SIZE + 1
    # bytes is enough to tell whether the upload is too large.
    data = file.file.read(MAX_SIZE + 1)

    if len(data) > MAX_SIZE:
        # raise stops the function and sends this error to the client
        raise HTTPException(status_code=413, detail="File is larger than 5 MB.")

    # Real PDFs start with these bytes. A filename ending in .pdf proves nothing.
    if not data.startswith(b"%PDF-"):
        raise HTTPException(status_code=400, detail="This is not a PDF file.")

    try:

        text = extract_text(data)
    except Exception:  # damaged or password-protected files end up here
        raise HTTPException(status_code=400, detail="Could not read this PDF.")

    if not text:  # a scanned resume is only a picture, so there is no text
        raise HTTPException(status_code=422, detail="No text found in this PDF.")

    try:
        print(text)
        resume = parse_resume(text)
    except Exception as error:
        print(error)  # shows the real reason in your terminal
        raise HTTPException(status_code=502, detail="The AI service failed. Try again.")

    return resume.model_dump()  # object -> dict -> JSON

@app.post("/generate")
def generate(resume: Resume):      # reads the resume JSON from the request body
    try:
        site = generate_site(resume)
    except Exception as error:
        print(error)
        raise HTTPException(status_code=502, detail="Website generation failed.")

    return site.model_dump()       # {"html": "...", "css": "..."}

@app.post("/edit")
def edit(body: EditRequest):
    try:
        result = edit_site(body)
    except Exception as error:
        print(error)
        raise HTTPException(status_code=502, detail="The edit failed. Try again.")

    return result.model_dump()