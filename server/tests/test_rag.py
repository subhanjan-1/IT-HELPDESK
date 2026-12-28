import importlib
import sys

from types import ModuleType
from unittest.mock import MagicMock

import pytest
from langchain_core.documents import Document


@pytest.fixture
def rag_modules(monkeypatch):

    store = MagicMock()
    splitter = MagicMock()

    splitter.split_documents.side_effect = lambda docs: list(docs)

    config = ModuleType("src.config.rag_config")
    config.vector_store = store
    config.text_splitter = splitter

    monkeypatch.setitem(
        sys.modules,
        "src.config.rag_config",
        config,
    )

    modules = {}

    for name in ("ingestion", "retrieval", "deletion"):

        full_name = f"src.rag.{name}"

        monkeypatch.delitem(
            sys.modules,
            full_name,
            raising=False,
        )

        modules[name] = importlib.import_module(full_name)

    yield modules, store, splitter

    for name in ("ingestion", "retrieval", "deletion"):

        monkeypatch.delitem(
            sys.modules,
            f"src.rag.{name}",
            raising=False,
        )


# INGESTION TESTS


def test_ingest_txt_creates_chunks_with_metadata(rag_modules):

    modules, store, splitter = rag_modules

    store.get.return_value = {"ids": []}

    result = modules["ingestion"].ingest_document(
        12,
        "guide.txt",
        b"VPN troubleshooting",
    )

    assert result["document_id"] == 12
    assert result["chunks_created"] == 1

    docs = store.add_documents.call_args.kwargs["documents"]
    ids = store.add_documents.call_args.kwargs["ids"]

    assert docs[0].page_content == "VPN troubleshooting"
    assert docs[0].metadata["document_id"] == "12"
    assert docs[0].metadata["filename"] == "guide.txt"
    assert docs[0].metadata["page"] == 1
    assert docs[0].metadata["chunk_index"] == 0
    assert docs[0].metadata["version"]

    assert ids[0].startswith("12_")

    store.delete.assert_not_called()


def test_ingest_pdf_extracts_pages(rag_modules, monkeypatch):

    modules, store, splitter = rag_modules

    store.get.return_value = {"ids": []}

    page1 = MagicMock()
    page1.get_text.return_value = "First page"

    page2 = MagicMock()
    page2.get_text.return_value = "  "

    page3 = MagicMock()
    page3.get_text.return_value = "Third page"

    pdf = MagicMock()
    pdf.__enter__.return_value = [page1, page2, page3]

    mock_open = MagicMock(return_value=pdf)

    monkeypatch.setattr(
        modules["ingestion"].pymupdf,
        "open",
        mock_open,
    )

    result = modules["ingestion"].ingest_document(
        3,
        "manual.PDF",
        b"fake-pdf",
    )

    docs = splitter.split_documents.call_args.args[0]

    assert result["chunks_created"] == 2
    assert [d.metadata["page"] for d in docs] == [1, 3]

    mock_open.assert_called_once_with(
        stream=b"fake-pdf",
        filetype="pdf",
    )


@pytest.mark.parametrize(
    "filename,content,error",
    [
        ("data.csv", b"text", "Only PDF and TXT"),
        ("empty.txt", b"  ", "no readable text"),
    ],
)
def test_ingest_rejects_invalid_documents(
    rag_modules,
    filename,
    content,
    error,
):

    modules, store, _ = rag_modules

    with pytest.raises(ValueError, match=error):

        modules["ingestion"].ingest_document(
            1,
            filename,
            content,
        )

    store.add_documents.assert_not_called()


def test_reingest_removes_old_chunks_after_new_indexing(rag_modules):

    modules, store, _ = rag_modules

    store.get.return_value = {
        "ids": ["old-1", "old-2"]
    }

    modules["ingestion"].ingest_document(
        5,
        "file.txt",
        b"Updated content",
    )

    store.add_documents.assert_called_once()

    store.delete.assert_called_once_with(
        ids=["old-1", "old-2"]
    )


def test_ingest_failure_cleans_up_new_ids_and_keeps_old(rag_modules):

    modules, store, _ = rag_modules

    store.get.return_value = {
        "ids": ["old-1"]
    }

    store.add_documents.side_effect = RuntimeError(
        "index failed"
    )

    with pytest.raises(RuntimeError, match="index failed"):

        modules["ingestion"].ingest_document(
            5,
            "file.txt",
            b"Some content",
        )

    new_ids = store.add_documents.call_args.kwargs["ids"]

    store.delete.assert_called_once_with(
        ids=new_ids
    )

    assert "old-1" not in new_ids


# RETRIEVAL TESTS


@pytest.mark.parametrize(
    "question,top_k,error",
    [
        ("  ", 5, "Question cannot be empty"),
        ("VPN", 0, "top_k must be between"),
        ("VPN", 21, "top_k must be between"),
    ],
)
def test_search_rejects_invalid_inputs(
    rag_modules,
    question,
    top_k,
    error,
):

    modules, store, _ = rag_modules

    with pytest.raises(ValueError, match=error):

        modules["retrieval"].search_documents(
            question,
            top_k,
        )

    store.similarity_search_with_score.assert_not_called()


def test_search_empty_collection_returns_empty_list(rag_modules):

    modules, store, _ = rag_modules

    store._collection.count.return_value = 0

    result = modules["retrieval"].search_documents("VPN")

    assert result == []

    store.similarity_search_with_score.assert_not_called()


def test_search_formats_results(rag_modules):

    modules, store, _ = rag_modules

    store._collection.count.return_value = 2

    doc = Document(
        page_content="Restart VPN",
        metadata={
            "document_id": "7",
            "filename": "vpn.txt",
            "page": 1,
            "chunk_index": 0,
        },
    )

    store.similarity_search_with_score.return_value = [
        (doc, 0.25)
    ]

    result = modules["retrieval"].search_documents(
        "  VPN issue  ",
        top_k=3,
    )

    store.similarity_search_with_score.assert_called_once_with(
        query="VPN issue",
        k=3,
    )

    assert result == [
        {
            "content": "Restart VPN",
            "document_id": "7",
            "filename": "vpn.txt",
            "page": 1,
            "chunk_index": 0,
            "distance": 0.25,
        }
    ]


# DELETION TESTS


def test_delete_document_removes_matching_chunks(rag_modules):

    modules, store, _ = rag_modules

    store.get.return_value = {
        "ids": ["chunk-1", "chunk-2"]
    }

    result = modules["deletion"].delete_document(9)

    store.get.assert_called_once_with(
        where={"document_id": "9"}
    )

    store.delete.assert_called_once_with(
        ids=["chunk-1", "chunk-2"]
    )

    assert result["chunks_deleted"] == 2


def test_delete_missing_document_is_safe(rag_modules):

    modules, store, _ = rag_modules

    store.get.return_value = {
        "ids": []
    }

    result = modules["deletion"].delete_document(999)

    assert result["chunks_deleted"] == 0

    store.delete.assert_not_called()