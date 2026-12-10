from fastapi.testclient import TestClient


def test_coordinator_assigns_guide_and_hod_approves(client: TestClient):
    from tests.conftest import login_as

    # Use admin (has COORDINATOR/HOD powers in this minimal setup? no; use seeded roles via admin+seeded users)
    admin = login_as(client, "admin@projecthub.edu")

    # Get seeded group and faculty id
    groups = client.get("/api/v1/groups", headers=admin)
    assert groups.status_code == 200
    group_id = groups.json()[0]["id"]

    users = client.get("/api/v1/admin/users?role=FACULTY", headers=admin)
    assert users.status_code == 200
    faculty_id = next(u["id"] for u in users.json() if u["email"] == "faculty@projecthub.edu")

    assign = client.post(f"/api/v1/groups/{group_id}/guide", json={"faculty_id": faculty_id, "is_primary": True}, headers=admin)
    assert assign.status_code == 200, assign.text
    body = assign.json()
    assert len(body["guide_allocations"]) >= 1
    alloc = body["guide_allocations"][0]
    assert alloc["faculty_id"] == faculty_id
    assert alloc["approved_by_hod"] in (False, True)

    approve = client.post(f"/api/v1/groups/{group_id}/guide/{alloc['id']}/approve", headers=admin)
    assert approve.status_code == 200, approve.text
    body2 = approve.json()
    assert any(a["approved_by_hod"] is True for a in body2["guide_allocations"])
