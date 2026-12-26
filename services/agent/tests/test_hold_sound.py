from hajib_agent import warm


def test_music_keeps_default(tmp_path, monkeypatch):
    assert warm.hold_audio_for("music") == "music"
    assert warm.hold_audio_for(None) == "music"


def test_silence_plays_nothing():
    assert warm.hold_audio_for("silence") is None


def test_missing_file_falls_back(tmp_path, monkeypatch):
    monkeypatch.setattr(warm, "SOUNDS", tmp_path)
    assert warm.hold_audio_for("nasheed_1") == "music"


def test_nasheed_file_is_used(tmp_path, monkeypatch):
    (tmp_path / "nasheed-1.ogg").write_bytes(b"x")
    monkeypatch.setattr(warm, "SOUNDS", tmp_path)
    cfg = warm.hold_audio_for("nasheed_1")
    assert cfg not in ("music", None)
    assert str(cfg.source).endswith("nasheed-1.ogg")
