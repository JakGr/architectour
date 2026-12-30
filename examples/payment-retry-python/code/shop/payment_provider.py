from typing import Protocol


class ProviderTimeout(Exception):
    """There was no answer. The customer may have been charged anyway."""


class PaymentProvider(Protocol):
    """The external payment provider."""

    def charge(self, amount_cents: int, idempotency_key: str) -> None:
        """Charges at most once per key. Raises ProviderTimeout if there is no answer."""
        ...
