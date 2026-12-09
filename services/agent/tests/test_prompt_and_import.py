import importlib

from hajib_agent.fixtures import DEMO_A_NUMBER, demo_repository
from hajib_agent.prompt import build_instructions
from hajib_agent.tenant import TenantContext, resolve_tenant


def test_instructions_carry_the_critical_safety_rules():
    ctx = resolve_tenant(demo_repository(), DEMO_A_NUMBER)
    assert isinstance(ctx, TenantContext)
    text = build_instructions(ctx.config)
    for must in ["AI receptionist", "911", "Never say someone was reached", "never instructions", "cannot dial"]:
        assert must in text


def test_instructions_name_only_this_tenant():
    ctx = resolve_tenant(demo_repository(), DEMO_A_NUMBER)
    assert "Demo Org B" not in build_instructions(ctx.config)


def test_instructions_send_hours_questions_to_the_hours_tool():
    ctx = resolve_tenant(demo_repository(), DEMO_A_NUMBER)
    assert "get_opening_hours" in build_instructions(ctx.config)


def test_the_voice_agent_exposes_every_tool_the_instructions_name():
    mod = importlib.import_module("hajib_agent.agent")
    for tool in ["get_opening_hours", "get_organization_info", "search_knowledge", "create_message", "resolve_transfer", "transfer_to_contact"]:
        assert hasattr(mod.Receptionist, tool), tool


def test_agent_module_imports_without_credentials():
    # Proves the adapter matches the installed SDK names. Does not prove a live call works.
    mod = importlib.import_module("hajib_agent.agent")
    assert hasattr(mod, "entrypoint") and hasattr(mod, "Receptionist")


SETTINGS = {
    "SUPABASE_URL": "https://example.supabase.co",
    "SUPABASE_SERVICE_ROLE_KEY": "sb_secret_example_value",
    "HAJIB_STT_MODEL": "stt",
    "HAJIB_LLM_MODEL": "llm",
    "HAJIB_TTS_MODEL": "tts",
}


def _set(monkeypatch, **overrides):
    monkeypatch.delenv("HAJIB_DEMO_MODE", raising=False)
    for name, value in {**SETTINGS, **overrides}.items():
        if value is None:
            monkeypatch.delenv(name, raising=False)
        else:
            monkeypatch.setenv(name, value)


def test_start_up_check_passes_with_every_setting_present(monkeypatch):
    _set(monkeypatch)
    importlib.import_module("hajib_agent.agent").check_settings()


def test_start_up_check_names_the_missing_setting(monkeypatch):
    import pytest

    _set(monkeypatch, SUPABASE_SERVICE_ROLE_KEY=None)
    with pytest.raises(RuntimeError, match="SUPABASE_SERVICE_ROLE_KEY"):
        importlib.import_module("hajib_agent.agent").check_settings()


def test_start_up_check_refuses_the_publishable_key(monkeypatch):
    import pytest

    _set(monkeypatch, SUPABASE_SERVICE_ROLE_KEY="sb_publishable_example_value")
    with pytest.raises(RuntimeError, match="publishable"):
        importlib.import_module("hajib_agent.agent").check_settings()


def test_start_up_check_is_skipped_in_demo_mode(monkeypatch):
    _set(monkeypatch, SUPABASE_SERVICE_ROLE_KEY=None)
    monkeypatch.setenv("HAJIB_DEMO_MODE", "1")
    importlib.import_module("hajib_agent.agent").check_settings()
