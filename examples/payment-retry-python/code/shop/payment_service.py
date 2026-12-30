from .order_db import OrderDb
from .payment_provider import PaymentProvider, ProviderTimeout
from .retry_queue import RetryJob, RetryQueue


class PaymentService:
    def __init__(self, orders: OrderDb, provider: PaymentProvider, queue: RetryQueue) -> None:
        self._orders = orders
        self._provider = provider
        self._queue = queue

    def pay(self, order_id: str, amount_cents: int) -> bool:
        """Used for the first attempt and for every retry. Returns False after a timeout."""
        # Stored before the charge, so that a retry after a crash uses the same key.
        key = self._orders.idempotency_key_for(order_id)
        try:
            self._provider.charge(amount_cents, key)
        except ProviderTimeout:
            self._queue.enqueue(RetryJob(order_id, amount_cents))
            return False
        self._orders.mark_paid(order_id)
        return True
