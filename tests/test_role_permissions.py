import asyncio

import pytest
from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool
from starlette.requests import Request

from database_models import Base, RolePermission
from routes.auth import RoleChecker


@pytest.fixture
def db():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    with Session(engine) as session:
        yield session
    Base.metadata.drop_all(engine)
    engine.dispose()


def permission_request(method: str) -> Request:
    return Request({
        "type": "http",
        "method": method,
        "scheme": "http",
        "path": "/protected",
        "raw_path": b"/protected",
        "query_string": b"",
        "headers": [],
        "server": ("testserver", 80),
        "client": ("testclient", 1234),
        "root_path": "",
    })


@pytest.mark.parametrize(
    ("method", "permission_field"),
    [
        ("GET", "can_view"),
        ("HEAD", "can_view"),
        ("POST", "can_create"),
        ("PUT", "can_edit"),
        ("PATCH", "can_edit"),
        ("DELETE", "can_delete"),
    ],
)
def test_role_checker_maps_methods_and_reads_live_permissions(db, method, permission_field):
    permission = RolePermission(
        role_name="cashier",
        module="sales",
        can_view=0,
        can_create=0,
        can_edit=0,
        can_delete=0,
    )
    setattr(permission, permission_field, 1)
    db.add(permission)
    db.commit()

    checker = RoleChecker(module="sales")
    request = permission_request(method)
    current_user = {"id": 1, "role": "cashier"}

    asyncio.run(checker(request, current_user, db))

    setattr(permission, permission_field, 0)
    db.commit()
    with pytest.raises(HTTPException) as exc_info:
        asyncio.run(checker(request, current_user, db))
    assert exc_info.value.status_code == 403


def test_role_name_does_not_grant_permissions_without_matrix_entry(db):
    with pytest.raises(HTTPException) as exc_info:
        asyncio.run(
            RoleChecker(module="sales")(
                permission_request("GET"),
                {"id": 1, "role": "admin"},
                db,
            )
        )

    assert exc_info.value.status_code == 403
