import pytest
import pytest_asyncio
from unittest.mock import MagicMock, patch

from app.llm.client import LLMClient
from app.llm.embeddings import EmbeddingClient


# ponytail: no DB needed for pure mocked LLM tests; override conftest autouse
@pytest_asyncio.fixture(scope="session", autouse=True)
async def setup_db():
    yield


def test_llm_client_chat_mocked():
    client = LLMClient()
    mock_response = MagicMock()
    mock_response.json.return_value = {"message": {"content": "hello"}}
    mock_response.raise_for_status = MagicMock()

    with patch("app.llm.client.httpx.post", return_value=mock_response):
        result = client.chat([{"role": "user", "content": "hi"}])

    assert result == "hello"


def test_llm_client_chat_demo_prefers_configured_model_then_falls_back():
    with patch("app.llm.client.settings.ollama_chat_model", "qwen3.5:35b"):
        client = LLMClient()
        called_models = []

        def fake_chat(messages, temperature=None, max_tokens=None):
            called_models.append(client.model)
            if client.model == "qwen3.5:35b":
                return "ok-dgx"
            raise RuntimeError("unexpected")

        with patch.object(client, "chat", side_effect=fake_chat):
            assert client.chat_demo([{"role": "user", "content": "hi"}]) == "ok-dgx"

        assert called_models == ["qwen3.5:35b"]
        assert client.model == "qwen3.5:35b"

        called_models.clear()

        def fake_chat_fallback(messages, temperature=None, max_tokens=None):
            called_models.append(client.model)
            if client.model == "qwen3:8b":
                return "ok-primary"
            raise RuntimeError("404")

        with patch.object(client, "chat", side_effect=fake_chat_fallback):
            assert client.chat_demo([{"role": "user", "content": "hi"}]) == "ok-primary"

        assert called_models == ["qwen3.5:35b", "qwen3:8b"]
        assert client.model == "qwen3.5:35b"


def test_embedding_client_embed_mocked():
    client = EmbeddingClient()
    mock_response = MagicMock()
    mock_response.json.return_value = {"embedding": [0.1, 0.2]}
    mock_response.raise_for_status = MagicMock()

    with patch("app.llm.embeddings.httpx.post", return_value=mock_response):
        result = client.embed("hi")

    assert result == [0.1, 0.2]


@pytest.mark.skip(reason="Requires Ollama running")
def test_llm_chat_live():
    client = LLMClient()
    response = client.chat([{"role": "user", "content": "Say hello"}])
    assert len(response) > 0


@pytest.mark.skip(reason="Requires Ollama running")
def test_embedding_embed_live():
    client = EmbeddingClient()
    vector = client.embed("hello")
    assert len(vector) > 0
