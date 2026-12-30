from __future__ import annotations

from typing import TYPE_CHECKING

from .. import shapes
from ..shapes import Shape

if TYPE_CHECKING:
    from shop.orders import OrderService


def logged(action):
    return action


class PriceRule:
    # The names contain "ü" and "😀" so that columns are counted correctly.
    def apply(self, shape: Shape, service: OrderService) -> float:
        note = "ü😀"; service.reload(); return shapes.double(shape.area())
