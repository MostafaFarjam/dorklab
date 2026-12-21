import pytest
from dorklab.engine import check_scope, generate

def test_every_query_is_scoped():
    assert all(q.startswith("site:example.com (") for q in generate("example.com", ["login", "config"]))

@pytest.mark.parametrize("bad", ["", "a b.com", "x.com OR site:y.com", "evilexample.com"])
def test_scope_rejects(bad):
    with pytest.raises(ValueError):
        check_scope(bad, "example.com")
