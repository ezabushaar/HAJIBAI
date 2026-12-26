import asyncio

import pytest

from hajib_agent.agent import Receptionist, set_voice_language
from hajib_agent.lang import DECIDE_AFTER_LETTERS, GIVE_UP_AFTER_CHARS, announce_language, count_letters, text_language
from hajib_agent.voices import SPEAKS, VOICES, language_code, speaks


async def _stream(pieces):
    for piece in pieces:
        yield piece


def _run(pieces, tell):
    async def go():
        return [piece async for piece in announce_language(_stream(pieces), tell)]

    return asyncio.run(go())


# ---- which language


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("Thank you for calling Brothers Wholesale.", "en"),
        ("مرحبا، كيف أقدر أساعدك؟", "ar"),
        ("السلام عليكم، معك حاجب", "ar"),
        ("أهلا بك في Brothers Wholesale", "ar"),  # an Arabic sentence with an English name in it
        ("Please ask for الشيخ at the office", "en"),  # an English sentence with one Arabic word
        ("Our address is 1234 Main St.", "en"),
        ("Café, naïve, résumé", "en"),
    ],
)
def test_the_language_follows_the_alphabet_of_the_words(text, expected):
    assert text_language(text) == expected


@pytest.mark.parametrize("text", ["", "   ", "123 456", "٠١٢٣", "... !?", "9:30 - 17:00", "+966 11 234 5678"])
def test_text_with_no_letters_has_no_language(text):
    assert text_language(text) is None


def test_digits_and_vowel_marks_are_not_counted_as_letters():
    assert count_letters("٠١٢٣ 456") == (0, 0)
    # Fully marked Arabic counts its letters once each, not its marks.
    assert count_letters("مَرْحَبًا") == (5, 0)


def test_arabic_wins_once_it_is_a_real_share_of_the_letters():
    # A greeting with a long English name in it is still an Arabic greeting.
    assert text_language("مرحبا بكم في Brothers Wholesale Distribution") == "ar"
    assert text_language("ab مر") == "ar"
    # One short Arabic word in a long English sentence does not flip it.
    assert text_language("Thank you for calling, the imam (الإمام) will call you back tomorrow morning") == "en"


# ---- telling the voice before it speaks


def test_the_words_pass_through_unchanged_and_in_order():
    pieces = ["Thank ", "you ", "for ", "calling. ", "How ", "can ", "I ", "help?"]
    told = []
    assert _run(pieces, told.append) == pieces
    assert told == ["en"]


def test_the_voice_is_told_before_the_first_word_goes_on():
    order = []

    async def go():
        async for piece in announce_language(_stream(["مرحبا ", "بك ", "في ", "المتجر"]), lambda lang: order.append(("told", lang))):
            order.append(("spoke", piece))

    asyncio.run(go())
    assert order[0] == ("told", "ar")
    assert [kind for kind, _ in order].count("told") == 1


def test_one_long_piece_is_decided_at_once():
    told = []
    assert _run(["Thank you for calling Brothers Wholesale. This is an AI receptionist."], told.append) == [
        "Thank you for calling Brothers Wholesale. This is an AI receptionist."
    ]
    assert told == ["en"]


def test_a_reply_that_opens_with_a_number_waits_for_its_first_words():
    told = []
    pieces = ["9", ":", "30", " ", "صباحا ", "حتى ", "5 ", "مساء"]
    assert _run(pieces, told.append) == pieces
    assert told == ["ar"]


def test_only_a_few_letters_are_held_back():
    seen_when_told = []
    passed = []

    async def go():
        async for piece in announce_language(_stream(list("Hello there, how can I help?")), lambda lang: seen_when_told.append(len(passed))):
            passed.append(piece)

    asyncio.run(go())
    assert seen_when_told == [0]  # told before anything went on
    assert "".join(passed) == "Hello there, how can I help?"
    assert DECIDE_AFTER_LETTERS <= 16


def test_text_with_no_letters_goes_through_without_a_call():
    told = []
    assert _run(["123", " ", "456"], told.append) == ["123", " ", "456"]
    assert told == []


def test_a_long_run_of_symbols_is_not_held_for_ever():
    pieces = ["-" * 30, "-" * 30, "-" * 30, "then words arrive"]
    told = []
    passed_before_words = []

    async def go():
        async for piece in announce_language(_stream(pieces), told.append):
            passed_before_words.append(piece)

    asyncio.run(go())
    assert passed_before_words == pieces
    assert GIVE_UP_AFTER_CHARS <= 90
    assert told == []  # nothing to go on when it gave up, and it does not guess later


def test_a_short_reply_is_decided_when_it_ends():
    told = []
    assert _run(["نعم"], told.append) == ["نعم"]
    assert told == ["ar"]


def test_an_empty_reply_is_fine():
    told = []
    assert _run([], told.append) == []
    assert told == []


def test_a_failure_to_set_the_language_never_costs_the_caller_the_reply():
    def broken(_language):
        raise RuntimeError("voice service said no")

    assert _run(["Thank you ", "for calling."], broken) == ["Thank you ", "for calling."]


# ---- what the voice is told


class _FakeVoice:
    def __init__(self, model):
        self.model = model
        self.calls = []

    def update_options(self, *, language):
        self.calls.append(language)


def test_a_voice_is_told_a_language_its_model_speaks():
    voice = _FakeVoice("cartesia/sonic-3")
    assert set_voice_language(voice, "ar") is True
    assert voice.calls == ["ar"]


def test_a_voice_is_never_told_a_language_its_model_is_not_listed_for():
    voice = _FakeVoice("some/other-model")
    assert set_voice_language(voice, "ar") is False
    assert voice.calls == []
    known = _FakeVoice("cartesia/sonic-3")
    assert set_voice_language(known, "fr") is False
    assert known.calls == []


def test_a_voice_that_cannot_be_told_is_left_alone():
    assert set_voice_language(object(), "ar") is False


# Gradium voices are each recorded in one language. Its model lists no Arabic, so the Arabic
# voices are never told a language: they speak Arabic because that is the voice.
ARABIC_RECORDED = {"sumayya", "hamza", "rakan", "lulwa"}


def test_every_voice_on_offer_is_on_a_model_listed_for_english_and_arabic():
    for name, (model, _voice) in VOICES.items():
        assert model in SPEAKS, name
        assert speaks(model, "en"), name
        assert speaks(model, "ar") is (name not in ARABIC_RECORDED), name
    assert {VOICES[name][0] for name in ARABIC_RECORDED} == {"gradium/default"}
    assert not speaks(None, "ar")
    assert not speaks("cartesia/sonic-3", "")
    assert all(set(codes) <= {"en", "ar", "es", "fr", "tr", "ur", "hi", "fa", "so"} for codes in SPEAKS.values())


def test_each_model_is_told_the_code_it_lists():
    assert language_code("cartesia/sonic-3", "ar") == "ar"
    assert language_code("xai/tts-1", "ar") == "ar-SA"
    assert language_code("xai/tts-1", "en") == "en"
    assert language_code("gradium/default", "ar") is None
    voice = _FakeVoice("xai/tts-1")
    assert set_voice_language(voice, "ar") is True
    assert voice.calls == ["ar-SA"]


def test_the_real_voice_class_accepts_a_language_change():
    # Proves the installed SDK has the call this relies on. Does not prove how it sounds.
    from livekit.agents import inference

    voice = inference.TTS(model="cartesia/sonic-3", voice="9626c31c-bec5-4cca-baa8-f8ba9e84c8bc", api_key="k", api_secret="s")
    assert voice.model == "cartesia/sonic-3"
    assert set_voice_language(voice, "ar") is True
    assert str(voice._opts.language) == "ar"
    assert set_voice_language(voice, "en") is True
    assert str(voice._opts.language) == "en"


def test_the_receptionist_tells_the_voice_once_per_change():
    class _Session:
        def __init__(self):
            self.tts = _FakeVoice("inworld/inworld-tts-2")

    agent = Receptionist.__new__(Receptionist)
    agent._voice_language = None
    session = _Session()
    type(agent).session = property(lambda self: session)  # the real one needs a live call
    try:
        agent._follow_language("en")
        agent._follow_language("en")
        agent._follow_language("ar")
        agent._follow_language("ar")
        agent._follow_language("en")
    finally:
        del type(agent).session
    assert session.tts.calls == ["en", "ar", "en"]


class _Frame:
    def __init__(self, frame):
        self.frame = frame


class _PipelineStream:
    """Stands in for the SDK's voice stream: records each piece with the language set at that moment."""

    def __init__(self, voice):
        self._voice = voice
        self._ended = asyncio.Event()
        self._sent = False

    async def __aenter__(self):
        return self

    async def __aexit__(self, *_exc):
        return False

    def push_text(self, piece):
        self._voice.pushed.append((piece, self._voice.language))

    def end_input(self):
        self._ended.set()

    def __aiter__(self):
        return self

    async def __anext__(self):
        await self._ended.wait()
        if self._sent:
            raise StopAsyncIteration
        self._sent = True
        return _Frame("audio")


class _PipelineVoice:
    model = "cartesia/sonic-3"

    class capabilities:  # noqa: N801 - mirrors the SDK attribute
        streaming = True

    def __init__(self):
        self.language = None
        self.pushed = []

    def _set_expressive(self, _flag):
        pass

    def stream(self, *, conn_options):
        return _PipelineStream(self)

    def update_options(self, *, language):
        self.language = language


class _PipelineActivity:
    def __init__(self, voice):
        self.tts = voice

        class _Options:
            tts_conn_options = object()

        class _Session:
            conn_options = _Options()

        self.session = _Session()
        self.session.tts = voice

    def _resolve_expressive_options(self):
        return None


def _speak(agent, pieces):
    async def go():
        return [frame async for frame in agent.tts_node(_stream(pieces), None)]

    return asyncio.run(go())


def test_through_the_sdks_own_speaking_step_the_voice_gets_the_language_first():
    # Runs the SDK's real default tts_node with a stand-in voice, so this covers how the two fit
    # together. It still does not prove how a real voice sounds.
    voice = _PipelineVoice()
    agent = Receptionist(None, "x")
    agent._activity = _PipelineActivity(voice)

    arabic = ["مرحبا ", "بكم ", "في ", "متجرنا، ", "كيف ", "أقدر ", "أساعدك؟"]
    assert _speak(agent, arabic) == ["audio"]
    assert [piece for piece, _ in voice.pushed] == arabic
    assert {language for _, language in voice.pushed} == {"ar"}

    voice.pushed.clear()
    english = ["Thank ", "you ", "for ", "calling. ", "How ", "can ", "I ", "help?"]
    assert _speak(agent, english) == ["audio"]
    assert [piece for piece, _ in voice.pushed] == english
    assert {language for _, language in voice.pushed} == {"en"}

    voice.pushed.clear()
    greeting = ["Thank you for calling Brothers Wholesale. This is an AI receptionist. How can I help?"]
    assert _speak(agent, greeting) == ["audio"]
    assert voice.pushed == [(greeting[0], "en")]


def test_a_voice_that_refuses_the_language_still_speaks_the_reply():
    class _Refusing(_PipelineVoice):
        def update_options(self, *, language):
            raise RuntimeError("no")

    voice = _Refusing()
    agent = Receptionist(None, "x")
    agent._activity = _PipelineActivity(voice)
    assert _speak(agent, ["مرحبا ", "بكم ", "في ", "متجرنا"]) == ["audio"]
    assert [piece for piece, _ in voice.pushed] == ["مرحبا ", "بكم ", "في ", "متجرنا"]


def test_everything_spoken_goes_through_the_language_step():
    # The greeting and every reply reach the voice through tts_node, so this is the one place.
    from livekit.agents import Agent

    assert Receptionist.tts_node is not Agent.tts_node
