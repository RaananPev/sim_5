import os
import sys
import tempfile
from pathlib import Path

SERVER_DIR = Path(__file__).parent.parent

# Must be set before main is imported, so tests never touch the real database.
os.environ["AREAS_DB"] = str(Path(tempfile.mkdtemp()) / "test.db")
sys.path.insert(0, str(SERVER_DIR))
