"""Tests for College Project System workspace services and role pipelines."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient

from tests.conftest import login_as


def test_workspace_overview_all_six_roles(client: TestClient) -> None:
    role_accounts = [
        ("admin@projecthub.edu", "ADMIN"),
        ("principal@projecthub.edu", "PRINCIPAL"),
        ("hod.cse@projecthub.edu", "HOD"),
        ("coordinator.cse@projecthub.edu", "COORDINATOR"),
        ("faculty@projecthub.edu", "FACULTY"),
        ("student@projecthub.edu", "STUDENT"),
    ]
    for email, expected_role in role_accounts:
        headers = login_as(client, email)
        resp = client.get("/api/v1/workspace/overview", headers=headers)
        assert resp.status_code == 200, f"{email}: {resp.text}"
        data = resp.json()
        assert data["primary_role"] == expected_role
        assert expected_role in data["roles"]

    # Principal sees departments comparison & locked results awaiting publication
    principal = login_as(client, "principal@projecthub.edu")
    p_overview = client.get("/api/v1/workspace/overview", headers=principal).json()
    assert p_overview["total_departments"] >= 2
    assert p_overview["results_awaiting_publish"] >= 1


def test_leader_only_submission_and_versioning(client: TestClient) -> None:
    leader = login_as(client, "student@projecthub.edu")
    member = login_as(client, "student2@projecthub.edu")
    faculty = login_as(client, "faculty@projecthub.edu")

    milestones = client.get("/api/v1/workspace/milestones", headers=leader)
    assert milestones.status_code == 200, milestones.text
    ms_list = milestones.json()
    assert len(ms_list) >= 1
    target_ms = ms_list[0]

    # Non-leader cannot submit
    denied = client.post(
        "/api/v1/workspace/submissions",
        headers=member,
        json={
            "project_id": target_ms["project_id"],
            "milestone_id": target_ms["id"],
            "file_name": "unauthorized_v2.pdf",
        },
    )
    assert denied.status_code == 403

    # Leader submits version 2
    created = client.post(
        "/api/v1/workspace/submissions",
        headers=leader,
        json={
            "project_id": target_ms["project_id"],
            "milestone_id": target_ms["id"],
            "file_name": "final_design_v2.pdf",
            "notes": "Updated with sequence diagrams",
        },
    )
    assert created.status_code == 201, created.text
    sub = created.json()
    assert sub["version"] >= 1

    # Faculty approves submission
    reviewed = client.patch(
        f"/api/v1/workspace/submissions/{sub['id']}",
        headers=faculty,
        json={"status": "APPROVED", "notes": "Accepted for mid-term review"},
    )
    assert reviewed.status_code == 200, reviewed.text
    assert reviewed.json()["status"] == "APPROVED"


def test_marks_pipeline_hides_from_student_until_principal_publishes(client: TestClient) -> None:
    faculty = login_as(client, "faculty@projecthub.edu")
    coordinator = login_as(client, "coordinator.cse@projecthub.edu")
    hod = login_as(client, "hod.cse@projecthub.edu")
    principal = login_as(client, "principal@projecthub.edu")
    student = login_as(client, "student@projecthub.edu")

    # Find Alpha Neural Builders project
    stu_marks_before = client.get("/api/v1/workspace/marks", headers=student).json()
    assert len(stu_marks_before) >= 1
    alpha_entry = next(m for m in stu_marks_before if m["project_title"] == "AI-Assisted Academic Project Management")
    project_id = alpha_entry["project_id"]
    rubric_id = alpha_entry["rubric"]["id"] if alpha_entry["rubric"] else None

    # Faculty enters rubric scores
    scored = client.post(
        "/api/v1/workspace/evaluations",
        headers=faculty,
        json={
            "project_id": project_id,
            "rubric_id": rubric_id,
            "marks": {"Innovation": 22, "Architecture": 23, "Implementation": 26, "Documentation": 18},
            "remarks": "Strong implementation",
        },
    )
    assert scored.status_code == 200, scored.text
    assert scored.json()["total_marks"] == 89

    # Still hidden for student before publishing
    hidden_check = next(
        m
        for m in client.get("/api/v1/workspace/marks", headers=student).json()
        if m["project_id"] == project_id
    )
    assert hidden_check["marks_visible"] is False
    assert hidden_check["total_marks"] is None

    # Coordinator compiles & sends to HOD
    compiled = client.post(f"/api/v1/workspace/marks/{project_id}/compile", headers=coordinator, json={})
    assert compiled.status_code == 200, compiled.text
    assert compiled.json()["submitted_to_hod"] is True

    # HOD cannot publish directly; HOD locks
    assert client.post(f"/api/v1/workspace/marks/{project_id}/publish", headers=hod, json={}).status_code == 403
    locked = client.post(f"/api/v1/workspace/marks/{project_id}/lock", headers=hod, json={})
    assert locked.status_code == 200, locked.text
    assert locked.json()["locked_by_hod"] is True

    # Principal publishes -> students notified and marks become visible
    published = client.post(f"/api/v1/workspace/marks/{project_id}/publish", headers=principal, json={})
    assert published.status_code == 200, published.text
    assert published.json()["published_at"] is not None

    visible_check = next(
        m
        for m in client.get("/api/v1/workspace/marks", headers=student).json()
        if m["project_id"] == project_id
    )
    assert visible_check["marks_visible"] is True
    assert visible_check["total_marks"] == 89
    assert visible_check["grade"] == "A"

    notifs = client.get("/api/v1/workspace/notifications", headers=student).json()
    assert any("Final Result Published" in n["title"] for n in notifs)


def test_coordinator_appointment_reviews_rubrics_and_announcements(client: TestClient) -> None:
    admin = login_as(client, "admin@projecthub.edu")
    hod = login_as(client, "hod.cse@projecthub.edu")
    coordinator = login_as(client, "coordinator.cse@projecthub.edu")
    principal = login_as(client, "principal@projecthub.edu")
    faculty = login_as(client, "faculty@projecthub.edu")

    # HOD sees batch & appoints coordinator
    batches = client.get("/api/v1/workspace/coordinators", headers=hod).json()
    assert len(batches) >= 1
    batch = batches[0]
    faculty_opt = next(f for f in batch["eligible_faculty"] if "faculty@" in f["email"])
    assigned = client.post(
        "/api/v1/workspace/coordinators/assign",
        headers=hod,
        json={"batch_id": batch["batch_id"], "coordinator_id": faculty_opt["id"]},
    )
    assert assigned.status_code == 200, assigned.text
    assert assigned.json()["coordinator_id"] == faculty_opt["id"]

    # Coordinator creates review & HOD approves
    proj_id = client.get("/api/v1/projects", headers=coordinator).json()[0]["id"]
    rev = client.post(
        "/api/v1/workspace/reviews",
        headers=coordinator,
        json={
            "project_id": proj_id,
            "title": "Pre-Final Jury",
            "scheduled_at": (datetime.now(timezone.utc) + timedelta(days=7)).isoformat(),
            "panel": "CSE Faculty Panel",
            "room": "CSE-401",
        },
    )
    assert rev.status_code == 201, rev.text
    rev_id = rev.json()["id"]
    assert rev.json()["approved_by_hod"] is False

    approved_rev = client.post(f"/api/v1/workspace/reviews/{rev_id}/approve", headers=hod)
    assert approved_rev.status_code == 200, approved_rev.text
    assert approved_rev.json()["approved_by_hod"] is True

    # Admin manages rubrics & Principal posts announcement + views analytics
    rubric = client.post(
        "/api/v1/workspace/rubrics",
        headers=admin,
        json={"name": "Mini Project Rubric", "criteria": {"Design": 40, "Demo": 60}},
    )
    assert rubric.status_code == 201, rubric.text
    assert rubric.json()["max_total"] == 100

    ann = client.post(
        "/api/v1/workspace/announcements",
        headers=principal,
        json={"title": "Demo Day Notice", "body": "All groups must present next Monday.", "scope": "COLLEGE"},
    )
    assert ann.status_code == 201, ann.text

    analytics = client.get("/api/v1/workspace/analytics", headers=principal)
    assert analytics.status_code == 200, analytics.text
    assert analytics.json()["total_projects"] >= 1

    # Faculty logs meeting
    meeting = client.post(
        "/api/v1/workspace/meetings",
        headers=faculty,
        json={"project_id": proj_id, "summary": "Checked test coverage and deployment steps."},
    )
    assert meeting.status_code == 201, meeting.text
