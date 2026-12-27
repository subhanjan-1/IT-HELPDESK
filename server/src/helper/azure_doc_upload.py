from pathlib import Path
from uuid import uuid4

from azure.storage.blob import ContentSettings
from fastapi import UploadFile

from src.config.azure_blob_config import container_client


def upload_document(file: UploadFile) -> dict:
    """Upload an uploaded document to the configured Azure Blob container."""
    original_filename = Path(file.filename or "upload").name
    extension = Path(original_filename).suffix
    blob_name = f"{uuid4().hex}{extension}"
    content_type = file.content_type or "application/octet-stream"

    stream = file.file
    stream.seek(0, 2)
    size_bytes = stream.tell()
    stream.seek(0)

    blob_client = container_client.get_blob_client(blob_name)
    upload_result = blob_client.upload_blob(
        stream,
        overwrite=False,
        content_settings=ContentSettings(content_type=content_type),
    )

    return {
        "blob_name": blob_name,
        "original_filename": original_filename,
        "content_type": content_type,
        "size_bytes": size_bytes,
        "container_name": container_client.container_name,
        "hosted_url": blob_client.url,
        "etag": upload_result.get("etag"),
        "last_modified": upload_result.get("last_modified"),
    }


def delete_document(blob_name: str) -> dict:
    """Delete a document from the configured Azure Blob container by name."""
    blob_client = container_client.get_blob_client(blob_name)
    blob_client.delete_blob()

    return {
        "blob_name": blob_name,
        "deleted": True,
    }


def download_document(blob_name: str) -> dict:
    """Download a document by its Azure blob name and return its bytes and metadata."""
    blob_client = container_client.get_blob_client(blob_name)
    properties = blob_client.get_blob_properties()
    content = blob_client.download_blob().readall()

    return {
        "blob_name": blob_name,
        "content": content,
        "content_type": properties.content_settings.content_type
        or "application/octet-stream",
        "size_bytes": properties.size,
        "etag": properties.etag,
    }
