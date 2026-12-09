import json

from hajib_agent.demos import DEMO_MINUTES, DEMOS, demo_call, demo_org_id, demo_repository
from hajib_agent.tenant import resolve_test_tenant


def test_only_a_known_industry_starts_a_demo():
    assert demo_call(json.dumps({"mode": "demo", "industry": "restaurants"})) == ("restaurants", "en")
    assert demo_call(json.dumps({"mode": "demo", "industry": "restaurants", "language": "ar"})) == ("restaurants", "ar")
    assert demo_call(json.dumps({"mode": "demo", "industry": "banks"})) is None
    assert demo_call(json.dumps({"mode": "web_test", "industry": "restaurants"})) is None
    assert demo_call("not json") is None
    assert demo_call(None) is None


def test_every_demo_is_a_short_published_business_with_answers():
    for industry in DEMOS:
        for lang in ("en", "ar"):
            repo = demo_repository(industry, lang)
            ctx = resolve_test_tenant(repo, demo_org_id(industry))
            cfg = ctx.config
            assert cfg.published and cfg.max_call_minutes == DEMO_MINUTES
            assert not cfg.webhook_url and not cfg.transcripts_enabled
            assert repo.knowledge(demo_org_id(industry))
            assert "AI" in cfg.greeting or "ذكاء" in cfg.greeting


def test_only_the_restaurant_takes_orders():
    assert demo_repository("restaurants").get_published_config("demo-restaurants").orders_enabled
    assert not demo_repository("clinics").get_published_config("demo-clinics").orders_enabled
