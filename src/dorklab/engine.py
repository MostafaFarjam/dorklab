import re
TEMPLATES = {
 "documents": ["filetype:pdf", "filetype:xlsx OR filetype:docx"],
 "login": ["inurl:login", "inurl:admin", 'intitle:"sign in"'],
 "listing": ['intitle:"index of"'],
 "config": ["ext:env OR ext:ini OR ext:conf", "ext:log", "ext:bak OR ext:sql"],
 "errors": ['"stack trace" OR "fatal error"'],
}
DOMAIN = re.compile(r"(?=.{4,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}")

def check_scope(domain: str, allowed: str = "") -> str:
    d = domain.strip().lower().rstrip(".")
    if not DOMAIN.fullmatch(d):
        raise ValueError("Enter a domain like example.com")
    scope = [a.strip().lower() for a in allowed.split(",") if a.strip()]
    if scope and not any(d == a or d.endswith("." + a) for a in scope):
        raise ValueError("Domain is outside the allowed scope")
    return d

def generate(domain: str, categories: list[str], custom: list[str] = []) -> list[str]:
    parts = [p for c in categories for p in TEMPLATES.get(c, [])] + custom
    # Parentheses keep OR terms inside the site: restriction.
    return [f"site:{domain} ({p})" for p in parts]
