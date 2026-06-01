"""ApiResponse/PageResponse serialize camelCase on the wire while staying snake_case in Python."""
from app.schemas.common import ApiResponse, PageResponse


def test_api_response_ok():
    r = ApiResponse.ok({"x": 1})
    assert r.success is True
    assert r.message == "OK"
    assert r.data == {"x": 1}


def test_page_response_camelcase_alias():
    page = PageResponse(items=[1, 2], page=1, size=2, total_elements=5, total_pages=3)
    dumped = page.model_dump(by_alias=True)
    # snake_case fields become camelCase keys on the wire.
    assert dumped["totalElements"] == 5
    assert dumped["totalPages"] == 3
    # populate_by_name still accepts the python name on input.
    again = PageResponse(items=[], page=1, size=0, total_elements=0, total_pages=0)
    assert again.total_elements == 0
