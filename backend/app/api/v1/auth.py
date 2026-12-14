"""
Authentication & Current User Profile Routes
"""
from fastapi import APIRouter, Depends
from app.core.auth import get_current_user, AuthenticatedUser
from app.models.common import ApiResponse

router = APIRouter(prefix="/auth", tags=["Authentication"])

@router.get("/me", response_model=ApiResponse[AuthenticatedUser])
async def get_my_profile(current_user: AuthenticatedUser = Depends(get_current_user)):
    return ApiResponse(data=current_user)
