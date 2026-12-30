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
_PHONE_NUMBER_PATTERN = re.compile(
    r"(?<!\w)(?:\+\d{1,3}[ .-]?)?(?:\(?\d{2,4}\)?[ .-]?)"
    r"\d{3,4}[ .-]?\d{3,4}(?!\w)"
)
_CONNECTION_STRING_PATTERN = re.compile(
    r"\b(?:postgres(?:ql)?|mysql|mariadb|mongodb(?:\+srv)?|redis|rediss|"
    r"amqp|amqps|sqlserver|mssql)://\S+|\bjdbc:[^\s]+",
    re.IGNORECASE,
)
_CREDENTIAL_PATTERN = re.compile(
    r"\b(?:api[\s_-]?key|access[\s_-]?token|refresh[\s_-]?token|"
    r"auth[\s_-]?token|client[\s_-]?secret|secret[\s_-]?key|"
    r"account[\s_-]?key|password|passwd)"
    r"\s*[:=]\s*[\"']?[^\s\"'`,;]{4,}",
    re.IGNORECASE,
)
_BEARER_TOKEN_PATTERN = re.compile(
    r"\bBearer\s+[A-Za-z0-9._~+/=-]{8,}",
    re.IGNORECASE,
)
_KNOWN_TOKEN_PATTERN = re.compile(
    r"\b(?:AKIA[0-9A-Z]{16}|gh[pousr]_[A-Za-z0-9]{20,}|"
    r"AIza[0-9A-Za-z_-]{30,}|sk-[A-Za-z0-9_-]{16,})\b"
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


def contains_sensitive_information(query: str) -> bool:
    """Detect likely phone numbers, connection strings, credentials, or tokens."""
    if not isinstance(query, str) or not query.strip():
        return False

    if (
        _CONNECTION_STRING_PATTERN.search(query)
        or _CREDENTIAL_PATTERN.search(query)
        or _BEARER_TOKEN_PATTERN.search(query)
        or _KNOWN_TOKEN_PATTERN.search(query)
    ):
        return True

    for match in _PHONE_NUMBER_PATTERN.finditer(query):
        digit_count = sum(character.isdigit() for character in match.group())
        if digit_count >= 9:
            return True

    return False
