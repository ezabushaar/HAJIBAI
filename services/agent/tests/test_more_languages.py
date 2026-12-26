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
        ("नमस्ते, मैं आपकी क्या मदद कर सकता हूँ?", "ur"),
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
        assert {"en", "ar", "es", "fr", "tr", "ur", "fa", "so"} <= set(lines), name
        for code, line in lines.items():
            line = line.replace("{business}", "IMCA").replace("{name}", "Ahmed")
            assert text_language(line, code) == code, (name, code)
    assert phrase("goodbye", "tr") == "Aradığınız için teşekkürler. Hoşça kalın."
    assert text_language(phrase("limited", "ur")) == "ur"


def test_the_eleven_voice_speaks_every_offered_language():
    assert ELEVEN_MODEL.endswith("eleven_v4_turbo")
    for code in ("en", "ar", "es", "fr", "tr", "ur", "fa", "so"):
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
