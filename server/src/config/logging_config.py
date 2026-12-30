import logging
from logging.handlers import RotatingFileHandler
from pathlib import Path
 
LOG_DIR = Path(__file__).resolve().parents[2] / "logs"
LOG_FILE = LOG_DIR / "agent.log"
 
 
def setup_agent_logging():
    LOG_DIR.mkdir(parents=True, exist_ok=True)
 
    logger = logging.getLogger("resolveiq.agent")
    logger.setLevel(logging.INFO)
    logger.propagate = False
 
    if not logger.handlers:
        handler = RotatingFileHandler(
            LOG_FILE,
            maxBytes=5 * 1024 * 1024,
            backupCount=3,
            encoding="utf-8",
        )
 
        handler.setFormatter(
            logging.Formatter(
                "%(asctime)s | %(levelname)s | %(message)s"
            )
        )
 
        logger.addHandler(handler)
 
    return logger
 