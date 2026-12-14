from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from app.core.security import (
    AuthenticatedUser,
    UserRole,
    create_access_token,
    get_current_user,
    hash_password,
    verify_password,
)
from app.core.store import UserRecord, store

router = APIRouter(prefix="/auth", tags=["0. Authentication"])


class RegisterRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=200)
    full_name: str = Field(..., min_length=2, max_length=200)
    password: str = Field(..., min_length=8, max_length=128)
    role: UserRole = UserRole.CITIZEN


class LoginRequest(BaseModel):
    email: str
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: UserRole
    email: str
    full_name: str = ""


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest) -> TokenResponse:
    email_norm = payload.email.strip().lower()
    if email_norm in store.users:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )
    # Public self-registration is restricted to citizen or volunteer; privileged roles require admin
    assigned_role = (
        payload.role
        if payload.role in (UserRole.CITIZEN, UserRole.VOLUNTEER)
        else UserRole.CITIZEN
    )
    user = UserRecord(
        email=email_norm,
        full_name=payload.full_name.strip(),
        role=assigned_role,
        password_hash=hash_password(payload.password),
    )
    store.users[email_norm] = user
    store.log_audit(
        actor_role=assigned_role.value,
        module="auth",
        action="user_registered",
        entity_type="user",
        entity_id=str(user.id),
        payload={"email": email_norm, "role": assigned_role.value},
    )
    token = create_access_token(str(user.id), user.email, user.role)
    return TokenResponse(
        access_token=token,
        role=user.role,
        email=user.email,
        full_name=user.full_name,
    )


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest) -> TokenResponse:
    email_norm = payload.email.strip().lower()
    user = store.users.get(email_norm)
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is suspended. Contact an administrator.",
        )
    token = create_access_token(str(user.id), user.email, user.role)
    store.log_audit(
        actor_role=user.role.value,
        module="auth",
        action="user_logged_in",
        entity_type="user",
        entity_id=str(user.id),
        payload={"email": email_norm},
    )
    return TokenResponse(
        access_token=token,
        role=user.role,
        email=user.email,
        full_name=user.full_name,
    )


@router.get("/me", response_model=AuthenticatedUser)
def me(user: Annotated[AuthenticatedUser, Depends(get_current_user)]) -> AuthenticatedUser:
    return user
