"""The parts of the test-call harness that need no network: scenarios, checks, audio and report."""
import importlib.util
import json
import wave
from array import array
from pathlib import Path

import pytest

from calltest.audio import RATE, Timeline, frame_levels, speech_spans, to_mono, write_wav
from calltest.checks import CallerLine, CallRecord, Heard, answered, evaluate, reply_latency, run_check, spoken_digits, words_after
from calltest.report import build_report, scenario_result, to_markdown
from calltest.scenarios import CALLBACK_AR, CALLBACK_DIGITS, CALLBACK_EN, SCENARIOS, Check, Interrupt, Say, Silence, pick
from hajib_agent.speech import read_back_number
from hajib_agent.tenant import NEUTRAL_FALLBACK_GREETING, call_test_number


# --- Scenarios -----------------------------------------------------------------------------------


class TestScenarios:
    def test_ids_are_unique(self):
        ids = [s.id for s in SCENARIOS]
        assert len(ids) == len(set(ids))

    def test_every_asked_for_situation_is_covered(self):
        ids = {s.id for s in SCENARIOS}
        for wanted in ("en_greeting", "en_hours", "en_message", "en_ask_person", "en_interrupt", "en_silence",
                       "ar_salam", "ar_hours", "ar_message", "ar_ask_person", "ar_interrupt"):
            assert wanted in ids

    def test_checks_only_name_lines_that_exist(self):
        for s in SCENARIOS:
            for c in s.checks:
                assert c.turn is None or 0 <= c.turn < len(s.lines), (s.id, c)

    def test_every_scenario_checks_something(self):
        assert all(s.checks for s in SCENARIOS)

    def test_arabic_scenarios_are_written_in_arabic(self):
        for s in SCENARIOS:
            if s.language == "ar":
                for line in s.lines:
                    assert any("؀" <= ch <= "ۿ" for ch in line.text), line.text
                    assert not any("a" <= ch.lower() <= "z" for ch in line.text), line.text

    def test_salam_scenario_says_salam(self):
        salam = next(s for s in SCENARIOS if s.id == "ar_salam")
        assert salam.lines[0].text == "السلام عليكم"

    def test_interrupt_scenarios_cut_in_and_check_the_stop(self):
        for sid in ("en_interrupt", "ar_interrupt"):
            s = next(x for x in SCENARIOS if x.id == sid)
            assert isinstance(s.steps[1], Interrupt)
            assert any(c.kind == "stops_within" and c.turn == 1 for c in s.checks)

    def test_silence_scenario_says_nothing(self):
        s = next(x for x in SCENARIOS if x.id == "en_silence")
        assert s.lines == [] and isinstance(s.steps[0], Silence)

    def test_callback_lines_spell_the_fictional_number(self):
        assert spoken_digits(CALLBACK_EN) == CALLBACK_DIGITS
        assert spoken_digits(CALLBACK_AR) == CALLBACK_DIGITS
        assert CALLBACK_DIGITS[3:6] == "555" and CALLBACK_DIGITS[6:8] == "01"  # 555-0100 to 0199: fiction

    def test_message_scenarios_check_the_read_back_after_the_number(self):
        for sid in ("en_message", "ar_message"):
            s = next(x for x in SCENARIOS if x.id == sid)
            check = next(c for c in s.checks if c.kind == "reads_back")
            assert CALLBACK_DIGITS in spoken_digits(s.lines[check.turn].text)

    def test_pick(self):
        assert len(pick("all")) == len(SCENARIOS)
        assert len(pick(None)) == len(SCENARIOS)
        assert [s.id for s in pick("ar_salam, en_hours")] == ["ar_salam", "en_hours"]
        with pytest.raises(ValueError):
            pick("nope")

    def test_unknown_check_kind_is_refused(self):
        with pytest.raises(ValueError):
            Check("sounds_nice", 0, True)


# --- Spoken digits -------------------------------------------------------------------------------


class TestSpokenDigits:
    def test_reads_the_receptionists_own_read_back(self):
        # The exact lines check_callback hands the model, in both languages.
        assert spoken_digits(read_back_number("3175550123", "en")) == "3175550123"
        assert spoken_digits(read_back_number("3175550123", "ar")) == "3175550123"

    def test_digits_words_and_arabic_indic_mixed(self):
        assert spoken_digits("317, five five five, ٠١٢٣") == "3175550123"

    def test_arabic_and_prefix(self):
        assert spoken_digits("ثلاثة وواحد") == "31"

    def test_other_words_are_ignored(self):
        assert spoken_digits("Is that right? Thank you.") == ""


# --- Checks --------------------------------------------------------------------------------------


def a_call() -> CallRecord:
    """A made-up call: greeting, one caller line, a reply with the number read back."""
    return CallRecord(
        "x",
        agent_joined=1.0,
        caller_lines=[CallerLine("My number is 317 555 0123.", 6.0, 8.0)],
        agent_speech=[(2.0, 5.0), (9.5, 13.0)],
        agent_text=[
            Heard(2.0, "Thank you for calling Demo Org A."),
            Heard(9.5, "That is three one seven, five five five, zero one two three. Is that right?"),
        ],
    )


class TestChecks:
    def test_reply_latency(self):
        rec = a_call()
        assert reply_latency(rec, None) == 1.0
        assert reply_latency(rec, 0) == 1.5

    def test_reply_within(self):
        assert run_check(Check("reply_within", 0, 2.0), a_call()).passed
        res = run_check(Check("reply_within", 0, 1.0), a_call())
        assert not res.passed and "1.50" in res.detail

    def test_no_reply(self):
        rec = a_call()
        rec.agent_speech = [(2.0, 5.0)]
        assert run_check(Check("reply_within", 0, 6.0), rec).detail == "no reply was heard"

    def test_words_are_split_by_caller_line(self):
        rec = a_call()
        assert words_after(rec, None) == "Thank you for calling Demo Org A."
        assert words_after(rec, 0).startswith("That is three")

    def test_language(self):
        rec = a_call()
        assert run_check(Check("language", 0, "en"), rec).passed
        assert not run_check(Check("language", 0, "ar"), rec).passed
        rec.agent_text[1] = Heard(9.5, "وعليكم السلام، كيف أقدر أساعدك؟")
        assert run_check(Check("language", 0, "ar"), rec).passed

    def test_language_with_no_words_fails(self):
        rec = a_call()
        rec.agent_text = rec.agent_text[:1]
        assert not run_check(Check("language", 0, "en"), rec).passed

    def test_says_any(self):
        assert run_check(Check("says_any", 0, ("right",)), a_call()).passed
        assert not run_check(Check("says_any", 0, ("closed",)), a_call()).passed

    def test_reads_back(self):
        assert run_check(Check("reads_back", 0, "3175550123"), a_call()).passed

    def test_reads_back_fails_on_a_wrong_digit(self):
        rec = a_call()
        rec.agent_text[1] = Heard(9.5, "That is three one seven, five five five, zero one two four.")
        assert not run_check(Check("reads_back", 0, "3175550123"), rec).passed

    def test_reads_back_across_two_pieces(self):
        rec = a_call()
        rec.agent_text[1:] = [Heard(9.5, "three one seven, five five five,"), Heard(11.0, "zero one two three?")]
        assert run_check(Check("reads_back", 0, "3175550123"), rec).passed

    def test_stops_within(self):
        rec = a_call()
        rec.caller_lines.append(CallerLine("Sorry, just tell me", 10.0, 11.5, interrupt=True))
        assert not run_check(Check("stops_within", 1, 2.0), rec).passed  # talked on until 13.0
        rec.agent_speech[1] = (9.5, 11.2)
        assert run_check(Check("stops_within", 1, 2.0), rec).passed

    def test_stops_within_when_not_talking(self):
        rec = a_call()
        rec.caller_lines.append(CallerLine("hello?", 20.0, 21.0, interrupt=True))
        assert "not talking" in run_check(Check("stops_within", 1, 2.0), rec).detail

    def test_silence_prompt_and_end(self):
        rec = CallRecord("s", agent_joined=1.0, agent_speech=[(2.0, 5.0), (35.0, 36.5), (52.0, 53.0)], ended=54.0)
        assert run_check(Check("silence_prompt", None, (20.0, 45.0)), rec).passed
        assert run_check(Check("ends_within", None, 70.0), rec).passed
        rec.ended = None
        assert not run_check(Check("ends_within", None, 70.0), rec).passed

    def test_check_on_a_line_never_said_fails(self):
        assert "ended before" in run_check(Check("reply_within", 3, 6.0), a_call()).detail

    def test_answered_spots_the_fallback(self):
        rec = a_call()
        assert answered(rec).passed
        rec.agent_text = [Heard(2.0, NEUTRAL_FALLBACK_GREETING)]
        res = answered(rec)
        assert not res.passed and "fallback" in res.detail
        rec.agent_text = [Heard(2.0, NEUTRAL_FALLBACK_GREETING.replace("'", "’"))]
        assert not answered(rec).passed

    def test_evaluate_adds_answered_and_the_error(self):
        scenario = pick("en_greeting")[0]
        rec = a_call()
        results = evaluate(scenario, rec)
        assert results[0].name == "answered"
        rec.error = "RuntimeError: the receptionist did not join within 30 s"
        results = evaluate(scenario, rec)
        assert results[0].name == "call ran" and not results[0].passed


# --- Audio ---------------------------------------------------------------------------------------


def tone(seconds: float, level: int = 3000) -> array:
    return array("h", [level if i % 2 else -level for i in range(int(seconds * RATE))])


def quiet(seconds: float) -> array:
    return array("h", bytes(2 * int(seconds * RATE)))


class TestAudio:
    def test_timeline_joins_back_to_back_frames(self):
        tl = Timeline()
        tl.add(0.0, quiet(0.01))
        tl.add(0.05, quiet(0.01))  # jitter, not a pause
        assert len(tl.samples) == 2 * RATE // 100

    def test_timeline_keeps_a_real_pause(self):
        tl = Timeline()
        tl.add(0.0, quiet(0.01))
        tl.add(1.0, tone(0.01))
        assert abs(tl.seconds - 1.01) < 0.001

    def test_speech_spans(self):
        samples = quiet(1.0) + tone(1.0) + quiet(0.3) + tone(0.5) + quiet(2.0) + tone(0.05) + quiet(1.0)
        spans = speech_spans(frame_levels(samples))
        assert spans == [(1.0, 2.8)]  # the short pause is joined, the 50 ms click is dropped

    def test_to_mono(self):
        stereo = array("h", [100, 300, -100, -300])
        assert list(to_mono(stereo.tobytes(), 2)) == [200, -200]
        assert list(to_mono(stereo.tobytes(), 1)) == [100, 300, -100, -300]

    def test_write_wav_stereo(self, tmp_path):
        path = tmp_path / "a" / "call.wav"
        write_wav(path, [tone(0.5), tone(1.0)])
        with wave.open(str(path)) as w:
            assert w.getnchannels() == 2 and w.getframerate() == RATE and w.getnframes() == RATE


# --- Report --------------------------------------------------------------------------------------


class TestReport:
    def test_report_round_trip(self):
        scenario = pick("en_message")[0]
        rec = a_call()
        rec.caller_heard = [Heard(7.0, "my number is 317 555 0123")]
        result = scenario_result(scenario, rec, evaluate(scenario, rec), "en_message/call.wav")
        report = build_report({"id": "r1", "target": "local", "agent_name": "hajib-call-test-1", "started": "now"}, [result])
        json.dumps(report, ensure_ascii=False)  # must be plain JSON
        assert report["summary"] == {"scenarios": 1, "passed": 0, "failed": 1}  # lines 2 to 4 never said
        assert result["latency_seconds"] == {"greeting": 1.0, "line 1": 1.5}
        whos = [row["who"] for row in result["conversation"]]
        assert whos == ["receptionist", "caller", "heard", "receptionist"]

    def test_markdown(self):
        scenario = pick("en_greeting")[0]
        rec = a_call()
        result = scenario_result(scenario, rec, evaluate(scenario, rec), "en_greeting/call.wav")
        md = to_markdown(build_report({"id": "r1", "target": "local", "agent_name": "a", "started": "now"}, [result]))
        assert "| en_greeting | en |" in md and "en_greeting/call.wav" in md
        assert "Receptionist" in md and "Caller (script)" in md
        assert "\u2014" not in md  # no em dashes


# --- Tenant for a test call ----------------------------------------------------------------------


class TestCallTestNumber:
    META = json.dumps({"call_test": True, "dialed_number": "+15550100001"})

    def test_listed_number_is_used(self):
        assert call_test_number(self.META, "+15550100009, +15550100001") == "+15550100001"

    def test_nothing_listed_means_no_tenant(self):
        assert call_test_number(self.META, None) is None
        assert call_test_number(self.META, "") is None

    def test_unlisted_number_is_ignored(self):
        assert call_test_number(self.META, "+15550100002") is None

    def test_must_say_it_is_a_test_call(self):
        meta = json.dumps({"dialed_number": "+15550100001"})
        assert call_test_number(meta, "+15550100001") is None
        meta = json.dumps({"call_test": "yes", "dialed_number": "+15550100001"})
        assert call_test_number(meta, "+15550100001") is None

    def test_bad_metadata(self):
        for meta in (None, "", "not json", "[]", json.dumps({"call_test": True, "dialed_number": 5})):
            assert call_test_number(meta, "+15550100001") is None


# --- The runner script loads and refuses unsafe arguments ------------------------------------------


def load_runner():
    path = Path(__file__).resolve().parents[1] / "scripts" / "call_test.py"
    spec = importlib.util.spec_from_file_location("call_test_script", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


class TestRunnerArgs:
    def test_local_needs_its_own_agent_name(self):
        runner = load_runner()
        with pytest.raises(SystemExit):
            runner.parse_args(["out"])  # would dispatch the deployed receptionist by mistake
        args = runner.parse_args(["out", "--agent-name", "hajib-call-test-1"])
        assert args.target == "local" and args.scenarios == "all"

    def test_deployed_defaults_to_the_deployed_name(self):
        runner = load_runner()
        args = runner.parse_args(["out", "--target", "deployed", "--test-number", "+15550100001"])
        assert args.agent_name == "hajib-receptionist"

    def test_caller_voices_exist(self):
        runner = load_runner()
        from hajib_agent.voices import VOICES

        assert all(v in VOICES for v in runner.CALLER_VOICES.values())
