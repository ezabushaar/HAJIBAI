from hajib_agent.status import record_routed_call, start_heartbeat


class Repo:
    def __init__(self, fail=False):
        self.rows, self.beats, self.fail = [], [], fail

    def record_status(self, org, dialed, version, at):
        if self.fail:
            raise RuntimeError("down")
        self.rows.append((org, dialed, version, at))

    def heartbeat(self, wid, version, at):
        self.beats.append((wid, version, at))


def test_records_real_routed_call():
    r = Repo()
    assert record_routed_call(r, "org1", "+13175550100", 7)
    assert r.rows[0][:3] == ("org1", "+13175550100", 7)


def test_no_number_records_nothing():
    r = Repo()
    assert not record_routed_call(r, "org1", None, 7)
    assert r.rows == []


def test_failure_never_breaks_the_call():
    assert not record_routed_call(Repo(fail=True), "org1", "+1", 1)


def test_repo_without_status_is_fine():
    assert not record_routed_call(object(), "org1", "+1", 1)
    assert start_heartbeat(object()) is None


def test_heartbeat_writes():
    import time
    r = Repo()
    start_heartbeat(r, "v6", interval=0.05)
    time.sleep(0.12)
    assert r.beats and r.beats[0][1] == "v6"


def test_supabase_upsert_shape():
    from hajib_agent.supabase_repo import SupabaseRepository
    calls = []
    repo = SupabaseRepository("https://x.supabase.co", "sb_secret_test", transport=lambda m, u, h, b: calls.append((m, u, h, b)) or [])
    repo.record_status("org1", "+1317", 3, "2026-12-28T00:00:00Z")
    m, u, h, b = calls[0]
    assert m == "POST" and "receptionist_status?on_conflict=organization_id" in u
    assert "merge-duplicates" in h["Prefer"] and b"\"applied_config_version\": 3" in b


def test_call_end_saves_words_in_the_same_write_as_the_length():
    from hajib_agent.agent import finish_with_details
    from hajib_agent.supabase_repo import SupabaseRepository

    repo = SupabaseRepository("https://x.supabase.co", "k")
    sent = []
    repo._send = lambda m, u, h, b=None: sent.append((m, u, b))
    ok = finish_with_details(repo.finish_call, "org", "cid", 42, "completed",
                             {"ended_reason": "caller_hung_up", "tags": ["booking"], "transcript": [{"role": "caller", "text": "hi"}]})
    assert ok is True and len(sent) == 1
    import json
    body = json.loads(sent[0][2])
    assert body["duration_seconds"] == 42 and body["ended_reason"] == "caller_hung_up"
    assert body["tags"] == ["booking"] and body["transcript"][0]["text"] == "hi"


def test_old_store_without_details_still_gets_the_length():
    from hajib_agent.agent import finish_with_details

    calls = []
    def finish(org, cid, seconds, outcome):
        calls.append(seconds)
    assert finish_with_details(finish, "o", "c", 9, "completed", {"ended_reason": "x"}) is False
    assert calls == [9]


def test_monitored_and_transcribed_is_one_sentence():
    from hajib_agent.speech import has_phrase, phrase

    assert phrase("monitored_transcribed", "en") == "This call may be monitored and transcribed."
    assert has_phrase("monitored_transcribed", "ar") and not has_phrase("monitored_transcribed", "xx")
