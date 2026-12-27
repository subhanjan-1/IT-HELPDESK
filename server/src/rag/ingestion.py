import uuid

import pymupdf

from langchain_core.documents import Document

from src.config.rag_config import text_splitter, vector_store


def ingest_document(document_id: int, filename: str, file_bytes: bytes):

    # Step 1: Extract text from PDF or TXT
    documents = []

    if filename.lower().endswith(".pdf"):

        with pymupdf.open(stream=file_bytes, filetype="pdf") as pdf:

            for page_number, page in enumerate(pdf):

                text = page.get_text()

                if text.strip():
                    documents.append(
                        Document(
                            page_content=text,
                            metadata={
                                "document_id": str(document_id),
                                "filename": filename,
                                "page": page_number + 1,
                            },
                        )
                    )

    elif filename.lower().endswith(".txt"):

        text = file_bytes.decode("utf-8-sig")

        if text.strip():
            documents.append(
                Document(
                    page_content=text,
                    metadata={
                        "document_id": str(document_id),
                        "filename": filename,
                        "page": 1,
                    },
                )
            )

    else:
        raise ValueError("Only PDF and TXT documents are supported")

    if not documents:
        raise ValueError("Document contains no readable text")

    # Step 2: Split documents into chunks
    chunks = text_splitter.split_documents(documents)

    # Step 3: Find previously indexed chunks
    existing = vector_store.get(where={"document_id": str(document_id)})

    old_chunk_ids = existing["ids"]

    # Step 4: Generate a new version ID
    version = uuid.uuid4().hex[:8]

    new_chunk_ids = []

    for index, chunk in enumerate(chunks):

        chunk.metadata["title"] = filename
        chunk.metadata["chunk_index"] = index
        chunk.metadata["version"] = version

        new_chunk_ids.append(f"{document_id}_{version}_{index}")

    # Step 5: Index new chunks first
    try:
        vector_store.add_documents(
            documents=chunks,
            ids=new_chunk_ids,
        )

    except Exception:

        # Remove partially inserted new chunks
        vector_store.delete(ids=new_chunk_ids)

        raise

    # Step 6: Remove previous version only after successful indexing
    if old_chunk_ids:
        vector_store.delete(ids=old_chunk_ids)

    return {
        "document_id": document_id,
        "filename": filename,
        "chunks_created": len(chunks),
        "message": "Document indexed successfully",
    }
