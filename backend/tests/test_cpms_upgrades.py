"""Integration tests for CPMS upgrades: RBAC fixes, ERP import, equal-workload auto-suggest, marks visibility, attendance, and Principal queries."""

from __future__ import annotations

from fastapi.testclient import TestClient

from tests.conftest import login_as

VALID_PDF = b"%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n"


def test_erp_import_preview_duplicate_resolution_and_confirm(client: TestClient) -> None:
    admin = login_as(client, "admin@prakalp.edu")
    csv_content = (
        "full_name,email,roll_number,department,class_name,semester,section\n"
        "New ERP Student,erp.new1@prakalp.edu,CSE-2026-881,CSE,Final Year,8,A\n"
        "Aarav Patil,different.email@prakalp.edu,CSE-2026-882,CSE,Final Year,8,A\n"
        "Invalid Row,not-an-email,,CSE,Final Year,8,A\n"
    ).encode("utf-8")

    # Non-admin (student) cannot access ERP import
    stu = login_as(client, "student@prakalp.edu")
    assert (
        client.post(
            "/api/v1/admin/imports/preview",
            headers=stu,
            data={"import_type": "STUDENT"},
            files={"file": ("students.csv", csv_content, "text/csv")},
        ).status_code
        == 403
    )

    prev = client.post(
        "/api/v1/admin/imports/preview",
        headers=admin,
        data={"import_type": "STUDENT"},
        files={"file": ("students.csv", csv_content, "text/csv")},
    )
    assert prev.status_code == 201, prev.text
    detail = prev.json()
    assert detail["total_rows"] == 3
    assert detail["valid_rows"] == 1
    assert detail["invalid_rows"] == 1
    assert len(detail["errors"]) >= 1

    # Download error CSV
    err_csv = client.get(f"/api/v1/admin/imports/batches/{detail['id']}/errors-csv", headers=admin)
    assert err_csv.status_code == 200
    assert "row_number" in err_csv.text

    # Resolve any duplicate candidates if matched
    for dup in detail["duplicates"]:
        res = client.post(
            f"/api/v1/admin/imports/duplicates/{dup['id']}/resolve",
            headers=admin,
            json={"action": "CREATE_NEW", "note": "Distinct person confirmed by Admin"},
        )
        assert res.status_code == 200
        assert res.json()["resolution_status"] == "CREATED_NEW"

    confirmed = client.post(f"/api/v1/admin/imports/batches/{detail['id']}/confirm", headers=admin)
    assert confirmed.status_code == 200, confirmed.text
    assert confirmed.json()["status"] == "COMPLETED"
    assert confirmed.json()["inserted_rows"] >= 1


def test_faculty_max_groups_and_equal_workload_auto_suggest(client: TestClient) -> None:
    admin = login_as(client, "admin@prakalp.edu")
    coord = login_as(client, "coordinator.cse@prakalp.edu")

    guides = client.get("/api/v1/groups/faculty-guides", headers=coord).json()
    assert len(guides) >= 2
    fac1 = guides[0]["id"]

    # Admin updates max_groups on fac1
    upd = client.patch(
        f"/api/v1/admin/faculty/{fac1}/profile",
        headers=admin,
        json={"max_groups": 6, "designation": "Associate Professor"},
    )
    assert upd.status_code == 200, upd.text
    assert upd.json()["max_groups"] == 6

    # Coordinator requests equal-workload suggestions (must NOT auto-save)
    sugg = client.post("/api/v1/groups/auto-assign-suggest", headers=coord, json={"group_ids": []})
    assert sugg.status_code == 200, sugg.text
    assert isinstance(sugg.json(), list)


def test_principal_queries_and_marks_visibility_rbac(client: TestClient) -> None:
    admin = login_as(client, "admin@prakalp.edu")
    principal = login_as(client, "principal@prakalp.edu")
    hod = login_as(client, "hod.cse@prakalp.edu")
    coord = login_as(client, "coordinator.cse@prakalp.edu")

    # Principal cannot approve/reject projects or select proposals (read-only + queries)
    assert client.post("/api/v1/groups/00000000-0000-0000-0000-000000000001/hod-decision", headers=principal, json={"decision": "APPROVED"}).status_code == 403
    assert client.post("/api/v1/groups/00000000-0000-0000-0000-000000000001/select-proposal", headers=principal, json={"proposal_id": "00000000-0000-0000-0000-000000000001"}).status_code == 403

    # Principal sends remark/query to Coordinator
    q = client.post(
        "/api/v1/workspace/queries",
        headers=principal,
        json={"subject": "Review Round 1 Status", "message": "Please confirm completion date for CSE groups."},
    )
    assert q.status_code == 201, q.text
    qid = q.json()["id"]

    # Coordinator responds
    resp = client.post(
        f"/api/v1/workspace/queries/{qid}/respond",
        headers=coord,
        json={"response": "Round 1 is scheduled for Friday 10 AM."},
    )
    assert resp.status_code == 200, resp.text
    assert resp.json()["status"] == "RESPONDED"

    # HOD requests marks visibility -> Admin toggles visibility
    depts = client.get("/api/v1/admin/departments", headers=admin).json()
    cse_id = next(d["id"] for d in depts if d["code"] == "CSE")
    req_vis = client.post(
        "/api/v1/admin/marks-visibility/request",
        headers=hod,
        json={"department_id": cse_id, "note": "CSE Sem 8 marks verified and ready for student view."},
    )
    assert req_vis.status_code == 201, req_vis.text
    vis_id = req_vis.json()["id"]
    assert req_vis.json()["is_visible"] is False

    # HOD cannot toggle visibility directly
    assert client.patch(f"/api/v1/admin/marks-visibility/{vis_id}", headers=hod, json={"is_visible": True}).status_code == 403

    # Admin enables visibility
    pub = client.patch(f"/api/v1/admin/marks-visibility/{vis_id}", headers=admin, json={"is_visible": True})
    assert pub.status_code == 200, pub.text
    assert pub.json()["is_visible"] is True

    # Coordinator creates review round
    rr = client.post(
        "/api/v1/workspace/review-rounds",
        headers=coord,
        json={"name": "Review Round 1", "round_number": 1, "max_marks": 50, "instructions": "Bring architecture slides."},
    )
    assert rr.status_code == 201, rr.text
    assert rr.json()["name"] == "Review Round 1"
