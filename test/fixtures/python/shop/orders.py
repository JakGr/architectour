import shop.pricing.rules as rules
from shop import Box, describe
from shop.pricing.rules import PriceRule, logged


class OrderService:
    def __init__(self, rule: PriceRule, on_done) -> None:
        self.rule = rule
        self.on_done = on_done

    @logged
    async def load(self, size):
        box = Box(size)
        describe(box)
        self.rule.apply(box, self)
        box.label()
        self.on_done()
        size.unknown()
        return box

    async def reload(self) -> None:
        await self.load(2)

    @classmethod
    def create(cls) -> "OrderService":
        return cls(rules.PriceRule(), print)


try:
    import json
except ImportError:

    def fallback() -> None:
        OrderService.create()


if __name__ == "__main__":
    OrderService.create()
