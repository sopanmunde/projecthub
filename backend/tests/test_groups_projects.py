"""Student group isolation, join, and project workflow tests (spec-aligned base)."""

from __future__ import annotations

from fastapi.testclient import TestClient

from tests.conftest import login_as


def test_student_can_join_group_and_is_isolated(client: TestClient) -> None:
    admin = login_as(client, "admin@projecthub.edu")
    departments = client.get("/api/v1/admin/departments", headers=admin).json()
    department_id = next(d["id"] for d in departments if d["code"] == "CSE")

    leader = client.post("/api/v1/auth/register", json={
        "email": "leader@projecthub.edu",
        "password": "StrongPassword123!",
        "full_name": "Arjun Mehta",
        "roll_number": "CSE-2026-086",
        "department_id": department_id,
    })
    assert leader.status_code == 201, leader.text
    leader_headers = {"Authorization": f"Bearer {leader.json()['access_token']}"}
    created = client.post("/api/v1/groups", headers=leader_headers, json={"name": "Isolation Test Group"})
    assert created.status_code == 201, created.text
    group_id = created.json()["id"]
    join_code = created.json()["join_code"]

    reg = client.post("/api/v1/auth/register", json={
        "email": "teammate@projecthub.edu",
        "password": "StrongPassword123!",
        "full_name": "Riya Kulkarni",
        "roll_number": "CSE-2026-088",
        "department_id": department_id,
    })
    assert reg.status_code == 201, reg.text
    student_headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}

    joined = client.post("/api/v1/groups/join", headers=student_headers, json={"join_code": join_code})
    assert joined.status_code == 200, joined.text
    assert joined.json()["id"] == group_id

    my_groups = client.get("/api/v1/groups", headers=student_headers).json()
    assert [g["id"] for g in my_groups] == [group_id]
    assert client.post("/api/v1/groups/join", headers=student_headers, json={"join_code": join_code}).status_code == 200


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


def test_project_lock_and_publish_lifecycle(client: TestClient) -> None:
    student = login_as(client, "student@projecthub.edu")
    faculty = login_as(client, "faculty@projecthub.edu")
    hod = login_as(client, "hod.cse@projecthub.edu")
    principal = login_as(client, "principal@projecthub.edu")
    coordinator = login_as(client, "coordinator.cse@projecthub.edu")

    groups = client.get("/api/v1/groups", headers=student).json()
    assert groups
    group_id = groups[0]["id"]

    created = client.post("/api/v1/projects", headers=student, json={
        "group_id": group_id,
        "title": "Distributed Campus Energy Optimizer",
        "abstract": "A federated telemetry platform that balances campus energy loads using predictive scheduling and edge inference.",
        "domain": "Sustainability",
    })
    assert created.status_code == 201, created.text
    project_id = created.json()["id"]

    assert client.post(f"/api/v1/projects/{project_id}/submit", headers=student).status_code == 200
    faculty_review = client.post(f"/api/v1/projects/{project_id}/review", headers=faculty, json={"status": "HOD_REVIEW", "review_notes": "Ready for HOD."})
    assert faculty_review.status_code == 200, faculty_review.text

    assert client.post(f"/api/v1/projects/{project_id}/lock", headers=hod).status_code == 409
    assert client.post(f"/api/v1/projects/{project_id}/lock", headers=coordinator).status_code == 403
    assert client.post(f"/api/v1/projects/{project_id}/lock", headers=principal).status_code == 403

    approved = client.post(f"/api/v1/projects/{project_id}/review", headers=hod, json={"status": "APPROVED", "review_notes": "Approved by HOD."})
    assert approved.status_code == 200, approved.text
    assert approved.json()["status"] == "APPROVED"

    locked = client.post(f"/api/v1/projects/{project_id}/lock", headers=hod)
    assert locked.status_code == 200, locked.text
    assert locked.json()["status"] == "LOCKED"
    assert client.post(f"/api/v1/projects/{project_id}/lock", headers=hod).status_code == 409

    assert client.post(f"/api/v1/projects/{project_id}/review", headers=hod, json={"status": "PUBLISHED"}).status_code == 400
    published = client.post(f"/api/v1/projects/{project_id}/review", headers=principal, json={"status": "PUBLISHED", "review_notes": "Published."})
    assert published.status_code == 200, published.text
    assert published.json()["status"] == "PUBLISHED"


def test_group_approve_and_duplicate_check(client: TestClient) -> None:
    admin = login_as(client, "admin@projecthub.edu")
    coordinator = login_as(client, "coordinator.cse@projecthub.edu")
    hod = login_as(client, "hod.cse@projecthub.edu")
    created = client.post("/api/v1/groups", headers=coordinator, json={"name": "Approval Test Group"})
    assert created.status_code == 201, created.text
    gid = created.json()["id"]

    assert client.post(f"/api/v1/groups/{gid}/approve", headers=admin).status_code == 403
    r = client.post(f"/api/v1/groups/{gid}/approve", headers=hod)
    assert r.status_code == 200, r.text
    assert r.json()["status"] == "APPROVED"
    assert client.post(f"/api/v1/groups/{gid}/approve", headers=hod).status_code == 409

    d = client.get("/api/v1/projects/duplicates?title=AI-Assisted", headers=admin)
    assert d.status_code == 200
