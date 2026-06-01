"""Standard wire types: CamelModel base + ApiResponse / PageResponse wrappers.

snake_case in Python, camelCase on the wire (matches the React frontend).
"""
from typing import Generic, Optional, TypeVar

from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel

T = TypeVar("T")


class CamelModel(BaseModel):
    model_config = ConfigDict(
        alias_generator=to_camel,
        populate_by_name=True,
        from_attributes=True,
    )


class ApiResponse(CamelModel, Generic[T]):
    success: bool = True
    message: str = "OK"
    data: Optional[T] = None

    @classmethod
    def ok(cls, data: T = None, message: str = "OK") -> "ApiResponse[T]":
        return cls(success=True, message=message, data=data)


class PageResponse(CamelModel, Generic[T]):
    items: list[T]
    page: int  # 1-based
    size: int
    total_elements: int
    total_pages: int
