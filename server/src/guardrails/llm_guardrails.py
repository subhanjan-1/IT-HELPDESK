import re


MAX_QUERY_WORDS = 500

_CODE_FENCE_PATTERN = re.compile(r"```|~~~")
_CODE_LINE_PATTERNS = (
    re.compile(r"^\s*(?:async\s+def|def|class)\s+\w+\b"),
    re.compile(r"^\s*(?:import\s+[\w.]+|from\s+[\w.]+\s+import\s+)"),
    re.compile(r"^\s*(?:const|let|var)\s+\w+\s*="),
    re.compile(r"^\s*(?:if|for|while|try|except|catch|return)\b.*[:{;]"),
    re.compile(r"^\s*(?:print|console\.log|System\.out\.println)\s*\(.*\)\s*;?\s*$"),
    re.compile(r"^\s*[\w.$]+\s*=\s*.+;\s*$"),
    re.compile(r"^\s*<[/!?]?[A-Za-z][^>]*>\s*$"),
)
_SINGLE_LINE_CODE_PATTERN = re.compile(
    r"^\s*(?:"
    r"(?:print|console\.log|System\.out\.println)\s*\(.*\)\s*;?"
    r"|(?:const|let|var)\s+\w+\s*=.+"
    r"|[A-Za-z_$][\w$]*\s*=\s*[^=].*"
    r"|(?:if|for|while)\s+(?:True|False|[\w.]+\s+in\s+[\w.]+|"
    r"[\w.]+(?:\s*(?:==|!=|<=|>=|<|>)\s*[\w.'\"]+)?)\s*[:{].*"
    r")\s*$"
)


def is_query_valid(query: str) -> bool:
    """Return whether a chat query is nonempty and within the word limit."""
    if not isinstance(query, str) or not query.strip():
        return False

    return len(query.split()) <= MAX_QUERY_WORDS


def contains_source_code(query: str) -> bool:
    """Detect obvious pasted source code without calling an LLM."""
    if not isinstance(query, str) or not query.strip():
        return False

    if _CODE_FENCE_PATTERN.search(query):
        return True

    code_like_lines = [
        line
        for line in query.splitlines()
        if any(pattern.search(line) for pattern in _CODE_LINE_PATTERNS)
    ]

    return len(code_like_lines) >= 2 or bool(
        _SINGLE_LINE_CODE_PATTERN.fullmatch(query.strip())
    )
