import { useState } from "react"; // lets a component remember values
import Editor from "@monaco-editor/react"; // the VS Code editor

const API = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000"; // where FastAPI is running

// Send a request. Return the JSON, or throw an error with the server's message.
async function request(path, options) {
  const response = await fetch(API + path, options); // wait for the reply
  const data = await response.json();
  if (!response.ok) {
    // ok is false for status codes such as 400 or 502
    throw new Error(data.detail || "Request failed");
  }
  return data;
}

// The iframe has no styles.css file, so put the CSS inside the HTML.
function buildPreview(html, css) {
  // <base> keeps links such as #skills inside the preview
  const head = `<head><base href="about:srcdoc">`;
  const style = `<style>${css}</style>`;
  return html
    .replace("<head>", () => head)
    .replace(/<link[^>]*styles\.css[^>]*>/i, () => style); // swap the <link> tag
}

// Save a string as a file on the user's computer.
function download(filename, text) {
  const link = document.createElement("a"); // an invisible link
  link.href = URL.createObjectURL(new Blob([text])); // Blob = file-like data
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href); // free the memory
}

export default function App() {
  // [current value, function that changes it] = useState(starting value)
  const [file, setFile] = useState(null);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);
  const [site, setSite] = useState(null); // will hold { html, css }
  const [tab, setTab] = useState("html"); // which file the editor shows
  const [resume, setResume] = useState(null); // facts for later edits
  const [messages, setMessages] = useState([]); // the chat so far
  const [instruction, setInstruction] = useState(""); // the text box
  const [history, setHistory] = useState([]); // older versions, for Undo

  async function handleGenerate() {
    setLoading(true);
    try {
      // 1. Send the PDF
      const form = new FormData(); // the multipart format used for files
      form.append("file", file); // "file" must match the Python argument name
      setStatus("Reading your resume...");
      const resume = await request("/upload", { method: "POST", body: form });

      // 2. Send the resume JSON back to build the website
      setStatus("Designing your website...");
      const result = await request("/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(resume), // object -> JSON string
      });

      setResume(resume); // keep it for the chat
      setSite(result);
      setMessages([]); // a new website starts a new chat
      setHistory([]);
      setStatus("Done!");
    } catch (error) {
      setStatus("Error: " + error.message);
    } finally {
      setLoading(false); // runs after success and after failure
    }
  }

  async function handleEdit() {
    const text = instruction.trim();
    if (!text || loading) return; // nothing to send

    setLoading(true);
    setStatus("Editing your website...");
    try {
      const result = await request("/edit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          html: site.html, // the CURRENT code, including manual edits
          css: site.css,
          instruction: text,
          resume,
          history: messages,
        }),
      });

      setHistory([...history, site]); // remember the version before the edit
      setSite({ html: result.html, css: result.css });
      setMessages([
        ...messages, // ... copies the old items into the new list
        { role: "user", text },
        { role: "assistant", text: result.reply },
      ]);
      setInstruction("");
      setStatus("");
    } catch (error) {
      setStatus("Error: " + error.message);
    } finally {
      setLoading(false);
    }
  }

  function handleUndo() {
    setSite(history[history.length - 1]); // the last saved version
    setHistory(history.slice(0, -1)); // all except the last one
  }

  // The JSX below describes what appears on screen.
  return (
    <main>
      <h1>Resume2Portfolio</h1>

      <input
        type="file"
        accept="application/pdf"
        onChange={(event) => setFile(event.target.files[0])}
      />

      <button onClick={handleGenerate} disabled={!file || loading}>
        {loading ? "Working..." : "Generate"}
      </button>

      <p>{status}</p>

      {/* "site && (...)" shows this only after site has a value */}
      {site && (
        <>
          <button onClick={() => setTab("html")}>index.html</button>
          <button onClick={() => setTab("css")}>styles.css</button>
          <button onClick={() => download("index.html", site.html)}>Download HTML</button>
          <button onClick={() => download("styles.css", site.css)}>Download CSS</button>

          <div className="chat">
            {/* map turns each message into a paragraph; key identifies it */}
            {messages.map((message, index) => (
              <p key={index}>
                <b>{message.role === "user" ? "You" : "AI"}:</b> {message.text}
              </p>
            ))}
            <input
              value={instruction}
              placeholder="e.g. Make it dark with purple accents"
              onChange={(event) => setInstruction(event.target.value)}
              onKeyDown={(event) => event.key === "Enter" && handleEdit()}
            />
            <button onClick={handleEdit} disabled={loading}>Send</button>
            <button onClick={handleUndo} disabled={loading || history.length === 0}>
              Undo
            </button>
          </div>

          <div className="workspace">
            <Editor
              height="70vh"
              theme="vs-dark"
              options={{ readOnly: loading }} // no typing while the AI edits
              path={tab} // a separate undo history for each file
              language={tab}
              value={site[tab]} // site["html"] or site["css"]
              // copy the old object, then overwrite only the edited file
              onChange={(value) => setSite({ ...site, [tab]: value ?? "" })}
            />
            <iframe
              title="Preview"
              sandbox="" // empty = all restrictions on
              srcDoc={buildPreview(site.html, site.css)}
            />
          </div>
        </>
      )}
    </main>
  );
}