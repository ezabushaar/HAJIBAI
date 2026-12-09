import json
import socket

from hajib_agent.hooks import call_payload, clean_tags, safe_webhook, send_webhook


def _resolve(ip):
    return lambda host, port, proto=0: [(socket.AF_INET, socket.SOCK_STREAM, 6, "", (ip, port))]


def test_tags_keep_only_known_ones_in_order():
    assert clean_tags(["urgent", "NEW_LEAD", "vip", "urgent"]) == ["new_lead", "urgent"]
    assert clean_tags(None) == []


def test_webhook_must_be_public_https():
    pub = _resolve("93.184.216.34")
    assert safe_webhook("https://hooks.zapier.com/hooks/catch/1/x", pub)
    assert not safe_webhook("http://hooks.zapier.com/x", pub)
    assert not safe_webhook("https://hooks.zapier.com:8443/x", pub)
    assert not safe_webhook("https://user:pw@hooks.zapier.com/x", pub)
    for private in ["127.0.0.1", "10.0.0.5", "169.254.169.254", "192.168.1.1", "::1"]:
        assert not safe_webhook("https://evil.example/x", _resolve(private)), private
    assert not safe_webhook("not a url", pub)


def test_webhook_sends_json_and_never_raises():
    sent = {}

    class Resp:
        status = 200

    def opener(req, timeout):
        sent["body"] = json.loads(req.data)
        sent["type"] = req.headers["Content-type"]
        return Resp()

    payload = call_payload(call_id="c1", organization_name="Org", caller="+13175550100", started_at="2026-12-08T20:00:00Z",
                           seconds=65, summary="Asked about hours.", tags=["new_lead"], ended_reason="caller_hung_up")
    assert send_webhook("https://hooks.example.com/x", payload, opener=opener, resolve=_resolve("93.184.216.34"))
    assert sent["body"]["summary"] == "Asked about hours."
    assert sent["type"] == "application/json"

    def broken(req, timeout):
        raise OSError("down")

    assert not send_webhook("https://hooks.example.com/x", payload, opener=broken, resolve=_resolve("93.184.216.34"))
    assert not send_webhook("https://hooks.example.com/x", payload, opener=opener, resolve=_resolve("10.0.0.1"))


def test_the_agent_offers_tagging():
    import importlib

    mod = importlib.import_module("hajib_agent.agent")
    assert hasattr(mod.Receptionist, "tag_call")
