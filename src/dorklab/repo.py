def _py(v):
    return v.to_py() if hasattr(v, "to_py") else v

class TemplateRepo:
    def __init__(self, db):
        self.db = db
    async def all(self):
        r = await self.db.prepare("SELECT id, name, pattern FROM templates ORDER BY id DESC LIMIT 100").all()
        return [dict(_py(x)) for x in _py(r.results)]
    async def add(self, name, pattern):
        await self.db.prepare("INSERT INTO templates (name, pattern) VALUES (?, ?)").bind(name, pattern).run()
    async def delete(self, id):
        await self.db.prepare("DELETE FROM templates WHERE id = ?").bind(id).run()
