from src.config.rag_config import vector_store


def delete_document(document_id: int):

    # Find all chunks belonging to the document
    existing = vector_store.get(where={"document_id": str(document_id)})

    chunk_ids = existing["ids"]

    # Document not found in ChromaDB
    if not chunk_ids:
        return {
            "document_id": document_id,
            "chunks_deleted": 0,
            "message": "No indexed chunks found for this document",
        }

    # Delete all matching chunks
    vector_store.delete(ids=chunk_ids)

    return {
        "document_id": document_id,
        "chunks_deleted": len(chunk_ids),
        "message": "Document vectors deleted successfully",
    }
