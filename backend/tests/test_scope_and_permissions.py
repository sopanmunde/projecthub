from fastapi.testclient import TestClient

from tests.conftest import login_as


def test_admin_cannot_bypass_academic_workflow(client: TestClient) -> None:
    admin = login_as(client, "admin@projecthub.edu")
    groups = client.get("/api/v1/groups", headers=admin).json()
    group_id = groups[0]["id"]
    projects = client.get("/api/v1/projects", headers=admin).json()
    project_id = projects[0]["id"]

    assert client.post("/api/v1/projects", headers=admin, json={"title": "Admin Proposal", "abstract": "Admins must not create student project proposals directly."}).status_code == 403
    assert client.patch(f"/api/v1/groups/{group_id}", headers=admin, json={"name": "Admin Rename"}).status_code == 403
    assert client.post(f"/api/v1/groups/{group_id}/approve", headers=admin).status_code == 403
    assert client.post(f"/api/v1/groups/{group_id}/guide", headers=admin, json={"faculty_id": projects[0]["group_id"]}).status_code == 403
    assert client.post(f"/api/v1/projects/{project_id}/review", headers=admin, json={"status": "PUBLISHED"}).status_code == 403


def test_department_scope_isolates_hod_and_coordinator(client: TestClient) -> None:
    admin = login_as(client, "admin@projecthub.edu")
    hod = login_as(client, "hod.cse@projecthub.edu")

    dept = client.post("/api/v1/admin/departments", headers=admin, json={"name": "Information Technology", "code": "IT"})
    assert dept.status_code == 201, dept.text
    dept_id = dept.json()["id"]

    coordinator = client.post("/api/v1/admin/users", headers=admin, json={
        "email": "coordinator.it@projecthub.edu",
        "password": "StrongPassword123!",
        "full_name": "Prof. IT Coordinator",
        "role": "COORDINATOR",
        "department_id": dept_id,
    })
    assert coordinator.status_code == 201, coordinator.text
    coordinator_headers = login_as(client, "coordinator.it@projecthub.edu", "StrongPassword123!")

    group = client.post("/api/v1/groups", headers=coordinator_headers, json={"name": "IT Capstone Group"})
    assert group.status_code == 201, group.text
    group_id = group.json()["id"]

    cse_groups = client.get("/api/v1/groups", headers=hod).json()
    assert all(item["id"] != group_id for item in cse_groups)
    assert client.post(f"/api/v1/groups/{group_id}/approve", headers=hod).status_code == 403

    cse_users = client.get("/api/v1/admin/users", headers=hod).json()
    assert all(user["email"] != "coordinator.it@projecthub.edu" for user in cse_users)

    it_groups = client.get("/api/v1/groups", headers=coordinator_headers).json()
    assert [item["id"] for item in it_groups] == [group_id]


def test_user_without_department_scope_sees_no_department_records(client: TestClient) -> None:
    admin = login_as(client, "admin@projecthub.edu")
    created = client.post("/api/v1/admin/users", headers=admin, json={
        "email": "coordinator.nodept@projecthub.edu",
        "password": "StrongPassword123!",
        "full_name": "Prof. Unassigned Coordinator",
        "role": "COORDINATOR",
    })
    assert created.status_code == 201, created.text
    coordinator = login_as(client, "coordinator.nodept@projecthub.edu", "StrongPassword123!")

    assert client.get("/api/v1/groups", headers=coordinator).json() == []
    assert client.get("/api/v1/projects", headers=coordinator).json() == []
    assert client.get("/api/v1/admin/users", headers=coordinator).json() == []
    summary = client.get("/api/v1/dashboard/summary", headers=coordinator).json()
    assert summary["total_groups"] == 0
    assert summary["total_users"] == 0
    assert client.post("/api/v1/groups", headers=coordinator, json={"name": "Orphan Group"}).status_code == 400


def test_multi_role_coordinator_receives_union_of_roles(client: TestClient) -> None:
    response = client.post("/api/v1/auth/login", json={"email": "coordinator.cse@projecthub.edu", "password": "Password123!"})
    assert response.status_code == 200
    user = response.json()["user"]
    assert user["primary_role"] == "COORDINATOR"
    assert {"COORDINATOR", "FACULTY"}.issubset(set(user["roles"]))
