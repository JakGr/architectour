"""Demo: the provider charges the customer, but its first answer gets lost.

Run it in the folder of pyproject.toml: python -m shop
"""

from pathlib import Path
from tempfile import TemporaryDirectory

from .checkout import Checkout
from .order_db import OrderDb
from .payment_provider import ProviderTimeout
from .payment_service import PaymentService
from .retry_queue import RetryQueue
from .retry_worker import RetryWorker


class DemoProvider:
    def __init__(self) -> None:
        self.charges: dict[str, int] = {}
        self._calls = 0

    def charge(self, amount_cents: int, idempotency_key: str) -> None:
        self.charges[idempotency_key] = amount_cents
        self._calls += 1
        if self._calls == 1:
            raise ProviderTimeout("No answer from the provider")


def main() -> None:
    with TemporaryDirectory() as folder:
        orders = OrderDb(Path(folder, "orders.json"))
        queue = RetryQueue(Path(folder, "queue.json"))
        provider = DemoProvider()
        payments = PaymentService(orders, provider, queue)

        print(Checkout(payments).place_order("order-1", 4999))
        RetryWorker(queue, payments).process_next()
        print(f"Order: {orders.status_of('order-1')}, charges: {len(provider.charges)}")


if __name__ == "__main__":
    main()
