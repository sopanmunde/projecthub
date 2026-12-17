"""Tests for authentication, pending approvals, privilege escalation prevention, and RBAC."""

from __future__ import annotations

from fastapi.testclient import TestClient

from tests.conftest import login_as


def test_student_open_registration_creates_active_student(client: TestClient) -> None:
    response = client.post(
        "/api/v1/auth/register",
        json={
            "email": "new.student@prakalp.edu",
            "password": "StrongPassword123!",
            "full_name": "Meera Nair",
            "roll_number": "CSE-2026-099",
            "phone": "+919876543210",
        },
    )
    assert response.status_code == 201, response.text
    body = response.json()
    assert body["user"]["primary_role"] == "STUDENT"
    assert body["user"]["status"] == "ACTIVE"
    assert body["access_token"]


def test_public_departments_and_registration_with_department(client: TestClient) -> None:
    departments_resp = client.get("/api/v1/auth/departments")
    assert departments_resp.status_code == 200
    departments = departments_resp.json()
    cse = next(dept for dept in departments if dept["code"] == "CSE")

    response = client.post(
        "/api/v1/auth/register",
        json={
            "email": "dept.student@prakalp.edu",
            "password": "StrongPassword123!",
            "full_name": "Dept Student",
            "roll_number": "CSE-2026-100",
            "department_id": cse["id"],
        },
    )
    assert response.status_code == 201, response.text
    assert response.json()["user"]["department_id"] == cse["id"]


def test_public_request_access_blocks_admin_and_marks_faculty_pending(client: TestClient) -> None:
    blocked_admin = client.post(
        "/api/v1/auth/request-access",
        json={
            "email": "attacker@prakalp.edu",
            "password": "StrongPassword123!",
            "full_name": "Not Admin",
            "requested_role": "ADMIN",
        },
    )
    assert blocked_admin.status_code in (403, 422)

    pending_resp = client.post(
        "/api/v1/auth/request-access",
        json={
            "email": "applicant.mentor@prakalp.edu",
            "password": "StrongPassword123!",
            "full_name": "Dr. Kavita Rao",
            "requested_role": "FACULTY",
        },
    )
    assert pending_resp.status_code == 201
    user_id = pending_resp.json()["id"]
    assert pending_resp.json()["status"] == "PENDING"

    denied_login = client.post(
        "/api/v1/auth/login",
        json={"email": "applicant.mentor@prakalp.edu", "password": "StrongPassword123!"},
    )
    assert denied_login.status_code == 403

    admin_headers = login_as(client, "admin@prakalp.edu")
    approve = client.patch(
        f"/api/v1/admin/users/{user_id}",
        headers=admin_headers,
        json={"status": "ACTIVE"},
    )
    assert approve.status_code == 200
    assert approve.json()["status"] == "ACTIVE"

    allowed_login = client.post(
        "/api/v1/auth/login",
        json={"email": "applicant.mentor@prakalp.edu", "password": "StrongPassword123!"},
    )
    assert allowed_login.status_code == 200
    assert "FACULTY" in allowed_login.json()["user"]["roles"]


def test_rbac_role_matrix_on_admin_endpoints(client: TestClient) -> None:
    student_headers = login_as(client, "student@prakalp.edu")
    faculty_headers = login_as(client, "faculty@prakalp.edu")
    principal_headers = login_as(client, "principal@prakalp.edu")
    admin_headers = login_as(client, "admin@prakalp.edu")

    assert client.get("/api/v1/admin/users").status_code == 401
    assert client.get("/api/v1/admin/users", headers=student_headers).status_code == 403
    assert client.get("/api/v1/admin/users", headers=faculty_headers).status_code == 403
    assert client.get("/api/v1/admin/users", headers=principal_headers).status_code == 200
    assert client.get("/api/v1/admin/users", headers=admin_headers).status_code == 200

    payload = {
        "email": "new.principal@prakalp.edu",
        "password": "StrongPassword123!",
        "full_name": "Dr. Suresh Verma",
        "role": "PRINCIPAL",
    }
    assert client.post("/api/v1/admin/users", headers=principal_headers, json=payload).status_code == 403
    created = client.post("/api/v1/admin/users", headers=admin_headers, json=payload)
    assert created.status_code == 201
    assert "PRINCIPAL" in created.json()["roles"]


def test_tampered_jwt_is_rejected(client: TestClient) -> None:
    response = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": "Bearer invalid.jwt.token"},
    )
    assert response.status_code == 401


def test_settings_public_returns_only_four_fields_for_student(client: TestClient) -> None:
    student_headers = login_as(client, "student@prakalp.edu")

    response = client.get("/api/v1/admin/settings/public", headers=student_headers)
    assert response.status_code == 200, response.text
    body = response.json()
    assert set(body.keys()) == {"min_proposals", "max_proposals", "max_pdf_size_kb", "edit_window_hours"}
    assert body["min_proposals"] == 3
    assert body["max_proposals"] == 3
    assert body["max_pdf_size_kb"] == 200
    assert body["edit_window_hours"] == 48


def test_settings_public_anonymous_gets_401(client: TestClient) -> None:
    assert client.get("/api/v1/admin/settings/public").status_code == 401


def test_student_cannot_read_admin_settings(client: TestClient) -> None:
    student_headers = login_as(client, "student@prakalp.edu")
    assert client.get("/api/v1/admin/settings", headers=student_headers).status_code == 403


def test_hod_cannot_read_admin_settings(client: TestClient) -> None:
    hod_headers = login_as(client, "hod.cse@prakalp.edu")
    assert client.get("/api/v1/admin/settings", headers=hod_headers).status_code == 403
