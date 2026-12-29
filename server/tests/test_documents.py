from datetime import datetime, timezone
from io import BytesIO
from types import SimpleNamespace
from unittest.mock import MagicMock

import pytest
from fastapi import HTTPException, UploadFile

from src.schemas.document_schema import DocumentUploadRequest


@pytest.fixture
def setup(monkeypatch):

    from src.routes import documents

    repo = MagicMock()
    db = MagicMock()

    admin = SimpleNamespace(
        id=1,
        username="admin",
        role="admin",
    )

    doc = SimpleNamespace(
        document_id=1,
        document_name="test.txt",
        document_description="Test document",
        document_blob_name="test.txt",
        document_hosted_url="https://example.com/test.txt",
        document_size=20,
        document_container_name="documents",
        document_status="Processing",
        uploaded_at=datetime.now(timezone.utc),
        uploader=admin,
    )

    monkeypatch.setattr(
        documents,
        "DocumentRepository",
        lambda db: repo,
    )

    monkeypatch.setattr(
        documents,
        "upload_to_azure",
        MagicMock(return_value={
            "blob_name": "test.txt",
            "hosted_url": "https://example.com/test.txt",
            "size_bytes": 20,
            "container_name": "documents",
        }),
    )

    monkeypatch.setattr(
        documents,
        "ingest_document",
        MagicMock(),
    )

    monkeypatch.setattr(
        documents,
        "delete_from_rag",
        MagicMock(),
    )

    monkeypatch.setattr(
        documents,
        "delete_from_azure",
        MagicMock(),
    )

    repo.get_by_name.return_value = None
    repo.create_document.return_value = doc
    repo.get_by_id.return_value = doc
    repo.get_all.return_value = [doc]

    def update_status(document, status):
        document.document_status = status

    repo.update_status.side_effect = update_status

    return documents, repo, db, admin, doc


def make_file(filename, content):

    return UploadFile(
        filename=filename,
        file=BytesIO(content),
    )


def make_request():

    return DocumentUploadRequest(
        document_description="Test document"
    )


# UPLOAD TESTS


def test_upload_success(setup):

    routes, repo, db, admin, doc = setup

    result = routes.upload_document(
        make_request(),
        make_file("test.txt", b"Test content"),
        admin,
        db,
    )

    assert result.success is True
    assert result.data.document_status == "Indexed"

    routes.upload_to_azure.assert_called_once()
    routes.ingest_document.assert_called_once()


@pytest.mark.parametrize(
    "filename,content,expected",
    [
        ("test.csv", b"data", 400),
        ("empty.txt", b"", 400),
        ("invalid.pdf", b"not pdf", 400),
        ("invalid.txt", bytes([255, 254]), 400),
    ],
)
def test_invalid_upload(setup, filename, content, expected):

    routes, repo, db, admin, doc = setup

    with pytest.raises(HTTPException) as error:

        routes.upload_document(
            make_request(),
            make_file(filename, content),
            admin,
            db,
        )

    assert error.value.status_code == expected
    repo.create_document.assert_not_called()


def test_duplicate_upload(setup):

    routes, repo, db, admin, doc = setup

    repo.get_by_name.return_value = doc

    with pytest.raises(HTTPException) as error:

        routes.upload_document(
            make_request(),
            make_file("test.txt", b"Test content"),
            admin,
            db,
        )

    assert error.value.status_code == 409


def test_ingestion_failure(setup):

    routes, repo, db, admin, doc = setup

    routes.ingest_document.side_effect = RuntimeError(
        "Ingestion failed"
    )

    with pytest.raises(HTTPException) as error:

        routes.upload_document(
            make_request(),
            make_file("test.txt", b"Test content"),
            admin,
            db,
        )

    assert error.value.status_code == 500

    db.rollback.assert_called_once()

    repo.update_status.assert_called_with(
        doc,
        "Failed",
    )


# GET TESTS


def test_get_documents(setup):

    routes, repo, db, admin, doc = setup

    all_documents = routes.list_documents(admin, db)

    single_document = routes.get_document(1, admin, db)

    assert len(all_documents.data) == 1
    assert single_document.data.document_id == 1


def test_get_missing_document(setup):

    routes, repo, db, admin, doc = setup

    repo.get_by_id.return_value = None

    with pytest.raises(HTTPException) as error:

        routes.get_document(999, admin, db)

    assert error.value.status_code == 404


# DELETE TESTS


def test_delete_success(setup):

    routes, repo, db, admin, doc = setup

    result = routes.remove_document(1, admin, db)

    assert result.success is True

    routes.delete_from_rag.assert_called_once_with(1)

    routes.delete_from_azure.assert_called_once_with(
        "test.txt"
    )

    repo.delete_document.assert_called_once_with(doc)


def test_delete_missing_document(setup):

    routes, repo, db, admin, doc = setup

    repo.get_by_id.return_value = None

    with pytest.raises(HTTPException) as error:

        routes.remove_document(999, admin, db)

    assert error.value.status_code == 404


def test_delete_failure(setup):

    routes, repo, db, admin, doc = setup

    routes.delete_from_rag.side_effect = RuntimeError(
        "Deletion failed"
    )

    with pytest.raises(HTTPException) as error:

        routes.remove_document(1, admin, db)

    assert error.value.status_code == 500

    db.rollback.assert_called_once()
    repo.delete_document.assert_not_called()