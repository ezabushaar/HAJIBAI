from datetime import datetime, timedelta, timezone

import pytest

from hajib_agent.guards import (
    LoopGuard,
    ReplyTimer,
    caller_mood,
    looks_like_spam,
    mood_tags,
    similarity,
)

NOW = datetime(2026, 12, 9, 15, 0, tzinfo=timezone.utc)


class TestLoopGuard:
    def test_the_same_reply_three_times_is_a_loop(self):
        guard = LoopGuard()
        assert guard.add("Sorry, could you say your name again?") is False
        assert guard.add("Sorry, could you say your name again?") is False
        assert guard.add("Sorry, could you say your name again please?") is True

    def test_different_replies_are_not_a_loop(self):
        guard = LoopGuard()
        for line in ["We open at nine.", "Parking is behind the building.", "Can I take a message?", "Thank you."]:
            assert guard.add(line) is False

    def test_only_recent_replies_count(self):
        guard = LoopGuard()
        guard.add("Could you say that again?")
        for i in range(6):
            guard.add(f"Here is fact number {i} about the shop.")
        assert guard.add("Could you say that again?") is False

    def test_empty_replies_are_ignored(self):
        guard = LoopGuard()
        assert not any(guard.add("") for _ in range(5))

    def test_similarity(self):
        assert similarity("a b c", "a b c") == 1.0
        assert similarity("", "a") == 0.0


class TestMood:
    @pytest.mark.parametrize(
        "lines",
        [
            ["Hi, this is urgent, the pipe burst"],
            ["We have a leak in the kitchen"],
            ["أحتاج أحد بسرعة، الموضوع عاجل"],
            ["I'm really upset, this is urgent"],  # urgent wins
        ],
    )
    def test_urgent(self, lines):
        assert caller_mood(lines) == "urgent"

    @pytest.mark.parametrize(
        "lines",
        [
            ["This is the third time I'm calling and nobody called me back"],
            ["Honestly this is ridiculous"],
            ["أنا زعلان من الخدمة"],
        ],
    )
    def test_upset(self, lines):
        assert caller_mood(lines) == "upset"

    @pytest.mark.parametrize(
        "lines",
        [
            ["Are you open right now?"],
            ["Do you sell smoke shop supplies?"],
            ["What are your prices for wholesale?"],
            [],
            [""],
        ],
    )
    def test_calm(self, lines):
        assert caller_mood(lines) == "calm"

    def test_words_inside_other_words_do_not_count(self):
        assert caller_mood(["I want to book a leakproof bottle order"]) == "calm"

    def test_tags(self):
        assert mood_tags("urgent") == ["urgent"]
        assert mood_tags("upset") == ["complaint"]
        assert mood_tags("calm") == []


class TestSpam:
    def calls(self, *ages_and_seconds):
        return [(NOW - timedelta(minutes=age), seconds) for age, seconds in ages_and_seconds]

    def test_four_short_calls_in_a_day(self):
        assert looks_like_spam(self.calls((10, 3), (60, 5), (120, 2), (600, 8)), NOW)

    def test_three_is_not_enough(self):
        assert not looks_like_spam(self.calls((10, 3), (60, 5), (120, 2)), NOW)

    def test_one_real_conversation_means_not_spam(self):
        assert not looks_like_spam(self.calls((10, 3), (60, 5), (120, 2), (600, 240)), NOW)

    def test_old_calls_do_not_count(self):
        assert not looks_like_spam(self.calls((10, 3), (60, 5), (120, 2), (60 * 30, 2)), NOW)

    def test_calls_without_a_length_are_left_out(self):
        assert not looks_like_spam(self.calls((10, 3), (60, 5), (120, 2), (130, None)), NOW)


class TestReplyTimer:
    def test_median_wait(self):
        timer = ReplyTimer()
        for stop, start in [(1.0, 1.8), (10.0, 11.2), (20.0, 20.9)]:
            timer.caller_stopped(stop)
            timer.receptionist_started(start)
        assert timer.waits_ms == [800, 1200, 900]
        assert timer.median_ms() == 900

    def test_even_count(self):
        timer = ReplyTimer()
        for stop, start in [(0.0, 1.0), (5.0, 7.0)]:
            timer.caller_stopped(stop)
            timer.receptionist_started(start)
        assert timer.median_ms() == 1500

    def test_greeting_is_not_a_reply(self):
        timer = ReplyTimer()
        timer.receptionist_started(0.5)
        assert timer.median_ms() is None

    def test_one_reply_per_turn(self):
        timer = ReplyTimer()
        timer.caller_stopped(1.0)
        timer.receptionist_started(2.0)
        timer.receptionist_started(3.0)
        assert timer.waits_ms == [1000]
