from .payment_service import PaymentService
from .retry_queue import RetryQueue


class RetryWorker:
    def __init__(self, queue: RetryQueue, payments: PaymentService) -> None:
        self._queue = queue
        self._payments = payments

    def process_next(self) -> bool:
        """Retries the oldest payment. Returns False if the queue is empty."""
        job = self._queue.peek()
        if job is None:
            return False
        self._payments.pay(job.order_id, job.amount_cents)
        # Removed last: a crash before this line repeats the job, and the key prevents a second charge.
        self._queue.remove_oldest()
        return True
