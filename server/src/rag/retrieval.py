from src.config.rag_config import vector_store


def search_documents(
    question: str,
    top_k: int = 5,
    title: str | None = None,
):

    # Validate question
    question = question.strip()

    if not question:
        raise ValueError("Question cannot be empty")

    if not 1 <= top_k <= 20:
        raise ValueError("top_k must be between 1 and 20")

    # Return empty results if knowledge base is empty
    if vector_store._collection.count() == 0:
        return []

    # Search similar document chunks
    search_options = {"query": question, "k": top_k}

    if title is not None:
        if not title.strip():
            raise ValueError("title cannot be empty")
        search_options["filter"] = {"title": title.strip()}

    results = vector_store.similarity_search_with_score(
        **search_options,
    )

    # Format retrieved documents
    documents = []

    for document, score in results:

        documents.append(
            {
                "content": document.page_content,
                "document_id": document.metadata.get("document_id"),
                "filename": document.metadata.get("filename"),
                "title": document.metadata.get("title"),
                "page": document.metadata.get("page"),
                "chunk_index": document.metadata.get("chunk_index"),
                "distance": float(score),
            }
        )

    return documents
