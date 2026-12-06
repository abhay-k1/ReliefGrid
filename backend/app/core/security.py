from enum import Enum
from typing import Annotated

from fastapi import Header, HTTPException, status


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


def get_current_role(
    x_role: Annotated[str | None, Header(alias="X-Role")] = None,
) -> UserRole:
    """Resolve caller role from X-Role header (placeholder for OAuth2/JWT in Module 3)."""
    if not x_role:
        return UserRole.CITIZEN
    try:
        return UserRole(x_role.strip().lower())
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Unknown role '{x_role}'. Valid roles: {[r.value for r in UserRole]}",
        ) from exc


def require_roles(*allowed: UserRole):
    """Dependency factory enforcing least-privilege access per Module 1 role boundaries."""

    def _checker(
        role: Annotated[UserRole, Header(alias="X-Role")] = UserRole.CITIZEN,
    ) -> UserRole:
        resolved = get_current_role(role.value if isinstance(role, UserRole) else str(role))
        if resolved not in allowed:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Role '{resolved.value}' is not permitted for this action.",
            )
        return resolved

    return _checker
