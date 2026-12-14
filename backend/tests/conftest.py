"""
Pytest Fixtures for Nexora Backend Tests
"""
import pytest
from fastapi.testclient import TestClient
from app.main import app

@pytest.fixture
def client():
    return TestClient(app)
