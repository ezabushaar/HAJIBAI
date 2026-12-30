"""How the receptionist behaves on a phone line. Plain Python: nothing here imports LiveKit.

Turn-taking settings for AgentSession, numbers read back digit by digit in English or Arabic, and
the short lines said when the caller was not heard. Every LiveKit option name used below was
checked against livekit-agents 1.9.1 as installed (livekit/agents/voice/turn.py and
voice/agent_session.py). See docs/agent-quality.md for the reasons and the sources.
"""
from __future__ import annotations

import re

# --- Turn-taking ---------------------------------------------------------------------------------
#
# livekit-agents 1.9.1 already gives every AgentSession, when nothing is passed: the bundled silero
# VAD, the LiveKit turn detector (inference.TurnDetector, which lists Arabic and English), adaptive
# interruption handling on LiveKit Cloud, and preemptive replies. Those defaults are kept on purpose,
# and turn_detection is deliberately not passed: passing it marks it as "explicit" in the session,
# which changes how the SDK falls back. What is written here pins the values a phone call depends
# on, so an SDK upgrade that moves a default cannot quietly change how the receptionist takes turns.
PHONE_TURN_HANDLING: dict = {
    "endpointing": {
        # Wait at least half a second of silence before answering, and at most three. Callers
        # reading out a phone number pause between groups of digits; the turn detector holds the
        # turn open in those pauses, up to max_delay.
        "mode": "fixed",
        "min_delay": 0.5,
        "max_delay": 3.0,
    },
    "interruption": {
        "enabled": True,
        # Half a second of caller speech counts as a real interruption. Shorter sounds (a cough,
        # "mm", line noise) do not cut the receptionist off.
        "min_duration": 0.5,
        # If the caller made a noise and then said nothing for two seconds, it was not a real
        # interruption: carry on with what was being said instead of leaving dead air.
        "false_interruption_timeout": 2.0,
        "resume_false_interruption": True,
        # The goodbye is said uninterruptibly; caller audio heard over it is thrown away, not
        # answered after the line is closed.
        "discard_audio_if_uninterruptible": True,
    },
    "preemptive_generation": {
        # Start thinking about the reply while the caller finishes, so answers come sooner. Speech
        # is only produced once the turn is really over.
        "enabled": True,
        "preemptive_tts": False,
    },
}

# The caller spoke (the VAD heard speech) but no words came back from speech-to-text within this
# many seconds: ask them to say it again instead of sitting in silence.
TRANSCRIPTION_TIMEOUT = 3.0
# A repair is only asked for after real speech. A cough or a bump on the line is shorter than this.
MIN_UNHEARD_SPEECH = 0.6


# Words a masjid's callers say that speech-to-text often gets wrong, in English and Arabic.
MASJID_TERMS = (
    "As-salamu alaykum", "Wa alaykum as-salam", "masjid", "Al-Fajr", "Masjid Al-Fajr", "IMCA", "Jumuah", "khutbah", "iqamah", "adhan",
    "Fajr", "Dhuhr", "Asr", "Maghrib", "Isha", "janazah", "ghusl", "kafan", "zakat", "sadaqah",
    "nikah", "shahada", "halaqa", "Quran", "Ramadan", "Eid", "taraweeh", "iftar", "insha'Allah",
    "Alhamdulillah", "imam", "sheikh",
    "السلام عليكم", "مسجد", "الفجر", "الظهر", "العصر", "المغرب", "العشاء", "الجمعة", "خطبة",
    "جنازة", "زكاة", "صدقة", "نكاح", "الإمام", "رمضان", "العيد",
)
# Speech-to-text providers cap key terms (Deepgram: 100 terms, 1,200 characters in all).
MAX_KEYTERMS = 60
MAX_KEYTERM_CHARS = 1000


def stt_keyterms(organization_name: str, extra: tuple[str, ...] | list[str] = ()) -> list[str]:
    """Words the speech-to-text should expect: the organization's own name, and a few others.

    Names are what speech-to-text most often gets wrong, and a caller saying the business name is
    a common way a call starts. A hyphenated part of the name ("Al-Fajr") is added on its own, as
    callers often say just that. Empty and duplicate entries are dropped; the list stays within the
    providers' limits.
    """
    name = " ".join((organization_name or "").split())
    parts = [w for w in name.split(" ") if "-" in w.strip("-")]
    terms: list[str] = []
    used = 0
    for raw in (name, *parts, *extra):
        term = " ".join((raw or "").split())
        if not term or len(term) > 100 or term.lower() in {t.lower() for t in terms}:
            continue
        if len(terms) >= MAX_KEYTERMS or used + len(term) > MAX_KEYTERM_CHARS:
            break
        terms.append(term)
        used += len(term)
    return terms


# --- Numbers -------------------------------------------------------------------------------------

# Arabic-Indic (U+0660..U+0669) and Eastern Arabic-Indic, used in Persian and Urdu (U+06F0..U+06F9).
_DIGIT_MAP = {ord(c): str(i) for i, c in enumerate("٠١٢٣٤٥٦٧٨٩")}
_DIGIT_MAP.update({ord(c): str(i) for i, c in enumerate("۰۱۲۳۴۵۶۷۸۹")})

_EN_DIGITS = ("zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine")
_AR_DIGITS = ("صفر", "واحد", "اثنين", "ثلاثة", "أربعة", "خمسة", "ستة", "سبعة", "ثمانية", "تسعة")


def ascii_digits(text: str) -> str:
    """The same text with Arabic and Persian digits written as 0 to 9. Nothing else changes.

    Arabic speech-to-text can write a phone number as ٣١٧٥٥٥٠١٢٣. Without this it is rejected.
    """
    return (text or "").translate(_DIGIT_MAP)


def phone_digits(text: str) -> str:
    """Only the digits of a phone number, with a leading + kept. "(317) 555-0123" -> "3175550123"."""
    text = ascii_digits(text).strip()
    digits = re.sub(r"\D", "", text)
    if text.startswith("+"):
        return "+" + digits
    if text.startswith("00") and len(digits) > 2:  # 00 is the international prefix: 00966... is +966...
        return "+" + digits[2:]
    return digits


def group_digits(digits: str) -> list[str]:
    """Split digits into groups a person can hold in their head: threes, with a last group of four.

    "3175550123" -> ["317", "555", "0123"]. Never a group of one.
    """
    digits = re.sub(r"\D", "", digits)
    if len(digits) <= 4:
        return [digits] if digits else []
    groups = [digits[i : i + 3] for i in range(0, len(digits), 3)]
    if len(groups[-1]) == 1:
        groups[-2:] = [groups[-2] + groups[-1]]
    return groups


def read_back_number(number: str, language: str = "en") -> str:
    """A phone number as it should be said aloud to confirm it: every digit on its own, in groups.

    English: "three one seven, five five five, zero one two three". Digits are
    written as words so a voice never reads "555" as "five hundred fifty five". Arabic uses the
    Arabic digit words and the Arabic comma, so an Arabic voice reads them the same way.
    """
    digits = phone_digits(number)
    plus = digits.startswith("+")
    words = _AR_DIGITS if language == "ar" else _EN_DIGITS
    sep = "، " if language == "ar" else ", "
    bare = digits.lstrip("+")
    if plus and len(bare) == 11 and bare.startswith("1"):
        groups = ["1", *group_digits(bare[1:])]  # +1 and a ten digit US or Canadian number
    else:
        groups = group_digits(bare)
    spoken = [" ".join(words[int(d)] for d in group) for group in groups]
    if plus:
        spoken.insert(0, "زائد" if language == "ar" else "plus")
    return sep.join(spoken)


# --- Lines said by the system, not by the model ---------------------------------------------------

PHRASES: dict[str, dict[str, str]] = {
    # The caller spoke but nothing was understood.
    "repeat": {
        "en": "Sorry, I didn't catch that. Could you say it again?",
        "ar": "عفواً، ما سمعتك بوضوح. ممكن تعيد مرة ثانية؟",
    },
    # The caller has been silent for a while.
    "silence": {
        "en": "Are you still there?",
        "ar": "هل ما زلت معي؟",
    },
    "wrap_up": {
        "en": "We are near the time limit for this call.",
        "ar": "اقتربنا من نهاية الوقت المسموح لهذه المكالمة.",
    },
    # Said with the greeting when the owner keeps call transcripts.
    "transcribed": {
        "en": "This call is transcribed.",
        "ar": "هذه المكالمة يتم تحويلها إلى نص مكتوب.",
    },
    # Said after the greeting when the organization's included minutes are used up (see usage.py).
    "limited": {
        "en": "Our line is limited right now, but I can take a message for the team.",
        "ar": "خطنا محدود حالياً، لكن أقدر آخذ رسالة للفريق.",
    },
    # Added to the greeting when the owner's greeting does not already say it is an AI.
    "ai_intro": {
        "en": "I'm the AI assistant.",
        "ar": "معك المساعد الآلي.",
    },
    # Added to the greeting when the owner may listen in.
    "monitored": {
        "en": "This call may be monitored.",
        "ar": "قد تتم متابعة هذه المكالمة.",
    },
    # Live listen and transcripts both on: one sentence instead of two (only where it is written).
    "monitored_transcribed": {
        "en": "This call may be monitored and transcribed.",
        "ar": "قد تتم متابعة هذه المكالمة وتحويلها إلى نص مكتوب.",
        "es": "Esta llamada puede ser supervisada y se transcribe.",
        "fr": "Cet appel peut être écouté et il est transcrit.",
        "tr": "Bu görüşme dinlenebilir ve yazıya dökülüyor.",
        "ur": "یہ کال سنی جا سکتی ہے اور اسے لکھا جا رہا ہے۔",
        "hi": "यह कॉल सुनी जा सकती है और इसे लिखा जा रहा है।",
        "fa": "ممکن است این تماس شنیده شود و متن آن نوشته می‌شود.",
        "so": "Wicitaankan waa la dhageysan karaa, waana la qorayaa.",
    },
    # Added to the greeting when the owner records calls.
    "recorded": {
        "en": "This call is recorded.",
        "ar": "هذه المكالمة مسجلة.",
        "es": "Esta llamada se graba.",
        "fr": "Cet appel est enregistré.",
        "tr": "Bu görüşme kaydediliyor.",
        "ur": "یہ کال ریکارڈ کی جا رہی ہے۔",
        "hi": "यह कॉल रिकॉर्ड की जा रही है।",
        "fa": "این تماس ضبط می‌شود.",
        "so": "Wicitaankan waa la duubayaa.",
    },
    # Said when the owner takes over the call from the dashboard.
    "handover": {
        "en": "One moment, I'm connecting you with a member of our team now.",
        "ar": "لحظة من فضلك، أحوّلك الآن لأحد أعضاء الفريق.",
    },
    "goodbye": {
        "en": "Thank you for calling. Goodbye.",
        "ar": "شكراً لاتصالك. مع السلامة.",
    },
    # Live transfer: said while a staff phone rings, and once someone answered.
    "transfer_hold": {
        "en": "Please hold while I try to connect you.",
        "ar": "لحظة من فضلك، أحاول أوصلك الآن.",
    },
    "transfer_still_ringing": {
        "en": "Still ringing. Thank you for holding.",
        "ar": "ما زال يرن. شكراً على انتظارك.",
    },
    "transfer_connected": {
        "en": "You are now connected. Goodbye from the receptionist.",
        "ar": "تم توصيلك الآن. مع السلامة.",
    },
}


PHRASES.update({
    "team_connecting": {
        "en": "Thanks for calling {business}. I'm the AI assistant. Connecting you to {name} now, one moment.",
        "ar": "شكرًا لاتصالك بـ{business}. أنا المساعد الذكي. أوصلك الآن بـ{name}، لحظة من فضلك.",
    },
    "team_ringing": {
        "en": "Connecting you to {name}, one moment.",
        "ar": "أوصلك بـ{name}، لحظة من فضلك.",
    },
    "team_still_ringing": {
        "en": "Still ringing, thanks for waiting.",
        "ar": "ما زال يرن، شكرًا على انتظارك.",
    },
    "team_no_answer": {
        "en": "{name} isn't available right now. I can take a message for them, or help with something else.",
        "ar": "{name} غير متاح الآن. أقدر آخذ رسالة له، أو أساعدك بشيء آخر.",
    },
})


# The same lines in Spanish, French, Turkish and Hindi.
_MORE: dict[str, dict[str, str]] = {
    "repeat": {
        "es": "Perdón, no le escuché bien. ¿Me lo puede repetir?",
        "fr": "Pardon, je n'ai pas bien entendu. Pouvez-vous répéter ?",
        "tr": "Kusura bakmayın, tam duyamadım. Tekrar söyler misiniz?",
        "hi": "माफ़ कीजिए, मैं ठीक से सुन नहीं पाया। क्या आप दोबारा बता सकते हैं?",
    },
    "silence": {
        "es": "¿Sigue ahí?",
        "fr": "Vous êtes toujours là ?",
        "tr": "Hâlâ orada mısınız?",
        "hi": "क्या आप अभी भी लाइन पर हैं?",
    },
    "wrap_up": {
        "es": "Estamos cerca del límite de tiempo de esta llamada.",
        "fr": "Nous approchons de la limite de temps de cet appel.",
        "tr": "Bu görüşmenin süre sınırına yaklaştık.",
        "hi": "इस कॉल का वक़्त लगभग ख़त्म होने वाला है।",
    },
    "transcribed": {
        "es": "Esta llamada se transcribe.",
        "fr": "Cet appel est transcrit.",
        "tr": "Bu görüşme yazıya dökülmektedir.",
        "hi": "इस कॉल को लिखा जा रहा है।",
    },
    "limited": {
        "es": "Nuestra línea está limitada ahora mismo, pero puedo tomar un mensaje para el equipo.",
        "fr": "Notre ligne est limitée pour le moment, mais je peux prendre un message pour l'équipe.",
        "tr": "Hattımız şu anda kısıtlı, ama ekip için bir mesaj alabilirim.",
        "hi": "हमारी लाइन अभी सीमित है, लेकिन मैं टीम के लिए आपका पैग़ाम ले सकता हूँ।",
    },
    "ai_intro": {
        "es": "Soy el asistente de inteligencia artificial.",
        "fr": "Je suis l'assistant IA.",
        "tr": "Ben yapay zekâ asistanıyım.",
        "hi": "मैं एआई असिस्टेंट हूँ।",
    },
    "monitored": {
        "es": "Esta llamada puede ser supervisada.",
        "fr": "Cet appel peut être écouté.",
        "tr": "Bu görüşme dinlenebilir.",
        "hi": "यह कॉल सुनी जा सकती है।",
    },
    "handover": {
        "es": "Un momento, le comunico ahora con un miembro de nuestro equipo.",
        "fr": "Un instant, je vous mets en relation avec un membre de notre équipe.",
        "tr": "Bir saniye, sizi şimdi ekibimizden birine bağlıyorum.",
        "hi": "एक लम्हा, मैं आपको अभी हमारी टीम के किसी साथी से मिलाता हूँ।",
    },
    "goodbye": {
        "es": "Gracias por llamar. Adiós.",
        "fr": "Merci de votre appel. Au revoir.",
        "tr": "Aradığınız için teşekkürler. Hoşça kalın.",
        "hi": "कॉल करने का शुक्रिया। ख़ुदा हाफ़िज़।",
    },
    "transfer_hold": {
        "es": "Por favor espere mientras intento comunicarle.",
        "fr": "Veuillez patienter, j'essaie de vous mettre en relation.",
        "tr": "Lütfen bekleyin, sizi bağlamaya çalışıyorum.",
        "hi": "बराए मेहरबानी इंतज़ार कीजिए, मैं आपको मिलाने की कोशिश कर रहा हूँ।",
    },
    "transfer_still_ringing": {
        "es": "Sigue sonando. Gracias por esperar.",
        "fr": "Ça sonne toujours. Merci de patienter.",
        "tr": "Hâlâ çalıyor. Beklediğiniz için teşekkürler.",
        "hi": "घंटी अभी बज रही है। इंतज़ार का शुक्रिया।",
    },
    "transfer_connected": {
        "es": "Ya está comunicado. Adiós de parte de la recepción.",
        "fr": "Vous êtes maintenant en ligne. Au revoir de la part de l'accueil.",
        "tr": "Şimdi bağlandınız. Resepsiyondan hoşça kalın.",
        "hi": "अब आप जुड़ गए हैं। ख़ुदा हाफ़िज़।",
    },
    "team_connecting": {
        "es": "Gracias por llamar a {business}. Soy el asistente de inteligencia artificial. Le comunico ahora con {name}, un momento.",
        "fr": "Merci d'avoir appelé {business}. Je suis l'assistant IA. Je vous mets en relation avec {name}, un instant.",
        "tr": "{business} aradığınız için teşekkürler. Ben yapay zekâ asistanıyım. Sizi şimdi {name} ile bağlıyorum, bir saniye.",
        "hi": "{business} को कॉल करने का शुक्रिया। मैं एआई असिस्टेंट हूँ। मैं आपको अभी {name} से मिलाता हूँ, एक लम्हा।",
    },
    "team_ringing": {
        "es": "Le comunico con {name}, un momento.",
        "fr": "Je vous mets en relation avec {name}, un instant.",
        "tr": "Sizi {name} ile bağlıyorum, bir saniye.",
        "hi": "मैं आपको {name} से मिला रहा हूँ, एक लम्हा।",
    },
    "team_still_ringing": {
        "es": "Sigue sonando, gracias por esperar.",
        "fr": "Ça sonne toujours, merci de patienter.",
        "tr": "Hâlâ çalıyor, beklediğiniz için teşekkürler.",
        "hi": "घंटी अभी बज रही है, इंतज़ार का शुक्रिया।",
    },
    "team_no_answer": {
        "es": "{name} no está disponible ahora. Puedo tomarle un mensaje o ayudarle con otra cosa.",
        "fr": "{name} n'est pas disponible pour le moment. Je peux prendre un message ou vous aider pour autre chose.",
        "tr": "{name} şu anda müsait değil. Onun için mesaj alabilirim ya da başka bir konuda yardımcı olabilirim.",
        "hi": "{name} अभी दस्तयाब नहीं हैं। मैं उनके लिए पैग़ाम ले सकता हूँ, या किसी और चीज़ में मदद कर सकता हूँ।",
    },
}
# Hindi in Urdu letters (Eleven v4 Turbo speaks Urdu), and Persian and Somali.
_MORE_2: dict[str, dict[str, str]] = {
    "repeat": {
        "ur": "معاف کیجیے، میں ٹھیک سے سن نہیں پایا۔ کیا آپ دوبارہ بتا سکتے ہیں؟",
        "fa": "ببخشید، درست نشنیدم. می‌شود دوباره بگویید؟",
        "so": "Waan ka xumahay, si fiican uma maqlin. Ma ku celin kartaa?",
    },
    "silence": {
        "ur": "کیا آپ ابھی بھی لائن پر ہیں؟",
        "fa": "هنوز پشت خط هستید؟",
        "so": "Weli ma joogtaa?",
    },
    "wrap_up": {
        "ur": "اس کال کا وقت تقریباً ختم ہونے والا ہے۔",
        "fa": "به پایان زمان این تماس نزدیک شده‌ایم.",
        "so": "Waxaan ku dhow nahay xadka waqtiga wicitaankan.",
    },
    "transcribed": {
        "ur": "اس کال کو لکھا جا رہا ہے۔",
        "fa": "این تماس به متن تبدیل می‌شود.",
        "so": "Wicitaankan waa la qorayaa.",
    },
    "limited": {
        "ur": "ہماری لائن ابھی محدود ہے، لیکن میں ٹیم کے لیے آپ کا پیغام لے سکتا ہوں۔",
        "fa": "خط ما در حال حاضر محدود است، اما می‌توانم برای تیم پیغام بگیرم.",
        "so": "Khadkayagu hadda waa xaddidan yahay, laakiin fariin ayaan kaaga qaadi karaa kooxda.",
    },
    "ai_intro": {
        "ur": "میں اے آئی اسسٹنٹ ہوں۔",
        "fa": "من دستیار هوش مصنوعی هستم.",
        "so": "Waxaan ahay kaaliyaha AI-ga.",
    },
    "monitored": {
        "ur": "یہ کال سنی جا سکتی ہے۔",
        "fa": "ممکن است این تماس شنیده شود.",
        "so": "Wicitaankan waa la dhageysan karaa.",
    },
    "handover": {
        "ur": "ایک لمحہ، میں آپ کو ابھی ہماری ٹیم کے کسی ساتھی سے ملاتا ہوں۔",
        "fa": "یک لحظه، الان شما را به یکی از اعضای تیم وصل می‌کنم.",
        "so": "Daqiiqad, hadda waxaan kugu xirayaa qof ka mid ah kooxdayada.",
    },
    "goodbye": {
        "ur": "کال کرنے کا شکریہ۔ خدا حافظ۔",
        "fa": "ممنون از تماستان. خدانگهدار.",
        "so": "Mahadsanid wicitaanka. Nabad gelyo.",
    },
    "transfer_hold": {
        "ur": "براہ مہربانی انتظار کیجیے، میں آپ کو ملانے کی کوشش کر رہا ہوں۔",
        "fa": "لطفاً منتظر بمانید، در حال وصل کردن شما هستم.",
        "so": "Fadlan sug, waxaan isku dayayaa inaan ku xiro.",
    },
    "transfer_still_ringing": {
        "ur": "گھنٹی ابھی بج رہی ہے۔ انتظار کا شکریہ۔",
        "fa": "هنوز زنگ می‌خورد. ممنون از صبرتان.",
        "so": "Weli wuu dhacayaa. Mahadsanid sugitaanka.",
    },
    "transfer_connected": {
        "ur": "اب آپ جڑ گئے ہیں۔ خدا حافظ۔",
        "fa": "اکنون وصل شدید. خدانگهدار.",
        "so": "Hadda waad ku xiran tahay. Nabad gelyo.",
    },
    "team_connecting": {
        "ur": "{business} کو کال کرنے کا شکریہ۔ میں اے آئی اسسٹنٹ ہوں۔ میں آپ کو ابھی {name} سے ملاتا ہوں، ایک لمحہ۔",
        "fa": "ممنون که با {business} تماس گرفتید. من دستیار هوش مصنوعی هستم. الان شما را به {name} وصل می‌کنم، یک لحظه.",
        "so": "Mahadsanid inaad wacday {business}. Waxaan ahay kaaliyaha AI-ga. Hadda waxaan kugu xirayaa {name}, daqiiqad.",
    },
    "team_ringing": {
        "ur": "میں آپ کو {name} سے ملا رہا ہوں، ایک لمحہ۔",
        "fa": "در حال وصل کردن شما به {name}، یک لحظه.",
        "so": "Waxaan kugu xirayaa {name}, daqiiqad.",
    },
    "team_still_ringing": {
        "ur": "گھنٹی ابھی بج رہی ہے، انتظار کا شکریہ۔",
        "fa": "هنوز زنگ می‌خورد، ممنون از صبرتان.",
        "so": "Weli wuu dhacayaa, mahadsanid sugitaanka.",
    },
    "team_no_answer": {
        "ur": "{name} ابھی دستیاب نہیں ہیں۔ میں ان کے لیے پیغام لے سکتا ہوں، یا کسی اور چیز میں مدد کر سکتا ہوں۔",
        "fa": "{name} الان در دسترس نیست. می‌توانم برایش پیغام بگیرم یا در کار دیگری کمکتان کنم.",
        "so": "{name} hadda ma heli karo. Fariin ayaan u qaadi karaa, ama wax kale ayaan kaa caawin karaa.",
    },
}
for _more in (_MORE, _MORE_2):
    for _name, _lines in _more.items():
        PHRASES[_name].update(_lines)


def has_phrase(name: str, language: str | None) -> bool:
    """Is this line written in that language (no English fallback)?"""
    return (language or "en") in PHRASES.get(name, {})


def phrase(name: str, language: str | None) -> str:
    """A system line in the caller's language. English when the language is unknown or unlisted."""
    lines = PHRASES[name]
    return lines.get(language or "en", lines["en"])
