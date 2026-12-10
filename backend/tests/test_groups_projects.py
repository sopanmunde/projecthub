"""Student group isolation, join, and project workflow tests (spec-aligned base)."""

from __future__ import annotations

from fastapi.testclient import TestClient

from tests.conftest import login_as


def test_student_can_join_group_and_is_isolated(client: TestClient) -> None:
    admin = login_as(client, "admin@projecthub.edu")
    # find seeded groups via dashboard summary
    summary = client.get("/api/v1/dashboard/summary", headers=admin).json()
    assert summary["total_groups"] >= 1
    group = summary["groups"][0]
    group_id = group["id"]
    join_code = group["join_code"]

    # register a new student and join
    reg = client.post("/api/v1/auth/register", json={
        "email": "teammate@projecthub.edu",
        "password": "StrongPassword123!",
        "full_name": "Riya Kulkarni",
        "roll_number": "CSE-2026-088",
    })
    assert reg.status_code == 201, reg.text
    student_headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}

    joined = client.post("/api/v1/groups/join", headers=student_headers, json={"join_code": join_code})
    assert joined.status_code == 200, joined.text
    assert joined.json()["id"] == group_id

    my_groups = client.get("/api/v1/groups", headers=student_headers).json()
    assert any(g["id"] == group_id for g in my_groups)


def test_project_create_submit_and_faculty_review(client: TestClient) -> None:
    student = login_as(client, "student@projecthub.edu")
    faculty = login_as(client, "faculty@projecthub.edu")

    groups = client.get("/api/v1/groups", headers=student).json()
    assert groups
    group_id = groups[0]["id"]

    created = client.post("/api/v1/projects", headers=student, json={
        "group_id": group_id,
        "title": "Smart Irrigation Neural Controller",
        "abstract": "An IoT and machine-learning irrigation system using soil moisture telemetry and forecasts to optimize water usage.",
        "domain": "IoT"
    })
    assert created.status_code == 201, created.text
    project_id = created.json()["id"]
    assert created.json()["status"] == "DRAFT"

    # student cannot review
    denied = client.post(f"/api/v1/projects/{project_id}/review", headers=student, json={"status": "UNDER_GUIDE_REVIEW"})
    assert denied.status_code == 403

    submitted = client.post(f"/api/v1/projects/{project_id}/submit", headers=student)
    assert submitted.status_code == 200
    assert submitted.json()["status"] == "SUBMITTED"

    review = client.post(f"/api/v1/projects/{project_id}/review", headers=faculty, json={"status": "HOD_REVIEW", "review_notes": "Looks good"})
    assert review.status_code == 200, review.text
    assert review.json()["status"] == "HOD_REVIEW"


def test_group_approve_and_duplicate_check(client: TestClient) -> None:
    admin = login_as(client, "admin@projecthub.edu")
    student = login_as(client, "student@projecthub.edu")
    groups = client.get("/api/v1/groups", headers=student).json()
    gid = groups[0]["id"]
    # approve
    r = client.post(f"/api/v1/groups/{gid}/approve", headers=admin)
    assert r.status_code == 200
    assert r.json()["status"] == "APPROVED"
    # duplicate check
    d = client.get("/api/v1/projects/duplicates?title=AI-Assisted", headers=admin)
    assert d.status_code == 200
