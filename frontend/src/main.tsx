import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";

declare global { interface Window { turnstile?: any } }

async function api(path: string, body?: unknown, token = "", method = body ? "POST" : "GET") {
  const r = await fetch("/api/" + path, { method, body: body ? JSON.stringify(body) : undefined,
    headers: { "content-type": "application/json", authorization: "Bearer " + token } });
  const data: any = await r.json();
  if (!r.ok) throw new Error(typeof data.detail === "string" ? data.detail : "Check the input");
  return data;
}

function App() {
  const [cats, setCats] = useState<string[]>([]);
  const [picked, setPicked] = useState<string[]>(["documents"]);
  const [domain, setDomain] = useState("");
  const [queries, setQueries] = useState<string[]>([]);
  const [token, setToken] = useState("");
  const [name, setName] = useState("");
  const [pattern, setPattern] = useState("");
  const [saved, setSaved] = useState<{ id: number; name: string; pattern: string }[]>([]);
  const [msg, setMsg] = useState("");
  const captcha = useRef<HTMLDivElement>(null);
  const widget = useRef<string>("");
  const answer = useRef("");

  const run = (f: () => Promise<void>) => { setMsg(""); f().catch((e) => setMsg(e.message)); };
  const load = async () => setSaved(await api("templates", undefined, token));

  useEffect(() => { run(async () => {
    const c = await api("config");
    setCats([...c.categories, "custom"]);
    if (!c.siteKey) return;
    const s = document.createElement("script");
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    s.onload = () => { widget.current = window.turnstile.render(captcha.current, { sitekey: c.siteKey, callback: (t: string) => (answer.current = t) }); };
    document.head.append(s);
  }); }, []);

  const generate = () => run(async () => {
    try { setQueries((await api("generate", { domain, categories: picked, turnstile: answer.current })).queries); }
    finally { if (widget.current) window.turnstile.reset(widget.current); }
  });

  const exportFile = () => run(async () => {
    const data = await api("export", { queries }, token);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)]));
    a.download = "dorklab.json";
    a.click();
  });

  return (
    <main className="mx-auto max-w-2xl p-4 space-y-6">
      <h1 className="box !bg-black text-[#39ff14] text-5xl">DORKLAB</h1>
      <p>Build search queries for domains you own or are authorized to test.</p>
      <section className="box space-y-3">
        <label className="block">Target domain
          <input className="field" value={domain} onChange={(e) => setDomain(e.target.value)} placeholder="example.com" />
        </label>
        <div className="flex flex-wrap gap-3">
          {cats.map((c) => (
            <label key={c}><input type="checkbox" className="accent-black mr-1" checked={picked.includes(c)}
              onChange={() => setPicked(picked.includes(c) ? picked.filter((x) => x !== c) : [...picked, c])} />{c}</label>
          ))}
        </div>
        <div ref={captcha} />
        <button className="btn" onClick={generate}>Generate queries</button>
      </section>
      {msg && <p role="alert" className="box">{msg}</p>}
      {queries.length > 0 && (
        <section className="box space-y-2">
          {queries.map((q) => (
            <div key={q} className="flex gap-3 justify-between border-b-2 border-black py-1">
              <code className="break-all">{q}</code>
              <a className="underline" target="_blank" rel="noreferrer" href={"https://www.google.com/search?q=" + encodeURIComponent(q)}>Search</a>
            </div>
          ))}
          <button className="btn" onClick={() => run(() => navigator.clipboard.writeText(queries.join("\n")))}>Copy all</button>
        </section>
      )}
      <details className="box space-y-3">
        <summary>Admin: custom templates and export</summary>
        <input className="field" type="password" placeholder="Admin token" value={token} onChange={(e) => setToken(e.target.value)} />
        <input className="field" placeholder="Template name" value={name} onChange={(e) => setName(e.target.value)} />
        <input className="field" placeholder="Pattern, e.g. inurl:backup" value={pattern} onChange={(e) => setPattern(e.target.value)} />
        <div className="flex flex-wrap gap-3">
          <button className="btn" onClick={() => run(async () => { await api("templates", { name, pattern }, token); await load(); })}>Save template</button>
          <button className="btn" onClick={() => run(load)}>Show templates</button>
          <button className="btn" disabled={!queries.length} onClick={exportFile}>Export JSON</button>
        </div>
        {saved.map((t) => (
          <div key={t.id} className="flex justify-between gap-3"><code>{t.name}: {t.pattern}</code>
            <button className="underline" onClick={() => run(async () => { await api("templates/" + t.id, undefined, token, "DELETE"); await load(); })}>Delete</button></div>
        ))}
      </details>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
