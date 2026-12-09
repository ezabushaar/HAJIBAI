from hajib_agent.calls import Transcript
from hajib_agent.privacy import redact


def test_card_numbers_are_removed():
    assert redact("my card is 4111 1111 1111 1111 thanks") == "my card is [card ending 1111] thanks"
    assert redact("amex 3782-822463-10005") == "amex [card ending 0005]"


def test_phone_numbers_stay():
    for text in ("call me at 317 555 0134", "+1 629 296 7244", "+966 50 123 4567", "0501234567"):
        assert redact(text) == text


def test_random_long_numbers_that_are_not_cards_stay():
    assert redact("order 1234 5678 9012 3456") == "order 1234 5678 9012 3456"


def test_ssn_removed():
    assert redact("ssn 123-45-6789") == "ssn [SSN removed]"


def test_transcript_saves_redacted_text():
    t = Transcript()
    t.add("user", "it is 5555 5555 5555 4444")
    assert "5555 5555" not in t.as_text()
