from langchain_core.tools import tool

from src.rag.retrieval import search_documents


@tool("search_knowledge_base")
def search_knowledge_base(
    question: str,
    top_k: int = 5,
    title: str | None = None,
) -> list[dict]:
    """Search approved IT documents for information relevant to a question.

    Args:
        question: Search query describing the information needed.
        top_k: Number of document chunks to retrieve, between 1 and 20.
        title: Optional exact document filename to restrict the search.
               Use None to search all approved documents.
    """

    return search_documents(
        question=question,
        top_k=top_k,
        title=title,
    )
