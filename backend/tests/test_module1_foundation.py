import unittest

from fastapi.testclient import TestClient

from app.core.store import store
from app.main import app


class TestModule1Foundation(unittest.TestCase):
    def setUp(self) -> None:
        store.reset()
        self.client = TestClient(app)

    def test_health_and_architecture_metadata(self) -> None:
        res = self.client.get("/health")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["status"], "ok")

        arch = self.client.get("/api/v1/admin/architecture")
        self.assertEqual(arch.status_code, 200)
        body = arch.json()
        self.assertEqual(len(body["roles"]), 5)
        self.assertEqual(len(body["core_modules"]), 8)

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
        res = self.client.get(
            "/api/v1/command-center/overview",
            headers={"X-Role": "citizen"},
        )
        self.assertEqual(res.status_code, 403)

        res2 = self.client.get(
            "/api/v1/triage/clusters",
            headers={"X-Role": "citizen"},
        )
        self.assertEqual(res2.status_code, 403)

    def test_end_to_end_module1_pipeline_and_audit_log(self) -> None:
        # 1. Citizen submits report
        rep = self.client.post(
            "/api/v1/intake/reports",
            headers={"X-Role": "citizen"},
            json={
                "channel": "whatsapp",
                "media_kind": "text",
                "raw_text": "12 people on roof in Ward 14, 2 children",
                "language_hint": "en",
                "location": {"lat": 19.076, "lng": 72.8777},
                "consent_granted": True,
            },
        )
        self.assertEqual(rep.status_code, 201)

        # 2. NGO manager registers warehouse & stock
        wh = self.client.post(
            "/api/v1/resources/warehouses",
            headers={"X-Role": "ngo_manager"},
            json={"name": "Central Depot", "location": {"lat": 19.08, "lng": 72.88}},
        )
        self.assertEqual(wh.status_code, 201)
        wh_id = wh.json()["id"]

        stock = self.client.put(
            f"/api/v1/resources/warehouses/{wh_id}/stock",
            headers={"X-Role": "ngo_manager"},
            json={"item_type": "rescue_boat", "quantity": 4, "unit": "boats"},
        )
        self.assertEqual(stock.status_code, 200)

        # 3. Coordinator registers and verifies cluster
        cluster = self.client.post(
            "/api/v1/triage/clusters",
            headers={"X-Role": "coordinator"},
            json={
                "zone_code": "ZONE-14",
                "need_type": "rescue",
                "headcount": 12,
                "urgency": "critical",
                "confirmation_count": 3,
                "credibility_score": 0.92,
                "verification": "auto_verified",
                "location": {"lat": 19.076, "lng": 72.8777},
            },
        )
        self.assertEqual(cluster.status_code, 201)

        # 4. Optimization generates task
        plan = self.client.post(
            "/api/v1/optimization/plan",
            headers={"X-Role": "coordinator"},
        )
        self.assertEqual(plan.status_code, 200)
        tasks = plan.json()
        self.assertEqual(len(tasks), 1)
        task_id = tasks[0]["id"]

        # 5. Dispatch lifecycle
        for next_status in ("notified", "accepted", "en_route", "delivered", "closed"):
            tr = self.client.patch(
                f"/api/v1/dispatch/tasks/{task_id}/status",
                headers={"X-Role": "volunteer"},
                json={"status": next_status},
            )
            self.assertEqual(tr.status_code, 200)
            self.assertEqual(tr.json()["status"], next_status)

        # 6. Audit log recorded every step
        audit = self.client.get(
            "/api/v1/admin/audit-log",
            headers={"X-Role": "admin"},
        )
        self.assertEqual(audit.status_code, 200)
        self.assertGreaterEqual(len(audit.json()), 9)


if __name__ == "__main__":
    unittest.main()
