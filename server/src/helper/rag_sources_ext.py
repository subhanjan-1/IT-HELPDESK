import ast
import json

from langchain_core.messages import ToolMessage

from src.schemas.chat_schema import ChatSource


def extract_rag_sources(messages: list) -> list[ChatSource]:

    sources = []
    seen = set()

    for message in messages:

        if not isinstance(message, ToolMessage):
            continue

        if message.name != "search_knowledge_base":
            continue

        content = message.content

        if isinstance(content, str):
            try:
                content = json.loads(content)
            except json.JSONDecodeError:
                try:
                    content = ast.literal_eval(content)
                except (ValueError, SyntaxError):
                    continue

        if not isinstance(content, list):
            continue

        for item in content:

            if not isinstance(item, dict):
                continue

            filename = item.get("filename")

            if not filename:
                continue

            document_id = item.get("document_id")
            page = item.get("page")

            key = (document_id, filename, page)

            if key in seen:
                continue

            seen.add(key)

            sources.append(
                ChatSource(
                    document_id=document_id,
                    filename=filename,
                    page=page,
                )
            )

    return sources
