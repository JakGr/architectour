from abc import abstractmethod
from typing import Protocol, overload


class Shape(Protocol):
    @abstractmethod
    def area(self) -> float: ...


class Base:
    def __init__(self, name: str) -> None:
        self.name = name

    def area(self) -> float:
        return 0

    def label(self) -> str:
        return describe(self)

    @property
    def title(self) -> str:
        return self.name

    @title.setter
    def title(self, value: str) -> None:
        self.name = value


class Square(Base):
    class Options:
        def scale(self) -> int:
            return 1

    def __init__(self, side: float) -> None:
        super().__init__("square")
        self.side = side

    def area(self) -> float:
        return square(self.side)


@overload
def describe(shape: Shape) -> str: ...
@overload
def describe(shape: None) -> None: ...
def describe(shape):
    if shape is None:
        return None
    return str(shape.area())


def square(value: float) -> float:
    def local(x: float) -> float:
        return x * x

    return local(value)


double = lambda x: x * 2
