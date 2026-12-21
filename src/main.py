import hmac, json, time, uuid
from urllib.parse import urlencode
from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.responses import Response
from pydantic import BaseModel, Field
from workers import asgi, fetch
from dorklab.engine import TEMPLATES, check_scope, generate
from dorklab.repo import TemplateRepo

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
Default = asgi.entrypoint(app)

def env(r: Request):
    return r.scope["env"]

def var(e, name):
    return str(getattr(e, name, "") or "")

async def limit(request: Request):
    # Best effort: KV is eventually consistent.
    kv = env(request).CACHE
    key = f"rl:{request.headers.get('cf-connecting-ip', 'local')}:{int(time.time() // 60)}"
    n = int(await kv.get(key) or 0)
    if n >= 30:
        raise HTTPException(429, "Too many requests. Wait a minute.")
    await kv.put(key, str(n + 1), expirationTtl=120)

def admin(request: Request):
    token = var(env(request), "ADMIN_TOKEN")
    sent = request.headers.get("authorization", "").removeprefix("Bearer ")
    if not token or not hmac.compare_digest(sent.encode(), token.encode()):
        raise HTTPException(401, "Admin token required")

class Gen(BaseModel):
    domain: str = Field(max_length=253)
    categories: list[str] = Field(default=[], max_length=10)
    turnstile: str = Field(default="", max_length=2048)

class Template(BaseModel):
    name: str = Field(min_length=1, max_length=60)
    pattern: str = Field(min_length=1, max_length=200, pattern=r"^[^()]*$")

class Export(BaseModel):
    queries: list[str] = Field(min_length=1, max_length=100)

@app.get("/api/config")
async def config(request: Request):
    return {"categories": list(TEMPLATES), "siteKey": var(env(request), "TURNSTILE_SITE_KEY")}

@app.post("/api/generate", dependencies=[Depends(limit)])
async def gen(body: Gen, request: Request):
    e = env(request)
    secret = var(e, "TURNSTILE_SECRET_KEY")
    if secret:
        r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", method="POST",
            headers={"content-type": "application/x-www-form-urlencoded"},
            body=urlencode({"secret": secret, "response": body.turnstile}))
        if not (await r.json())["success"]:
            raise HTTPException(403, "Verification failed. Try again.")
    try:
        d = check_scope(body.domain, var(e, "ALLOWED_DOMAINS"))
    except ValueError as err:
        raise HTTPException(422, str(err))
    custom = []
    if "custom" in body.categories:
        custom = [t["pattern"] for t in await TemplateRepo(e.DB).all()]
    return {"queries": generate(d, body.categories, custom)}

@app.get("/api/templates", dependencies=[Depends(limit), Depends(admin)])
async def templates(request: Request):
    return await TemplateRepo(env(request).DB).all()

@app.post("/api/templates", status_code=201, dependencies=[Depends(limit), Depends(admin)])
async def add(body: Template, request: Request):
    await TemplateRepo(env(request).DB).add(body.name, body.pattern)
    return {"ok": True}

@app.delete("/api/templates/{id}", dependencies=[Depends(limit), Depends(admin)])
async def delete(id: int, request: Request):
    await TemplateRepo(env(request).DB).delete(id)
    return {"ok": True}

@app.post("/api/export", dependencies=[Depends(limit), Depends(admin)])
async def export(body: Export, request: Request):
    text = json.dumps(body.queries, indent=2)
    await env(request).FILES.put(f"reports/{uuid.uuid4()}.json", text)
    return Response(text, media_type="application/json")
