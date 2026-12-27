import hashlib
import hmac
import json

from hajib_agent import booking
from hajib_agent.models import ReceptionistConfig
from hajib_agent.prompt import _booking_block


def test_hkdf_matches_rfc5869_case_1():
    ikm = bytes.fromhex("0b" * 22)
    salt = bytes.fromhex("000102030405060708090a0b0c")
    info = bytes.fromhex("f0f1f2f3f4f5f6f7f8f9")
    okm = booking._hkdf(ikm, salt, info, 42)
    assert okm.hex() == "3cb25f25faacd57a90434f64d0362f2a2d2d0a90cf1a5a4c5db02d56ecc4c5bf34007208d5b887185865"


def test_signed_request_and_answer():
    seen = {}

    class Res:
        def __init__(self, body):
            self.body = body

        def read(self):
            return self.body

        def __enter__(self):
            return self

        def __exit__(self, *a):
            return False

    def opener(req, timeout):
        seen["url"] = req.full_url
        seen["headers"] = {k.lower(): v for k, v in req.header_items()}
        seen["body"] = req.data.decode()
        return Res(json.dumps({"ok": True, "times": []}).encode())

    env = {"SUPABASE_SERVICE_ROLE_KEY": "sb_secret_x", "HAJIB_SITE_URL": "https://hajib.ai"}
    out = booking.find_times("org", "Consultation", "2027-01-05", environ=env, opener=opener)
    assert out == {"ok": True, "times": []}
    assert seen["url"] == "https://hajib.ai/api/agent/booking"
    ts = seen["headers"]["x-hajib-ts"]
    key = booking._hkdf(b"sb_secret_x", b"hajib", b"agent-api")
    want = hmac.new(key, f"{ts}.{seen['body']}".encode(), hashlib.sha256).hexdigest()
    assert seen["headers"]["x-hajib-sign"] == want


def test_unreachable_is_soft():
    def opener(req, timeout):
        raise OSError("down")

    out = booking.book("org", "x", "2027-01-05T15:00:00Z", "A", "+1", "", None, environ={"SUPABASE_SERVICE_ROLE_KEY": "k"}, opener=opener)
    assert out == {"ok": False, "reason": "calendar_unreachable"}


def test_no_key_means_not_configured():
    assert booking.find_times("org", "x", "2027-01-05", environ={}) == {"ok": False, "reason": "not_configured"}


def _cfg(**kw):
    base = dict(organization_id="o", organization_name="Acme", timezone="America/Chicago", greeting="Hi", languages=("en",), version=1, published=True)
    base.update(kw)
    return ReceptionistConfig(**base)


def test_prompt_block():
    assert "cannot book" in _booking_block(_cfg())
    on = _booking_block(_cfg(booking_enabled=True, booking_services=("Consultation (30 min)",)))
    assert "find_appointment_times" in on and "Consultation (30 min)" in on


def test_texts_block():
    from hajib_agent.prompt import _texts_block

    assert _texts_block(_cfg()) == ""
    assert _texts_block(_cfg(caller_texts=True)) == ""
    on = _texts_block(_cfg(caller_texts=True, text_address=True, text_links=("menu",)))
    assert "the address" in on and "menu" in on and "text_caller" in on


def test_confirmation_only_with_the_verified_caller():
    seen = []

    def fake(payload, **kw):
        seen.append(payload)
        return {"ok": True}

    import hajib_agent.booking as b

    orig = b.call_site
    b.call_site = fake
    try:
        b.book("o", "x", "t", "A", "+13175550101", "", None, caller="+13175550101")
        b.book("o", "x", "t", "A", "+13175550101", "", None)
    finally:
        b.call_site = orig
    assert seen[0]["confirm_text"] is True and seen[0]["caller"] == "+13175550101"
    assert "confirm_text" not in seen[1] and "caller" not in seen[1]
