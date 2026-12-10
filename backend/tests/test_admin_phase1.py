from fastapi.testclient import TestClient


def test_admin_can_create_department_year_batch_and_bulk_import(client: TestClient):
    from tests.conftest import login_as

    admin_headers = login_as(client, "admin@projecthub.edu")

    dept = client.post("/api/v1/admin/departments", json={"name": "Information Technology", "code": "IT"}, headers=admin_headers)
    assert dept.status_code == 201, dept.text
    dept_id = dept.json()["id"]

    year = client.post("/api/v1/admin/academic-years", json={"name": "2026-2027", "is_active": True}, headers=admin_headers)
    assert year.status_code == 201, year.text
    year_id = year.json()["id"]

    batch = client.post(
        "/api/v1/admin/batches",
        json={"department_id": dept_id, "academic_year_id": year_id, "name": "IT-A", "semester": "SEM-7"},
        headers=admin_headers,
    )
    assert batch.status_code == 201, batch.text
    assert batch.json()["name"] == "IT-A"

    csv_content = "email,full_name,password,role,status,roll_number\nbulk1@projecthub.edu,Bulk One,Password123!,STUDENT,ACTIVE,IT001\nbulk2@projecthub.edu,Bulk Two,Password123!,FACULTY,ACTIVE,\n"
    imported = client.post("/api/v1/admin/users/bulk-import", json={"csv_text": csv_content}, headers=admin_headers)
    assert imported.status_code == 200, imported.text
    data = imported.json()
    assert len(data) == 2
    emails = {u["email"] for u in data}
    assert "bulk1@projecthub.edu" in emails

    users = client.get("/api/v1/admin/users?q=bulk1&limit=10&offset=0", headers=admin_headers)
    assert users.status_code == 200
    assert any(u["email"] == "bulk1@projecthub.edu" for u in users.json())

    # pagination works
    paged = client.get("/api/v1/admin/users?limit=1&offset=0", headers=admin_headers)
    assert paged.status_code == 200
    assert len(paged.json()) == 1

    # scoped list endpoints accept pagination/search
    groups = client.get("/api/v1/groups?limit=1&offset=0&q=Alpha", headers=admin_headers)
    assert groups.status_code == 200
    assert len(groups.json()) <= 1
    projects = client.get("/api/v1/projects?limit=1&offset=0", headers=admin_headers)
    assert projects.status_code == 200
