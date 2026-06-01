"""Domain exception + global handlers producing the project's error envelope.

Error shape mirrors ApiResponse: {success:false, message, errorCode}.
Authn failures raise ApiException(401, ...); authz failures raise ApiException(403, ...).
"""
import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

logger = logging.getLogger("app")


class ApiException(Exception):
    def __init__(self, status_code: int, message: str, error_code: str = "ERROR"):
        self.status_code = status_code
        self.message = message
        self.error_code = error_code
        super().__init__(message)


def register_exception_handlers(app: FastAPI) -> None:
    @app.exception_handler(ApiException)
    async def handle_api(request: Request, exc: ApiException):
        return JSONResponse(
            status_code=exc.status_code,
            content={"success": False, "message": exc.message, "errorCode": exc.error_code},
        )

    @app.exception_handler(RequestValidationError)
    async def handle_validation(request: Request, exc: RequestValidationError):
        msg = ", ".join(f"{e['loc'][-1]}: {e['msg']}" for e in exc.errors())
        return JSONResponse(
            status_code=422,
            content={"success": False, "message": msg, "errorCode": "VALIDATION_ERROR"},
        )

    @app.exception_handler(Exception)
    async def handle_generic(request: Request, exc: Exception):
        logger.exception("Unhandled error on %s %s", request.method, request.url.path)
        return JSONResponse(
            status_code=500,
            content={
                "success": False,
                "message": "Internal server error",
                "errorCode": "INTERNAL_ERROR",
            },
        )
