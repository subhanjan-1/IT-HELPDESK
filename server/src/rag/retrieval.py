from src.config.rag_config import vector_store


def search_documents(question: str, top_k: int = 5):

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
    results = vector_store.similarity_search_with_score(
        query=question,
        k=top_k,
    )

    # Format retrieved documents
    documents = []

    for document, score in results:

        documents.append(
            {
                "content": document.page_content,
                "document_id": document.metadata.get("document_id"),
                "filename": document.metadata.get("filename"),
                "page": document.metadata.get("page"),
                "chunk_index": document.metadata.get("chunk_index"),
                "distance": float(score),
            }
        )

    return documents
