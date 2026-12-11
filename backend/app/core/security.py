import hashlib
import hmac
import os
from datetime import datetime, timedelta, timezone
from enum import Enum
from typing import Annotated

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel

from app.core.config import settings


class UserRole(str, Enum):
    CITIZEN = "citizen"
    VOLUNTEER = "volunteer"
    NGO_MANAGER = "ngo_manager"
    COORDINATOR = "coordinator"
    ADMIN = "admin"


ROLE_DEFINITIONS = [
    {
        "role": UserRole.CITIZEN,
        "label": "Citizen",
        "responsibilities": "Reports a need by app, SMS, or WhatsApp and tracks its status",
        "main_screens": ["Report form", "Status tracker"],
    },
    {
        "role": UserRole.VOLUNTEER,
        "label": "Volunteer",
        "responsibilities": "Receives tasks, navigates routes, confirms delivery",
        "main_screens": ["Task feed", "Route view", "Confirmation"],
    },
    {
        "role": UserRole.NGO_MANAGER,
        "label": "NGO / warehouse manager",
        "responsibilities": "Registers stock and vehicles, approves dispatches",
        "main_screens": ["Inventory", "Requests", "Dispatch queue"],
    },
    {
        "role": UserRole.COORDINATOR,
        "label": "Government coordinator",
        "responsibilities": "Monitors the whole operation, handles escalations and overrides",
        "main_screens": ["Command center", "Exception queue", "Reports"],
    },
    {
        "role": UserRole.ADMIN,
        "label": "Admin",
        "responsibilities": "Manages users, data sources, and configuration",
        "main_screens": ["Admin console"],
    },
]


class AuthenticatedUser(BaseModel):
    user_id: str
    email: str
    role: UserRole


_bearer_scheme = HTTPBearer(auto_error=False)


def hash_password(password: str) -> str:
    """Hash a password with PBKDF2-HMAC-SHA256 (310,000 iterations) and random 16-byte salt."""
    salt = os.urandom(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, 310_000)
    return f"pbkdf2_sha256${salt.hex()}${dk.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    """Verify a password against a stored PBKDF2-HMAC-SHA256 hash in constant time."""
    try:
        scheme, salt_hex, dk_hex = stored_hash.split("$", 2)
        if scheme != "pbkdf2_sha256":
            return False
        salt = bytes.fromhex(salt_hex)
        expected = bytes.fromhex(dk_hex)
        actual = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, 310_000)
        return hmac.compare_digest(actual, expected)
    except ValueError:
        return False


def create_access_token(user_id: str, email: str, role: UserRole) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": user_id,
        "email": email,
        "role": role.value,
        "iat": now,
        "exp": now + timedelta(minutes=settings.jwt_expire_minutes),
    }
    return jwt.encode(payload, settings.jwt_secret, algorithm=settings.jwt_algorithm)


def decode_access_token(token: str) -> AuthenticatedUser:
    try:
        payload = jwt.decode(
            token,
            settings.jwt_secret,
            algorithms=[settings.jwt_algorithm],
        )
        return AuthenticatedUser(
            user_id=str(payload["sub"]),
            email=str(payload["email"]),
            role=UserRole(payload["role"]),
        )
    except (jwt.PyJWTError, KeyError, ValueError) as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication token.",
        ) from exc


def get_current_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer_scheme)],
) -> AuthenticatedUser:
    """Require a valid JWT Bearer token."""
    if credentials is None or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication credentials required.",
        )
    return decode_access_token(credentials.credentials)


def get_optional_role(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer_scheme)],
) -> UserRole:
    """Resolve role from Bearer JWT if provided, otherwise default to public citizen intake."""
    if credentials is None or not credentials.credentials:
        return UserRole.CITIZEN
    return decode_access_token(credentials.credentials).role


def require_roles(*allowed: UserRole):
    """Dependency factory enforcing least-privilege JWT RBAC."""

    def _checker(user: Annotated[AuthenticatedUser, Depends(get_current_user)]) -> UserRole:
        if user.role not in allowed:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Role '{user.role.value}' is not permitted for this action.",
            )
        return user.role

    return _checker
