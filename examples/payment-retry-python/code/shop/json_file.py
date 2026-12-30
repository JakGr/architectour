import json
from pathlib import Path
from typing import Any


class JsonFile:
    """A value stored in a JSON file, so that it survives a restart."""

    def __init__(self, path: Path, initial: Any) -> None:
        self._path = path
        self._initial = initial

    def read(self) -> Any:
        if not self._path.exists():
            return self._initial
        return json.loads(self._path.read_text(encoding="utf-8"))

    def write(self, value: Any) -> None:
        self._path.write_text(json.dumps(value, indent=2), encoding="utf-8")
