import logging
from rest_framework.views import exception_handler
from rest_framework.response import Response
from rest_framework import status

logger = logging.getLogger("django.request")

def custom_exception_handler(exc, context):
    """
    Custom exception handler for Django REST Framework.
    Logs comprehensive details for 4xx and 5xx errors to log files and console.
    """
    response = exception_handler(exc, context)

    request = context.get("request")
    view = context.get("view")
    view_name = view.__class__.__name__ if view else "UnknownView"
    path = request.path if request else "UnknownPath"
    method = request.method if request else "UnknownMethod"
    user = getattr(request, "user", None)
    user_str = f"{user.email} (id={user.id})" if (user and user.is_authenticated) else "Anonymous"

    if response is not None:
        # Standard DRF exception (e.g. ValidationError 400, PermissionDenied 403, NotFound 404)
        if response.status_code >= 500:
            logger.error(
                "SERVER ERROR [%s %s] View: %s | User: %s | Status: %s | Data: %s",
                method,
                path,
                view_name,
                user_str,
                response.status_code,
                response.data,
                exc_info=True,
            )
        elif response.status_code == 400:
            logger.warning(
                "BAD REQUEST [%s %s] View: %s | User: %s | Validation Errors: %s",
                method,
                path,
                view_name,
                user_str,
                response.data,
            )
        else:
            logger.warning(
                "CLIENT ERROR [%s %s] View: %s | User: %s | Status: %s | Detail: %s",
                method,
                path,
                view_name,
                user_str,
                response.status_code,
                response.data,
            )
    else:
        # Unhandled exception (500 Internal Server Error)
        logger.exception(
            "UNHANDLED EXCEPTION [%s %s] View: %s | User: %s | Exception: %s",
            method,
            path,
            view_name,
            user_str,
            exc,
        )

    return response
