"""Dashboard test calls: which organization they belong to, and the owner email nudge."""
from __future__ import annotations

import json

from hajib_agent import hooks
from hajib_agent.tenant import Fallback, TenantContext, resolve_test_tenant, web_test_org

ORG = "aaaaaaaa-0000-0000-0000-000000000001"


def test_reads_the_org_from_dispatch_metadata():
    assert web_test_org(json.dumps({"mode": "web_test", "org_id": ORG})) == ORG


def test_anything_else_is_not_a_test_call():
    for meta in [None, "", "not json", "[]", json.dumps({"org_id": ORG}), json.dumps({"mode": "web_test", "org_id": "x; drop"}),
                 json.dumps({"mode": "sip", "org_id": ORG})]:
        assert web_test_org(meta) is None


class _Repo:
    def __init__(self, cfg):
        self.cfg = cfg

    def get_test_config(self, org):
        return self.cfg if org == ORG else None

    def get_published_config(self, org):  # pragma: no cover - must not be used
        raise AssertionError


def test_test_tenant_uses_the_current_settings():
    out = resolve_test_tenant(_Repo(object()), ORG)
    assert isinstance(out, TenantContext) and out.organization_id == ORG
    assert isinstance(resolve_test_tenant(_Repo(None), ORG), Fallback)


def test_notify_site_posts_only_the_call_id(monkeypatch):
    seen = {}

    class _Resp:
        status = 202

        def __enter__(self):
            return self

        def __exit__(self, *a):
            return False

    def fake_open(req, timeout):
        seen["url"] = req.full_url
        seen["body"] = json.loads(req.data)
        return _Resp()

    monkeypatch.setattr("urllib.request.urlopen", fake_open)
    assert hooks.notify_site("call-1", "https://hajib.ai/") is True
    assert seen == {"url": "https://hajib.ai/api/calls/notify", "body": {"call_id": "call-1"}}


def test_notify_site_refuses_plain_http_and_never_raises(monkeypatch):
    assert hooks.notify_site("call-1", "http://hajib.ai") is False
    assert hooks.notify_site("", "https://hajib.ai") is False

    def boom(*a, **k):
        raise OSError("down")

    monkeypatch.setattr("urllib.request.urlopen", boom)
    assert hooks.notify_site("call-1", "https://hajib.ai") is False
