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
        assert {"en", "ar", "es", "fr", "tr", "ur"} <= set(lines), name
    assert phrase("goodbye", "tr") == "Aradığınız için teşekkürler. Hoşça kalın."
    # Urdu lines are in Hindi letters so the voice can say them.
    assert text_language(phrase("limited", "ur")) == "ur"
    assert all(text_language(lines["ur"]) == "ur" for lines in PHRASES.values())


def test_the_eleven_voice_is_told_hindi_for_urdu():
    assert language_code(ELEVEN_MODEL, "ur") == "hi"
    assert language_code(ELEVEN_MODEL, "es") == "es"
    assert language_code(ELEVEN_MODEL, "so") is None


def _config(langs):
    return ReceptionistConfig("org", "IMCA", "America/Indiana/Indianapolis", "Hello.", langs, 1, True)


def test_reply_notes_follow_the_line_s_languages():
    assert "Spanish only" in reply_language_note("Hola, buenas tardes, por favor", ("en", "ar", "es"))
    note = reply_language_note("Hola, buenas tardes, por favor", ("en", "ar"))
    assert "does not offer" in note and "English" in note
    assert "Devanagari" in reply_language_note("میں آپ کی مدد چاہتا ہوں", ("en", "ur"))


def test_instructions_name_the_languages_and_explain_urdu():
    text = build_instructions(_config(("en", "ar", "es", "fr", "tr", "ur")))
    assert "Languages you support: English, Arabic, Spanish, French, Turkish, Urdu." in text
    assert "Devanagari" in text
    plain = build_instructions(_config(("en", "ar")))
    assert "Languages you support: English, Arabic." in plain
    assert "Devanagari" not in plain


def test_a_spanish_caller_gets_a_spanish_goodbye():
    config = _config(("en", "es"))
    assert goodbye_for(config, "es") == PHRASES["goodbye"]["es"]
