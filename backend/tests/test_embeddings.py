from types import SimpleNamespace
from unittest.mock import MagicMock, patch

import pytest

from app.schemas.document import Clause, DocumentStructure
from app.services.embeddings import EmbeddingService
from app.vector.client import HybridVectorStore


def test_hybrid_vector_store_defaults_to_settings_qdrant_url(tmp_path):
    prev_instance = HybridVectorStore._instance
    HybridVectorStore._instance = None
    try:
        with (
            patch("app.vector.client.QdrantClient") as mock_qdrant,
            patch("app.vector.client.settings.qdrant_url", "http://qdrant:6333"),
        ):
            HybridVectorStore(index_path=str(tmp_path / "tantivy"))
        mock_qdrant.assert_called_once_with(url="http://qdrant:6333")
    finally:
        HybridVectorStore._instance = prev_instance


def test_ensure_collection_recreates_on_dimension_mismatch():
    store = object.__new__(HybridVectorStore)
    store.qdrant = MagicMock()
    store.qdrant.get_collection.return_value = SimpleNamespace(
        config=SimpleNamespace(params=SimpleNamespace(vectors=SimpleNamespace(size=1024)))
    )

    store.ensure_collection("regulation_chunks", size=4096)

    store.qdrant.delete_collection.assert_called_once_with(collection_name="regulation_chunks")
    store.qdrant.create_collection.assert_called_once()
    assert store.qdrant.create_collection.call_args.kwargs["vectors_config"].size == 4096


def test_ensure_collection_keeps_matching_dimension():
    store = object.__new__(HybridVectorStore)
    store.qdrant = MagicMock()
    store.qdrant.get_collection.return_value = SimpleNamespace(
        config=SimpleNamespace(params=SimpleNamespace(vectors=SimpleNamespace(size=4096)))
    )

    store.ensure_collection("regulation_chunks", size=4096)

    store.qdrant.delete_collection.assert_not_called()
    store.qdrant.create_collection.assert_not_called()


@pytest.mark.skip(reason="Requires Qdrant running")
def test_chunk_strategies():
    store = HybridVectorStore("http://localhost:6333")
    service = EmbeddingService(store)
    doc = DocumentStructure(
        clauses=[
            Clause(id="1", text="All banks shall implement MFA.", section="4"),
            Clause(id="2", text="Banks must report fraud within 7 days.", section="4"),
        ]
    )
    service.ingest("reg-1", doc, "RBI Circular")
    results = store.dense_search("regulation_chunks", [0.0] * 768, limit=5)
    assert len(results) >= 2
