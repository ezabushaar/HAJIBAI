"""Transfers and outbound calls pick the outbound trunk by the business number's carrier."""
from hajib_agent.dialer import LiveKitDialer, NoCarrierDialer, dialer_from_env, outbound_trunk_for
from hajib_agent.outbound import outbound_trunk

ON = {"ALLOW_REAL_OUTBOUND": "true", "LIVEKIT_SIP_OUTBOUND_TRUNK_ID": "ST_twilio1", "LIVEKIT_SIP_OUTBOUND_TRUNK_ID_TELNYX": "ST_telnyx1"}
TWILIO_ONLY = {"ALLOW_REAL_OUTBOUND": "true", "LIVEKIT_SIP_OUTBOUND_TRUNK_ID": "ST_twilio1"}


def test_each_carrier_gets_its_own_trunk():
    assert outbound_trunk_for("twilio", ON) == ("ST_twilio1", True)
    assert outbound_trunk_for(None, ON) == ("ST_twilio1", True)
    assert outbound_trunk_for("telnyx", ON) == ("ST_telnyx1", True)
    # No Telnyx trunk yet: transfers still work over Twilio, without the business caller ID.
    assert outbound_trunk_for("telnyx", TWILIO_ONLY) == ("ST_twilio1", False)
    assert outbound_trunk_for("twilio", {}) == (None, False)


def test_staff_see_the_business_number_when_the_trunk_can_send_it():
    d = dialer_from_env(object(), "room", ON, carrier="telnyx", business_number="+13179999984")
    assert isinstance(d, LiveKitDialer) and d._trunk == "ST_telnyx1" and d.caller_id == "+13179999984"
    d = dialer_from_env(object(), "room", TWILIO_ONLY, carrier="telnyx", business_number="+13179999984")
    assert d._trunk == "ST_twilio1" and d.caller_id is None
    d = dialer_from_env(object(), "room", TWILIO_ONLY, carrier="twilio", business_number="+16292967244")
    assert d.caller_id == "+16292967244"


def test_switch_off_means_nothing_is_dialed():
    assert isinstance(dialer_from_env(object(), "room", {**ON, "ALLOW_REAL_OUTBOUND": "false"}, carrier="telnyx"), NoCarrierDialer)


def test_ai_outbound_calls_need_the_number_s_own_carrier():
    assert outbound_trunk(ON, "telnyx") == "ST_telnyx1"
    assert outbound_trunk(TWILIO_ONLY, "telnyx") is None
    assert outbound_trunk(TWILIO_ONLY, "twilio") == "ST_twilio1"
    assert outbound_trunk(TWILIO_ONLY) == "ST_twilio1"


def test_the_caller_id_goes_on_the_dial_request():
    import asyncio

    sent = {}

    class Sip:
        async def create_sip_participant(self, request):
            sent["number"] = request.sip_number
            sent["trunk"] = request.sip_trunk_id

    d = LiveKitDialer(Sip(), "room", "ST_telnyx1", caller_id="+13179999984")
    result = asyncio.run(d.dial("org", "+13175550101"))
    assert result.outcome == "connected" and sent == {"number": "+13179999984", "trunk": "ST_telnyx1"}


def test_the_telnyx_trunk_comes_from_the_site_when_no_setting_names_it(monkeypatch):
    from hajib_agent import agent

    class Repo:
        def telnyx_outbound_trunk(self):
            return "ST_fromdb"

    monkeypatch.delenv("LIVEKIT_SIP_OUTBOUND_TRUNK_ID_TELNYX", raising=False)
    assert agent.outbound_settings(Repo())["LIVEKIT_SIP_OUTBOUND_TRUNK_ID_TELNYX"] == "ST_fromdb"
    monkeypatch.setenv("LIVEKIT_SIP_OUTBOUND_TRUNK_ID_TELNYX", "ST_env")
    assert agent.outbound_settings(Repo())["LIVEKIT_SIP_OUTBOUND_TRUNK_ID_TELNYX"] == "ST_env"
    monkeypatch.delenv("LIVEKIT_SIP_OUTBOUND_TRUNK_ID_TELNYX")
    assert "LIVEKIT_SIP_OUTBOUND_TRUNK_ID_TELNYX" not in agent.outbound_settings(object())
