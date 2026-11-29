from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
import logging

log = logging.getLogger("plantsense")


class AppError(Exception):
    def __init__(self, status: int, code: str, message: str, details=None):
        self.status, self.code, self.message, self.details = status, code, message, details


def err(status, code, message, details=None):
    return JSONResponse(status_code=status, content={"error": {"code": code, "message": message, "details": details}})


def install_handlers(app: FastAPI):
    @app.exception_handler(AppError)
    async def _app(_: Request, e: AppError):
        return err(e.status, e.code, e.message, e.details)

    @app.exception_handler(RequestValidationError)
    async def _val(request: Request, e: RequestValidationError):
        if request.url.path.endswith("/sensors/readings") and request.method == "POST":
            try:  # record rejected device readings as a HARDWARE alert (never breaks the 422 response)
                from app.services.alert_service import hardware_alert
                with request.app.state.session_factory() as db:
                    fields = sorted({".".join(str(p) for p in x["loc"] if p != "body") for x in e.errors()})
                    hardware_alert(db, "INVALID_READING", "A sensor reading was rejected as invalid: " + ", ".join(fields), "ESP32")
            except Exception:
                log.exception("Could not record invalid-reading alert")
        details = [{"field": ".".join(str(p) for p in x["loc"] if p != "body"), "message": x["msg"]} for x in e.errors()]
        return err(422, "VALIDATION_ERROR", "Input failed validation.", details)

    @app.exception_handler(Exception)
    async def _any(_: Request, e: Exception):
        log.exception("Unhandled error")
        return err(500, "INTERNAL_ERROR", "Something went wrong on the server.")
