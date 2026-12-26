"""Spanish, French, Turkish and Urdu, on lines that offer them."""
import pytest

from hajib_agent.calls import goodbye_for
from hajib_agent.lang import reply_language_note, text_language
from hajib_agent.models import ReceptionistConfig
from hajib_agent.prompt import build_instructions
from hajib_agent.speech import PHRASES, phrase
from hajib_agent.voices import ELEVEN_MODEL, language_code


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("Hola, ¿en qué puedo ayudarle?", "es"),
        ("Buenas tardes, quiero hablar con el imam por favor", "es"),
        ("Bonjour, comment puis-je vous aider ?", "fr"),
        ("Merci, je voudrais parler avec le responsable", "fr"),
        ("Merhaba, size nasıl yardımcı olabilirim?", "tr"),
        ("Evet, teşekkür ederim, cami için arıyorum", "tr"),
        ("नमस्ते, मैं आपकी क्या मदद कर सकता हूँ?", "hi"),
        ("السلام علیکم، میں آپ کی کیا مدد کر سکتا ہوں؟", "ur"),
        ("السلام عليكم، كيف أقدر أساعدك؟", "ar"),
        ("شلونك، شنو تبي؟", "ar"),
        ("سلام، چطور می‌توانم کمکتان کنم؟", "fa"),
        ("Haa, waxaan doonayaa inaan la hadlo imaamka, fadlan", "so"),
        ("Mahadsanid, nabad galyo", "so"),
        ("Thank you for calling, how can I help you today?", "en"),
        ("Café, naïve, résumé", "en"),
    ],
)
def test_each_language_is_recognised(text, expected):
    assert text_language(text) == expected


def test_a_short_unclear_reply_follows_the_caller():
    assert text_language("Perfecto.") == "en"
    assert text_language("Perfecto.", "es") == "es"
    # Clear English stays English even when the caller spoke Spanish.
    assert text_language("Thank you, I can help you with that.", "es") == "en"


def test_every_system_line_exists_in_every_language():
    for name, lines in PHRASES.items():
        assert {"en", "ar", "es", "fr", "tr", "ur", "hi", "fa", "so"} <= set(lines), name
        for code, line in lines.items():
            line = line.replace("{business}", "IMCA").replace("{name}", "Ahmed")
            assert text_language(line, code) == code, (name, code)
    assert phrase("goodbye", "tr") == "Aradığınız için teşekkürler. Hoşça kalın."
    assert text_language(phrase("limited", "ur")) == "ur"


def test_the_eleven_voice_speaks_every_offered_language():
    assert ELEVEN_MODEL.endswith("eleven_v4_turbo")
    for code in ("en", "ar", "es", "fr", "tr", "ur", "hi", "fa", "so"):
        assert language_code(ELEVEN_MODEL, code) == code
    assert language_code(ELEVEN_MODEL, "de") is None


def _config(langs):
    return ReceptionistConfig("org", "IMCA", "America/Indiana/Indianapolis", "Hello.", langs, 1, True)


def test_reply_notes_follow_the_line_s_languages():
    assert "Spanish only" in reply_language_note("Hola, buenas tardes, por favor", ("en", "ar", "es"))
    note = reply_language_note("Hola, buenas tardes, por favor", ("en", "ar"))
    assert "does not offer" in note and "English" in note
    assert "Urdu only" in reply_language_note("میں آپ کی مدد چاہتا ہوں", ("en", "ur"))
    assert "Persian" in reply_language_note("سلام، چطور می‌توانم کمکتان کنم؟", ("en", "fa"))
    assert "Somali only" in reply_language_note("Haa, waxaan doonayaa inaan la hadlo imaamka", ("en", "so"))


def test_instructions_name_the_languages_and_explain_urdu():
    text = build_instructions(_config(("en", "ar", "es", "fr", "tr", "ur", "fa", "so")))
    assert "Languages you support: English, Arabic, Spanish, French, Turkish, Urdu, Persian, Somali." in text
    assert "Urdu letters" in text
    plain = build_instructions(_config(("en", "ar")))
    assert "Languages you support: English, Arabic." in plain
    assert "Urdu letters" not in plain


def test_a_spanish_caller_gets_a_spanish_goodbye():
    config = _config(("en", "es"))
    assert goodbye_for(config, "es") == PHRASES["goodbye"]["es"]


def test_scribe_listens_first_with_the_livekit_listener_behind_it(monkeypatch):
    from livekit.agents import stt as agents_stt

    from hajib_agent import agent

    monkeypatch.setenv("HAJIB_STT_MODEL", "deepgram/nova-3:multi")
    monkeypatch.setenv("ELEVEN_API_KEY", "test-key")
    monkeypatch.setenv("LIVEKIT_API_KEY", "k")
    monkeypatch.setenv("LIVEKIT_API_SECRET", "secret-secret")
    monkeypatch.setenv("LIVEKIT_URL", "wss://example.livekit.cloud")
    listener = agent.stt_for(["Masjid Al-Fajr", "a term that is far too long for scribe"])
    assert isinstance(listener, agents_stt.FallbackAdapter)
    first = listener._stt_instances[0] if hasattr(listener, "_stt_instances") else listener.stt[0]
    assert first.model == "scribe_v3_live"
    assert first._opts.keyterms == ["Masjid Al-Fajr"]
    monkeypatch.setenv("HAJIB_SCRIBE", "off")
    assert not isinstance(agent.stt_for([]), agents_stt.FallbackAdapter)
    monkeypatch.delenv("HAJIB_SCRIBE")
    monkeypatch.delenv("ELEVEN_API_KEY")
    plain = agent.stt_for([])
    assert getattr(plain, "model", plain) != "scribe_v3_live"


def test_hindi_is_its_own_language_and_falls_back_to_urdu():
    assert "Hindi only" in reply_language_note("नमस्ते, मस्जिद कब खुलती है?", ("en", "hi", "ur"))
    assert "Urdu only" in reply_language_note("नमस्ते, मस्जिद कब खुलती है?", ("en", "ur"))
    with_hindi = build_instructions(_config(("en", "ur", "hi")))
    assert "Hindi" in with_hindi and "answered in simple Urdu" not in with_hindi
    assert "answered in simple Urdu" in build_instructions(_config(("en", "ur")))


def test_scribe_gets_the_local_voice_detector():
    from hajib_agent import agent

    assert agent._scribe_vad() is not None


def test_one_test_call_per_language_and_each_line_is_in_its_language():
    from calltest.scenarios import LANGUAGE_LINES, LANGUAGE_SCENARIOS, pick

    assert set(LANGUAGE_LINES) == {"es", "fr", "tr", "ur", "hi", "fa", "so"}
    for code, line in LANGUAGE_LINES.items():
        assert text_language(line) == code, code
    assert [s.id for s in pick("languages")] == [s.id for s in LANGUAGE_SCENARIOS]
    assert {c.value for s in LANGUAGE_SCENARIOS for c in s.checks if c.kind == "language"} == set(LANGUAGE_LINES)


def test_test_callers_have_a_voice_or_are_skipped(monkeypatch):
    import importlib.util
    from pathlib import Path

    spec = importlib.util.spec_from_file_location("call_test", Path(__file__).resolve().parents[1] / "scripts" / "call_test.py")
    ct = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(ct)
    monkeypatch.delenv("ELEVEN_API_KEY", raising=False)
    assert ct.caller_voice_for("en") == "blake"
    assert ct.caller_voice_for("es") == "cartesia"
    assert ct.caller_voice_for("so") is None
    monkeypatch.setenv("ELEVEN_API_KEY", "x")
    assert ct.caller_voice_for("so") == "eleven"


def test_asking_for_a_language_switches_to_it():
    langs = ("en", "ar", "tr", "fa", "so")
    note = reply_language_note("ترکی صحبت می‌کنی؟", langs, "fa")  # "do you speak Turkish?" in Persian
    assert "Turkish" in note and "carry on in Turkish" in note
    assert "carry on in Turkish" in reply_language_note("Do you speak Turkish?", langs, "fa")
    assert "carry on in Somali" in reply_language_note("Can we speak Somali please", langs)
    # Naming the language you are already speaking is not a switch.
    assert "Turkish only" in reply_language_note("Evet, Türkçe konuşuyorum, teşekkürler", langs)
    # A language the line does not offer is not taken up.
    assert "carry on in" not in (reply_language_note("Do you speak German?", langs) or "")
    assert "keep using it" in build_instructions(_config(("en", "tr", "fa")))
