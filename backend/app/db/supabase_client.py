"""
Supabase Client Singleton & Factory
"""
from typing import Optional
from supabase import create_client, Client
from app.config import settings

_supabase_admin_client: Optional[Client] = None

def get_supabase_admin_client() -> Client:
    """
    Returns Supabase Admin Client using SERVICE_ROLE_KEY.
    Used for backend internal operations (e.g. vector search, ingestion, auth validation).
    """
    global _supabase_admin_client
    if _supabase_admin_client is None:
        if not settings.SUPABASE_URL or not settings.SUPABASE_SERVICE_ROLE_KEY:
            # Fallback for dev / dry-run before credentials are populated
            return None
        _supabase_admin_client = create_client(
            settings.SUPABASE_URL,
            settings.SUPABASE_SERVICE_ROLE_KEY
        )
    return _supabase_admin_client

def get_supabase_user_client(access_token: str) -> Optional[Client]:
    """
    Returns a user-scoped Supabase client that respects RLS.
    """
    if not settings.SUPABASE_URL or not settings.SUPABASE_ANON_KEY:
        return None
    client = create_client(
        settings.SUPABASE_URL,
        settings.SUPABASE_ANON_KEY
    )
    client.postgrest.auth(access_token)
    return client
