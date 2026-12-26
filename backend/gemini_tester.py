import time
from dotenv import load_dotenv
from google import genai

load_dotenv()
client = genai.Client()

for model in ["gemini-3.5-flash-lite", "gemini-3.8-flash"]:
    start = time.time()
    try:
        reply = client.interactions.create(model=model, input="Say hello", timeout=120)
        print(model, "->", reply.output_text)
    except Exception as error:
        print(model, "failed:", type(error).__name__)
    print(f"{time.time() - start:.1f} seconds")