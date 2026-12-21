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

type Q = { category: string; name: string; query: string };
const ENGINES: Record<string, string> = { Google: "https://www.google.com/search?q=", Bing: "https://www.bing.com/search?q=", DuckDuckGo: "https://duckduckgo.com/?q=" };
function stored(): string[] { try { const v = JSON.parse(localStorage.getItem("recent") || "[]"); return Array.isArray(v) ? v : []; } catch { return []; } }

function App() {
  const [cats, setCats] = useState<string[]>([]);
  const [picked, setPicked] = useState<string[]>(["Documents"]);
  const [domain, setDomain] = useState("");
  const [queries, setQueries] = useState<Q[]>([]);
  const [keyword, setKeyword] = useState("");
  const [exclude, setExclude] = useState("");
  const [engine, setEngine] = useState("Google");
  const [filter, setFilter] = useState("");
  const [recent, setRecent] = useState(stored);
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
    setCats([...c.categories, "Custom"]);
    if (!c.siteKey) return;
    const s = document.createElement("script");
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    s.onload = () => { widget.current = window.turnstile.render(captcha.current, { sitekey: c.siteKey, callback: (t: string) => (answer.current = t) }); };
    document.head.append(s);
  }); }, []);

  const generate = () => run(async () => {
    try {
      setQueries((await api("generate", { domain, keyword, exclude, categories: picked, turnstile: answer.current })).queries);
      const next = [domain.trim(), ...recent.filter((d) => d !== domain.trim())].slice(0, 5);
      setRecent(next);
      try { localStorage.setItem("recent", JSON.stringify(next)); } catch {}
    } finally { if (widget.current) window.turnstile.reset(widget.current); }
  });

  const shown = queries.filter((q) => (q.category + q.name + q.query).toLowerCase().includes(filter.toLowerCase()));
  const copy = (t: string) => run(async () => { await navigator.clipboard.writeText(t); setMsg("Copied"); });
  const download = (ext: "txt" | "csv" | "json") => {
    const cell = (v: string) => '"' + (/^[=+\-@]/.test(v) ? "'" : "") + v.replace(/"/g, '""') + '"';
    const text = ext === "json" ? JSON.stringify(shown, null, 2)
      : ext === "csv" ? ["category,name,query", ...shown.map((q) => [q.category, q.name, q.query].map(cell).join(","))].join("\n")
      : shown.map((q) => q.query).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text]));
    a.download = "dorklab." + ext;
    a.click();
  };

  return (
    <div className="min-h-screen">
      <header className="bg-black text-white px-6 py-4 flex flex-wrap items-baseline gap-4">
        <h1 className="text-3xl font-black tracking-tight">DORKLAB</h1>
        <p>Search queries for domains you own or are authorized to test</p>
      </header>
      <main className="mx-auto max-w-6xl p-4 grid gap-6 lg:grid-cols-[340px_1fr] items-start">
        <form className="panel" onSubmit={(e) => { e.preventDefault(); generate(); }}>
          <div className="head">Search setup</div>
          <div className="p-4 space-y-4 font-bold">
            <label className="block">Target domain
              <input className="field" required value={domain} onChange={(e) => setDomain(e.target.value)} placeholder="example.com" />
            </label>
            {recent.length > 0 && <div className="flex flex-wrap gap-2">{recent.map((d) => <button type="button" key={d} className="btn text-xs" onClick={() => setDomain(d)}>{d}</button>)}</div>}
            <label className="block">Keyword (optional)<input className="field" maxLength={80} value={keyword} onChange={(e) => setKeyword(e.target.value)} /></label>
            <label className="block">Exclude words (optional)<input className="field" maxLength={120} value={exclude} onChange={(e) => setExclude(e.target.value)} placeholder="blog careers" /></label>
            <fieldset><legend>Categories</legend>
              {cats.map((c) => <label key={c} className="flex gap-2 py-1 font-normal"><input type="checkbox" checked={picked.includes(c)}
                onChange={() => setPicked(picked.includes(c) ? picked.filter((x) => x !== c) : [...picked, c])} />{c}</label>)}
              <button type="button" className="underline font-normal" onClick={() => setPicked(picked.length === cats.length ? [] : cats)}>Select all or none</button>
            </fieldset>
            <div ref={captcha} />
            <button className="btn primary" disabled={!picked.length}>Generate queries</button>
          </div>
        </form>
        <div className="space-y-6 min-w-0">
          {msg && <p role="status" className="panel p-3 font-bold">{msg}</p>}
          <section className="panel">
            <div className="head">Results ({shown.length})</div>
            <div className="p-4 space-y-3">
              <div className="flex flex-wrap gap-2 items-center">
                {Object.keys(ENGINES).map((n) => <button key={n} className={"btn " + (engine === n ? "on" : "")} aria-pressed={engine === n} onClick={() => setEngine(n)}>{n}</button>)}
                <input className="field !w-48 ml-auto" aria-label="Filter results" placeholder="Filter results" value={filter} onChange={(e) => setFilter(e.target.value)} />
              </div>
              <div className="flex flex-wrap gap-2">
                <button className="btn" disabled={!shown.length} onClick={() => copy(shown.map((q) => q.query).join("\n"))}>Copy all</button>
                {(["txt", "csv", "json"] as const).map((x) => <button key={x} className="btn" disabled={!shown.length} onClick={() => download(x)}>Download {x.toUpperCase()}</button>)}
              </div>
              {!shown.length && <p>{queries.length ? "No result matches the filter." : "Enter a domain, choose categories and select Generate queries."}</p>}
              {shown.map((q) => (
                <article key={q.category + q.name + q.query} className="border-t-2 border-black pt-3">
                  <div className="flex flex-wrap gap-3 items-center">
                    <h2 className="font-bold mr-auto">{q.name} <span className="font-normal">in {q.category}</span></h2>
                    <button className="btn text-sm" onClick={() => copy(q.query)}>Copy</button>
                    <a className="btn text-sm" target="_blank" rel="noreferrer" href={ENGINES[engine] + encodeURIComponent(q.query)}>Search</a>
                  </div>
                  <code className="block break-all pt-2">{q.query}</code>
                </article>
              ))}
            </div>
          </section>
      <details className="panel p-4 space-y-3">
        <summary className="font-bold">Custom templates (admin)</summary>
        <input className="field" type="password" placeholder="Admin token" value={token} onChange={(e) => setToken(e.target.value)} />
        <input className="field" placeholder="Template name" value={name} onChange={(e) => setName(e.target.value)} />
        <input className="field" placeholder="Pattern, e.g. inurl:backup" value={pattern} onChange={(e) => setPattern(e.target.value)} />
        <div className="flex flex-wrap gap-3">
          <button className="btn" onClick={() => run(async () => { await api("templates", { name, pattern }, token); await load(); })}>Save template</button>
          <button className="btn" onClick={() => run(load)}>Show templates</button>
        </div>
        {saved.map((t) => (
          <div key={t.id} className="flex justify-between gap-3"><code>{t.name}: {t.pattern}</code>
            <button className="underline" onClick={() => run(async () => { await api("templates/" + t.id, undefined, token, "DELETE"); await load(); })}>Delete</button></div>
        ))}
      </details>
        </div>
      </main>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
