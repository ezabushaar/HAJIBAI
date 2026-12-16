from hajib_agent.speech import MASJID_TERMS, MAX_KEYTERM_CHARS, MAX_KEYTERMS, stt_keyterms


def test_masjid_name_and_its_short_form_come_first():
    terms = stt_keyterms("Masjid Al-Fajr", MASJID_TERMS)
    assert terms[:2] == ["Masjid Al-Fajr", "Al-Fajr"]
    assert "الفجر" in terms and "Jumuah" in terms and "janazah" in terms


def test_keyterms_stay_within_provider_limits():
    terms = stt_keyterms("Masjid Al-Fajr", MASJID_TERMS)
    assert len(terms) <= MAX_KEYTERMS
    assert sum(len(t) for t in terms) <= MAX_KEYTERM_CHARS


def test_other_businesses_only_get_their_name():
    assert stt_keyterms("Brothers Wholesale") == ["Brothers Wholesale"]
