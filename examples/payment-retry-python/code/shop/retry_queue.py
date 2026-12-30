from dataclasses import asdict, dataclass
from pathlib import Path

from .json_file import JsonFile


@dataclass
class RetryJob:
    order_id: str
    amount_cents: int


class RetryQueue:
    """First in, first out."""

    # Retries do not run inside the request: the customer does not have to wait,
    # and the stored jobs survive a restart.
    def __init__(self, path: Path) -> None:
        self._file = JsonFile(path, [])

    def enqueue(self, job: RetryJob) -> None:
        self._file.write([*self._file.read(), asdict(job)])

    def peek(self) -> RetryJob | None:
        """The oldest job. It stays in the queue until remove_oldest() is called."""
        jobs = self._file.read()
        return RetryJob(**jobs[0]) if jobs else None

    def remove_oldest(self) -> None:
        self._file.write(self._file.read()[1:])
