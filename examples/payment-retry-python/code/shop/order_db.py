from pathlib import Path
from uuid import uuid4

from .json_file import JsonFile


class OrderDb:
    def __init__(self, path: Path) -> None:
        self._file = JsonFile(path, {})

    def idempotency_key_for(self, order_id: str) -> str:
        """Returns the key of the order. The first call creates and stores it.

        We do not ask the provider for an existing charge instead: after a timeout,
        the check can miss a charge that is still in progress.
        """
        orders = self._file.read()
        if order_id in orders:
            return orders[order_id]["key"]
        key = str(uuid4())
        self._file.write({**orders, order_id: {"key": key, "status": "pending"}})
        return key

    def mark_paid(self, order_id: str) -> None:
        orders = self._file.read()
        self._file.write({**orders, order_id: {**orders[order_id], "status": "paid"}})

    def status_of(self, order_id: str) -> str:
        return self._file.read()[order_id]["status"]
