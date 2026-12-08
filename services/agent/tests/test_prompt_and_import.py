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


def test_agent_module_imports_without_credentials():
    # Proves the adapter matches the installed SDK names. Does not prove a live call works.
    mod = importlib.import_module("hajib_agent.agent")
    assert hasattr(mod, "entrypoint") and hasattr(mod, "Receptionist")
