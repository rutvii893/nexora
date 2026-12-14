"""
Supabase File Storage Service
"""
import uuid
from typing import Optional, Tuple
from app.config import settings
from app.db.supabase_client import get_supabase_admin_client

class StorageService:
    @staticmethod
    def upload_file(
        workspace_id: str,
        file_name: str,
        file_bytes: bytes,
        content_type: str
    ) -> Tuple[str, Optional[str]]:
        """
        Uploads file to Supabase Storage bucket and returns (storage_path, public_url).
        """
        admin_client = get_supabase_admin_client()
        unique_id = str(uuid.uuid4())
        safe_name = file_name.replace(" ", "_").replace("/", "_")
        storage_path = f"{workspace_id}/{unique_id}_{safe_name}"

        if admin_client is None:
            # Fallback path in mock/dev mode
            return storage_path, None

        try:
            # Ensure bucket exists
            bucket_name = settings.SUPABASE_STORAGE_BUCKET
            admin_client.storage.from_(bucket_name).upload(
                path=storage_path,
                file=file_bytes,
                file_options={"content-type": content_type}
            )
            # Generate signed or public URL
            public_url_res = admin_client.storage.from_(bucket_name).get_public_url(storage_path)
            return storage_path, public_url_res
        except Exception as e:
            print(f"[-] Supabase Storage upload error: {e}")
            return storage_path, None

    @staticmethod
    def get_download_url(storage_path: str, expires_in: int = 3600) -> Optional[str]:
        admin_client = get_supabase_admin_client()
        if admin_client is None or not storage_path:
            return None
        try:
            res = admin_client.storage.from_(settings.SUPABASE_STORAGE_BUCKET).create_signed_url(
                path=storage_path,
                expires_in=expires_in
            )
            if isinstance(res, dict) and "signedURL" in res:
                return res["signedURL"]
            elif hasattr(res, "signed_url"):
                return res.signed_url
            return admin_client.storage.from_(settings.SUPABASE_STORAGE_BUCKET).get_public_url(storage_path)
        except Exception as e:
            print(f"[-] Supabase Storage create_signed_url error: {e}")
            return None

    @staticmethod
    def download_file_bytes(storage_path: str) -> Optional[bytes]:
        admin_client = get_supabase_admin_client()
        if admin_client is None or not storage_path:
            return None
        try:
            print(f"[NEXORA PROCESS] STORAGE DOWNLOAD START path='{storage_path}'", flush=True)
            res = admin_client.storage.from_(settings.SUPABASE_STORAGE_BUCKET).download(storage_path)
            print(f"[NEXORA PROCESS] STORAGE DOWNLOAD COMPLETE bytes={len(res)}", flush=True)
            return res
        except Exception as e:
            print(f"[NEXORA PROCESS ERROR] Supabase Storage download error for '{storage_path}': {e}", flush=True)
            return None

    @staticmethod
    def delete_file(storage_path: str) -> bool:
        admin_client = get_supabase_admin_client()
        if admin_client is None or not storage_path:
            return True
        try:
            admin_client.storage.from_(settings.SUPABASE_STORAGE_BUCKET).remove([storage_path])
            return True
        except Exception as e:
            print(f"[-] Supabase Storage delete error: {e}")
            return False
