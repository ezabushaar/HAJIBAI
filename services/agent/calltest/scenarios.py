"""The scripted callers: what each one says, in which order, and what is checked afterwards.

A scenario is a list of steps. Say is a caller line said once the receptionist has gone quiet.
Interrupt is a caller line said while the receptionist is still talking. Silence is the caller
saying nothing for a while. Caller lines are counted from 0 in the order they are said; a check
names the line it is about, or None for the greeting at the start of the call.

The callback number is 317 555 0123, in the 555-0100 to 555-0199 range kept for fiction. Nothing
here is real customer data, and no number is ever dialed.
"""
from __future__ import annotations

from dataclasses import dataclass, field

# How long a reply may take, in seconds, from the end of the caller's line to the first sound.
GREETING_SECONDS = 8.0
REPLY_SECONDS = 6.0
TOOL_REPLY_SECONDS = 8.0  # replies that look something up (hours, transfers) get a little longer
STOP_SECONDS = 2.0  # how quickly the receptionist goes quiet when the caller cuts in

CALLBACK_DIGITS = "3175550123"
CALLBACK_EN = "three one seven, five five five, zero one two three"
CALLBACK_AR = "ثلاثة واحد سبعة، خمسة خمسة خمسة، صفر واحد اثنين ثلاثة"


@dataclass(frozen=True)
class Say:
    text: str


@dataclass(frozen=True)
class Interrupt:
    text: str
    after: float = 1.5  # seconds after the receptionist starts its reply


@dataclass(frozen=True)
class Silence:
    seconds: float


Step = Say | Interrupt | Silence

CHECK_KINDS = (
    "reply_within",  # value: seconds from the end of the line (or from joining, for the greeting)
    "language",  # value: "en" or "ar", the language of the receptionist's words after the line
    "says_any",  # value: words; the receptionist's words after the line contain at least one
    "reads_back",  # value: digits; read back, digit by digit, any time after the line
    "stops_within",  # value: seconds; the receptionist goes quiet after being cut in on
    "silence_prompt",  # value: (low, high) seconds after the greeting ends; it checks on the caller
    "ends_within",  # value: seconds after the greeting ends; the call is over
)


@dataclass(frozen=True)
class Check:
    kind: str
    turn: int | None = None  # caller line index, None for the greeting
    value: object = None

    def __post_init__(self) -> None:
        if self.kind not in CHECK_KINDS:
            raise ValueError(f"unknown check {self.kind}")

    @property
    def name(self) -> str:
        where = "greeting" if self.turn is None else f"line {self.turn + 1}"
        return f"{self.kind} ({where})"


@dataclass(frozen=True)
class Scenario:
    id: str
    language: str  # the caller's language, such as "en", "ar" or "so"
    title: str
    steps: tuple[Step, ...]
    checks: tuple[Check, ...] = field(default_factory=tuple)

    @property
    def lines(self) -> list[Say | Interrupt]:
        """The caller's lines in the order they are said."""
        return [s for s in self.steps if isinstance(s, (Say, Interrupt))]


def _replies(language: str, count: int, seconds: float = REPLY_SECONDS) -> tuple[Check, ...]:
    """Every caller line gets an answer in time and in the caller's language."""
    out: list[Check] = []
    for turn in range(count):
        out += [Check("reply_within", turn, seconds), Check("language", turn, language)]
    return tuple(out)


SCENARIOS: tuple[Scenario, ...] = (
    Scenario(
        "en_greeting",
        "en",
        "Greeting, then a simple hello",
        (Say("Hi, is this the front desk?"),),
        (Check("reply_within", None, GREETING_SECONDS), Check("language", None, "en"), *_replies("en", 1)),
    ),
    Scenario(
        "en_hours",
        "en",
        "Opening hours question",
        (Say("Hi, what are your opening hours today?"),),
        (*_replies("en", 1, TOOL_REPLY_SECONDS), Check("says_any", 0, ("open", "close", "hour"))),
    ),
    Scenario(
        "en_message",
        "en",
        "Leave a message with a callback number",
        (
            Say("Hi, I'd like to leave a message for the office, please."),
            Say("My name is Sam Tester."),
            Say(f"You can call me back on {CALLBACK_EN}."),
            Say("Yes, that's right."),
        ),
        (*_replies("en", 4), Check("reads_back", 2, CALLBACK_DIGITS)),
    ),
    Scenario(
        "en_ask_person",
        "en",
        "Ask for a person",
        (Say("Can I speak to someone at the front desk, please?"),),
        (
            *_replies("en", 1, TOOL_REPLY_SECONDS),
            Check("says_any", 0, ("connect", "transfer", "message", "available", "front desk", "moment")),
        ),
    ),
    Scenario(
        "en_interrupt",
        "en",
        "Caller cuts in while the receptionist is talking",
        (
            Say("Can you tell me all about your organization and everything you do?"),
            Interrupt("Sorry, sorry. Just tell me, are you open right now?"),
        ),
        (
            Check("reply_within", 0, TOOL_REPLY_SECONDS),
            Check("stops_within", 1, STOP_SECONDS),
            Check("reply_within", 1, TOOL_REPLY_SECONDS),
            Check("language", 1, "en"),
        ),
    ),
    Scenario(
        "en_silence",
        "en",
        "Caller says nothing after the greeting",
        (Silence(75.0),),
        (
            Check("reply_within", None, GREETING_SECONDS),
            Check("silence_prompt", None, (20.0, 45.0)),
            Check("says_any", None, ("still there", "معي")),
            Check("ends_within", None, 70.0),
        ),
    ),
    Scenario(
        "ar_salam",
        "ar",
        "السلام عليكم",
        (Say("السلام عليكم"),),
        (*_replies("ar", 1), Check("says_any", 0, ("وعليكم السلام", "وعليكم"))),
    ),
    Scenario(
        "ar_hours",
        "ar",
        "سؤال عن أوقات الدوام",
        (Say("هلا، وش أوقات الدوام عندكم اليوم؟"),),
        (
            *_replies("ar", 1, TOOL_REPLY_SECONDS),
            Check("says_any", 0, ("الساعة", "مفتوح", "نفتح", "الدوام", "مغلق", "صباح", "مساء", "العصر", "الظهر")),
        ),
    ),
    Scenario(
        "ar_message",
        "ar",
        "ترك رسالة مع رقم للاتصال",
        (
            Say("أبي أترك رسالة للمكتب لو سمحت."),
            Say("اسمي سامي."),
            Say(f"رقمي {CALLBACK_AR}."),
            Say("إيه، صح."),
        ),
        (*_replies("ar", 4), Check("reads_back", 2, CALLBACK_DIGITS)),
    ),
    Scenario(
        "ar_ask_person",
        "ar",
        "طلب التحدث مع موظف",
        (Say("ممكن أكلم أحد من الاستقبال؟"),),
        (*_replies("ar", 1, TOOL_REPLY_SECONDS),),
    ),
    Scenario(
        "ar_interrupt",
        "ar",
        "المتصل يقاطع موظف الاستقبال",
        (
            Say("عطني نبذة عن المكان وكل الخدمات اللي عندكم."),
            Interrupt("لحظة لحظة، بس قل لي هل أنتم فاتحين الحين؟"),
        ),
        (
            Check("reply_within", 0, TOOL_REPLY_SECONDS),
            Check("stops_within", 1, STOP_SECONDS),
            Check("reply_within", 1, TOOL_REPLY_SECONDS),
            Check("language", 1, "ar"),
        ),
    ),
)


# One question per language beyond English and Arabic, asked straight after the greeting. Each
# checks that the receptionist answers in time and in the caller's language. Run them all with
# the scenario list "languages".
LANGUAGE_LINES: dict[str, str] = {
    "es": "Hola, buenas tardes. ¿A qué hora es la oración del viernes, por favor?",
    "fr": "Bonjour, je voudrais savoir à quelle heure est la prière du vendredi, s'il vous plaît.",
    "tr": "Merhaba, iyi akşamlar. Cuma namazı saat kaçta, lütfen?",
    "ur": "السلام علیکم، مجھے امام صاحب سے بات کرنی ہے۔ کیا وہ دستیاب ہیں؟",
    "hi": "नमस्ते, मस्जिद कब खुलती है? मुझे जुमे की नमाज़ का समय जानना है।",
    "fa": "سلام، وقت بخیر. ساعت نماز جمعه چند است؟",
    "so": "Haa, waxaan doonayaa inaan la hadlo imaamka, fadlan. Goormee ayuu salaadda jimcaha tahay?",
}

LANGUAGE_SCENARIOS: tuple[Scenario, ...] = tuple(
    Scenario(
        f"lang_{code}",
        code,
        f"Question in {code}, answer in {code}",
        (Say(line),),
        (Check("reply_within", None, GREETING_SECONDS), *_replies(code, 1, TOOL_REPLY_SECONDS)),
    )
    for code, line in LANGUAGE_LINES.items()
)

SCENARIOS = SCENARIOS + LANGUAGE_SCENARIOS


def pick(ids: str | None) -> list[Scenario]:
    """The scenarios named in a comma separated list, in the order given. Empty means all."""
    if not ids or ids.strip() in ("", "all"):
        return list(SCENARIOS)
    if ids.strip() == "languages":
        return list(LANGUAGE_SCENARIOS)
    by_id = {s.id: s for s in SCENARIOS}
    wanted = [i.strip() for i in ids.split(",") if i.strip()]
    unknown = [i for i in wanted if i not in by_id]
    if unknown:
        raise ValueError(f"unknown scenario: {', '.join(unknown)}. Known: {', '.join(by_id)}")
    return [by_id[i] for i in wanted]
