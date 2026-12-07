"""Embedding client for Ollama's /api/embeddings endpoint."""

import hashlib
import json as _json

import httpx

from app.config import settings


class EmbeddingClient:
    def __init__(self, model: str | None = None, url: str | None = None):
        self.model = model or settings.ollama_embedding_model
        self.url = url or settings.ollama_url

    def embed(self, text: str) -> list[float]:
        try:
            response = httpx.post(
                f"{self.url.rstrip('/')}/api/embeddings",
                json={"model": self.model, "prompt": text},
                timeout=settings.ollama_embed_timeout,
            )
            response.raise_for_status()
            data = response.json()
        except (httpx.HTTPError, _json.JSONDecodeError) as e:
            raise RuntimeError(f"Embedding request failed: {e}") from e

        if "error" in data:
            raise RuntimeError(f"Embedding model error: {data['error']}")
        if "embedding" not in data:
            raise ValueError(f"Unexpected embedding response: {list(data.keys())}")
        return data["embedding"]


class DemoEmbeddingClient:
    """Deterministic embedding client for demo/testing without Ollama.
    Uses SHA-256 hash to generate pseudo-random but consistent vectors.
    """
    DIM = 1024

    def embed(self, text: str) -> list[float]:
        # Create deterministic vector from text hash
        hash_bytes = hashlib.sha256(text.encode()).digest()
        # Expand to 1024 dimensions by repeating and mixing
        vec = []
        for i in range(self.DIM):
            byte_idx = i % 32
            vec.append((hash_bytes[byte_idx] / 255.0) * 2 - 1)  # -1 to 1
        # Normalize
        norm = sum(v * v for v in vec) ** 0.5
        return [v / norm for v in vec] if norm > 0 else [0.0] * self.DIM
