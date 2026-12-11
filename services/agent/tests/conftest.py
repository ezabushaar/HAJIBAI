import pytest

from hajib_agent.tools import KNOWLEDGE


@pytest.fixture(autouse=True)
def _fresh_knowledge_cache():
    """Each test starts with no knowledge cached from another test's organization."""
    KNOWLEDGE.clear()
    yield
    KNOWLEDGE.clear()
