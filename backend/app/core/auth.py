"""
Authentication Dependency & Supabase JWT Verification
"""
from typing import Optional, Dict, Any
import jwt
from fastapi import Depends, Header
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel
from app.config import settings
from app.core.exceptions import UnauthorizedException
from app.db.supabase_client import get_supabase_admin_client

security = HTTPBearer(auto_error=False)

class AuthenticatedUser(BaseModel):
    id: str
    email: str
    full_name: Optional[str] = None
    avatar_url: Optional[str] = None
    role: Optional[str] = "authenticated"

async def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security)
) -> AuthenticatedUser:
    """
    Validates the Bearer JWT token from Supabase Auth and returns the authenticated user object.
    Rejects missing, invalid, or expired tokens with HTTP 401.
    """
    if not credentials or not credentials.credentials:
        # Development fallback only if Supabase credentials are completely unconfigured
        if settings.ENVIRONMENT == "development" and not settings.SUPABASE_JWT_SECRET and not settings.SUPABASE_SERVICE_ROLE_KEY:
            return AuthenticatedUser(
                id="00000000-0000-0000-0000-000000000001",
                email="demo@nexora.ai",
                full_name="Nexora Explorer",
                role="authenticated"
            )
        raise UnauthorizedException("Missing or invalid Authorization header")

    token = credentials.credentials

    # 1. Primary: Validate token against Supabase Auth API using Admin Client if configured
    admin_client = get_supabase_admin_client()
    if admin_client:
        try:
            user_response = admin_client.auth.get_user(token)
            if user_response and user_response.user:
                sb_user = user_response.user
                user_meta = sb_user.user_metadata or {}
                return AuthenticatedUser(
                    id=sb_user.id,
                    email=sb_user.email or "",
                    full_name=user_meta.get("full_name") or user_meta.get("name") or (sb_user.email.split("@")[0] if sb_user.email else "User"),
                    avatar_url=user_meta.get("avatar_url"),
                    role=getattr(sb_user, "role", "authenticated") or "authenticated"
                )
        except Exception:
            # If Supabase API call fails, fall back to cryptographic JWT signature verification below
            pass

    # 2. Secondary: Cryptographic JWT verification using SUPABASE_JWT_SECRET
    if settings.SUPABASE_JWT_SECRET:
        try:
            payload: Dict[str, Any] = jwt.decode(
                token,
                settings.SUPABASE_JWT_SECRET,
                algorithms=["HS256"],
                audience="authenticated",
            )
            user_id = payload.get("sub")
            if not user_id:
                raise UnauthorizedException("Token payload missing subject identifier")

            email = payload.get("email", "")
            user_metadata = payload.get("user_metadata", {})

            return AuthenticatedUser(
                id=user_id,
                email=email,
                full_name=user_metadata.get("full_name") or user_metadata.get("name"),
                avatar_url=user_metadata.get("avatar_url"),
                role=payload.get("role", "authenticated")
            )
        except jwt.ExpiredSignatureError:
            raise UnauthorizedException("Token has expired. Please sign in again.")
        except jwt.PyJWTError as e:
            raise UnauthorizedException(f"Invalid authentication token: {str(e)}")

    # 3. Development unverified decode fallback if JWT secret is absent
    if settings.ENVIRONMENT == "development":
        try:
            unverified_payload = jwt.decode(token, options={"verify_signature": False})
            user_id = unverified_payload.get("sub")
            if user_id:
                email = unverified_payload.get("email", "")
                user_metadata = unverified_payload.get("user_metadata", {})
                return AuthenticatedUser(
                    id=user_id,
                    email=email,
                    full_name=user_metadata.get("full_name") or user_metadata.get("name") or "Dev User",
                    avatar_url=user_metadata.get("avatar_url"),
                    role=unverified_payload.get("role", "authenticated")
                )
        except Exception:
            pass

    raise UnauthorizedException("Invalid or unverified authentication token")
