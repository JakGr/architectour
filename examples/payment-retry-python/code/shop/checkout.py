from .payment_service import PaymentService


class Checkout:
    def __init__(self, payments: PaymentService) -> None:
        self._payments = payments

    def place_order(self, order_id: str, amount_cents: int) -> str:
        """Returns the message for the customer, without waiting for retries."""
        if self._payments.pay(order_id, amount_cents):
            return "Payment received."
        return "We are still processing your payment."
