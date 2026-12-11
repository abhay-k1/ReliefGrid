import unittest

from fastapi.testclient import TestClient

from app.core.store import store
from app.main import app


def auth_headers(client: TestClient, email: str, password: str) -> dict[str, str]:
    res = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200, res.text
    token = res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


class TestModule1Foundation(unittest.TestCase):
    def setUp(self) -> None:
        store.reset()
        self.client = TestClient(app)

    def test_health_and_architecture_metadata(self) -> None:
        res = self.client.get("/health")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["status"], "ok")
        self.assertIn("database", res.json())

        arch = self.client.get("/api/v1/admin/architecture")
        self.assertEqual(arch.status_code, 200)
        body = arch.json()
        self.assertEqual(len(body["roles"]), 5)
        self.assertEqual(len(body["core_modules"]), 8)

    def test_auth_rejects_unauthenticated_and_wrong_password(self) -> None:
        no_auth = self.client.get("/api/v1/command-center/overview")
        self.assertEqual(no_auth.status_code, 401)

        bad_pw = self.client.post(
            "/api/v1/auth/login",
            json={"email": "coordinator@reliefgrid.in", "password": "wrong"},
        )
        self.assertEqual(bad_pw.status_code, 401)

    def test_intake_requires_consent(self) -> None:
        res = self.client.post(
            "/api/v1/intake/reports",
            json={
                "channel": "pwa",
                "media_kind": "text",
                "raw_text": "paani bahut badh gaya hai, 12 log chhat par",
                "consent_granted": False,
            },
        )
        self.assertEqual(res.status_code, 400)

    def test_rbac_blocks_citizen_from_coordinator_endpoints(self) -> None:
        cit = auth_headers(self.client, "citizen@reliefgrid.in", "CitizenPass!123")
        res = self.client.get("/api/v1/command-center/overview", headers=cit)
        self.assertEqual(res.status_code, 403)

        res2 = self.client.get("/api/v1/triage/clusters", headers=cit)
        self.assertEqual(res2.status_code, 403)

    def test_end_to_end_module1_pipeline_and_audit_log(self) -> None:
        cit = auth_headers(self.client, "citizen@reliefgrid.in", "CitizenPass!123")
        ngo = auth_headers(self.client, "ngo@reliefgrid.in", "NgoPass!123")
        coord = auth_headers(self.client, "coordinator@reliefgrid.in", "CoordinatorPass!123")
        vol = auth_headers(self.client, "volunteer@reliefgrid.in", "VolunteerPass!123")
        adm = auth_headers(self.client, "admin@reliefgrid.in", "AdminPass!123")

        rep = self.client.post(
            "/api/v1/intake/reports",
            headers=cit,
            json={
                "channel": "whatsapp",
                "media_kind": "text",
                "raw_text": "12 people on roof in Ambazari Nagpur, 2 children",
                "language_hint": "en",
                "location": {"lat": 21.1325, "lng": 79.0432},
                "consent_granted": True,
            },
        )
        self.assertEqual(rep.status_code, 201)

        wh = self.client.post(
            "/api/v1/resources/warehouses",
            headers=ngo,
            json={"name": "Nagpur Central Depot", "location": {"lat": 21.1458, "lng": 79.0882}},
        )
        self.assertEqual(wh.status_code, 201)
        wh_id = wh.json()["id"]

        stock = self.client.put(
            f"/api/v1/resources/warehouses/{wh_id}/stock",
            headers=ngo,
            json={"item_type": "rescue_boat", "quantity": 4, "unit": "boats"},
        )
        self.assertEqual(stock.status_code, 200)

        cluster = self.client.post(
            "/api/v1/triage/clusters",
            headers=coord,
            json={
                "zone_code": "NGP-AMB",
                "need_type": "rescue",
                "headcount": 12,
                "urgency": "critical",
                "confirmation_count": 3,
                "credibility_score": 0.92,
                "verification": "auto_verified",
                "location": {"lat": 21.1325, "lng": 79.0432},
            },
        )
        self.assertEqual(cluster.status_code, 201)

        plan = self.client.post("/api/v1/optimization/plan", headers=coord)
        self.assertEqual(plan.status_code, 200)
        tasks = plan.json()
        self.assertEqual(len(tasks), 1)
        task_id = tasks[0]["id"]

        for next_status in ("notified", "accepted", "en_route", "delivered", "closed"):
            tr = self.client.patch(
                f"/api/v1/dispatch/tasks/{task_id}/status",
                headers=vol,
                json={"status": next_status},
            )
            self.assertEqual(tr.status_code, 200)
            self.assertEqual(tr.json()["status"], next_status)

        audit = self.client.get("/api/v1/admin/audit-log", headers=adm)
        self.assertEqual(audit.status_code, 200)
        self.assertGreaterEqual(len(audit.json()), 9)


if __name__ == "__main__":
    unittest.main()
