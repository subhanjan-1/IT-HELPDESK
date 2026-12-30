import logging
import time
from langchain_core.callbacks import BaseCallbackHandler

logger = logging.getLogger("resolveiq.agent")


class AgentCallback(BaseCallbackHandler):

    def __init__(self):
        super().__init__()
        self.llm_calls = 0
        self.tool_calls = 0
        self.start_time = None
        self.llm_start_times = {}
        self.tool_start_times = {}
        self.active_tools = {}

    def on_chain_start(self, serialized, inputs, **kwargs):
        parent_run_id = kwargs.get("parent_run_id")

        # Log only the main agent execution
        if parent_run_id is None:
            self.start_time = time.perf_counter()
            self.llm_calls = 0
            self.tool_calls = 0
            self.llm_start_times.clear()
            self.tool_start_times.clear()
            self.active_tools.clear()

            logger.info("=" * 60)
            logger.info("AI AGENT EXECUTION STARTED")
            logger.info("=" * 60)
            logger.info("Processing user request")

    def on_chat_model_start(self, serialized, messages, **kwargs):
        self.llm_calls += 1

        run_id = kwargs.get("run_id")

        self.llm_start_times[run_id] = time.perf_counter()

        logger.info(
            "[STEP %s] Gemini model invoked",
            self.llm_calls
        )

        logger.info(
            "Gemini is analyzing the conversation and deciding the next action"
        )

    def on_llm_end(self, response, **kwargs):
        run_id = kwargs.get("run_id")

        start = self.llm_start_times.pop(run_id, None)

        duration = (
            round(time.perf_counter() - start, 2)
            if start is not None
            else 0
        )

        logger.info(
            "Gemini response received | Duration: %.2fs",
            duration
        )

        # Extract token usage when available
        usage = {}

        if response.generations:
            generation = response.generations[0]

            if generation:
                message = generation[0].message

                usage = getattr(message, "usage_metadata", {}) or {}

        if usage:
            logger.info("Token usage: %s", usage)

    def on_tool_start(self, serialized, input_str, **kwargs):
        self.tool_calls += 1

        run_id = kwargs.get("run_id")
        tool_name = (serialized or {}).get("name", "unknown")

        self.tool_start_times[run_id] = time.perf_counter()
        self.active_tools[run_id] = tool_name

        logger.info("-" * 50)
        logger.info(
            "TOOL EXECUTION STARTED | Tool: %s",
            tool_name
        )

        if tool_name == "search_knowledge_base":
            logger.info(
                "Searching the knowledge base for relevant information"
            )

        elif tool_name == "create_ticket_tool":
            logger.info(
                "Creating a new IT support ticket"
            )

        else:
            logger.info(
                "Executing requested tool operation"
            )

    def on_tool_end(self, output, **kwargs):
        run_id = kwargs.get("run_id")

        start = self.tool_start_times.pop(run_id, None)
        tool_name = self.active_tools.pop(run_id, "unknown")

        duration = (
            round(time.perf_counter() - start, 2)
            if start is not None
            else 0
        )

        logger.info(
            "TOOL EXECUTION COMPLETED | Tool: %s | Duration: %.2fs",
            tool_name,
            duration
        )

        logger.info("-" * 50)

    def on_tool_error(self, error, **kwargs):
        run_id = kwargs.get("run_id")
        tool_name = self.active_tools.pop(run_id, "unknown")

        self.tool_start_times.pop(run_id, None)

        logger.error(
            "TOOL EXECUTION FAILED | Tool: %s | Error: %s",
            tool_name,
            type(error).__name__
        )

    def on_llm_error(self, error, **kwargs):
        run_id = kwargs.get("run_id")

        self.llm_start_times.pop(run_id, None)

        logger.error(
            "GEMINI EXECUTION FAILED | Error: %s",
            type(error).__name__
        )

    def on_chain_end(self, outputs, **kwargs):
        parent_run_id = kwargs.get("parent_run_id")

        # Log summary only when the main agent finishes
        if parent_run_id is None and self.start_time is not None:

            total_duration = round(
                time.perf_counter() - self.start_time,
                2
            )

            logger.info("=" * 60)
            logger.info("AI AGENT EXECUTION COMPLETED")
            logger.info("=" * 60)

            logger.info("Gemini calls       : %s", self.llm_calls)
            logger.info("Tool executions    : %s", self.tool_calls)
            logger.info("Total duration     : %.2fs", total_duration)

            logger.info("=" * 60)

            self.start_time = None

    def on_chain_error(self, error, **kwargs):
        if kwargs.get("parent_run_id") is None:
            logger.error(
                "AI AGENT EXECUTION FAILED | Error: %s",
                type(error).__name__
            )
            self.start_time = None