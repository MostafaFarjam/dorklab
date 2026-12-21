import re
TEMPLATES = {
 "Documents": [("PDF files", "filetype:pdf"), ("Office files", "filetype:docx OR filetype:xlsx OR filetype:pptx"), ("Marked internal", '"confidential" OR "internal use only"')],
 "Login pages": [("Login URLs", "inurl:login OR inurl:signin"), ("Admin areas", "inurl:admin OR intitle:admin"), ("Password reset", "inurl:reset OR inurl:forgot")],
 "Exposed files": [("Directory listing", 'intitle:"index of"'), ("Config files", "ext:env OR ext:ini OR ext:conf OR ext:yml"), ("Log files", "ext:log"), ("Backups and dumps", "ext:bak OR ext:old OR ext:sql")],
 "Errors": [("Server errors", '"stack trace" OR "fatal error"'), ("Database errors", '"SQL syntax" OR "database error"'), ("Debug pages", 'intitle:"phpinfo" OR inurl:debug')],
 "API and dev": [("API docs", "inurl:swagger OR inurl:api-docs"), ("Test environments", "inurl:staging OR inurl:dev OR inurl:test")],
}
DOMAIN = re.compile(r"(?=.{4,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}")
WORD = re.compile(r"[\w.-]+")

def check_scope(domain: str, allowed: str = "") -> str:
    d = domain.strip().lower().rstrip(".")
    if not DOMAIN.fullmatch(d):
        raise ValueError("Enter a domain like example.com")
    scope = [a.strip().lower() for a in allowed.split(",") if a.strip()]
    if scope and not any(d == a or d.endswith("." + a) for a in scope):
        raise ValueError("Domain is outside the allowed scope")
    return d

def generate(domain, categories, custom=(), keyword="", exclude=""):
    items = [(c, n, p) for c in categories for n, p in TEMPLATES.get(c, [])]
    items += [("Custom", n, p) for n, p in custom]
    keyword = keyword.replace('"', "").strip()
    extra = f' "{keyword}"' if keyword else ""
    extra += "".join(f" -{w}" for w in WORD.findall(exclude))
    # Parentheses keep OR terms inside the site: restriction.
    return [{"category": c, "name": n, "query": f"site:{domain} ({p}){extra}"} for c, n, p in items]
