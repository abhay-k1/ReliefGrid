import unittest

from fastapi.testclient import TestClient

from app.core.store import store
from app.main import app


def auth_headers(client: TestClient, email: str, password: str) -> dict[str, str]:
    res = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200, res.text
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


class TestPhase4And5SentinelResources(unittest.TestCase):
    def setUp(self) -> None:
        store.reset()
        self.client = TestClient(app)

    def test_inventory_reservation_prevents_negative_stock(self) -> None:
        ngo = auth_headers(self.client, "ngo@reliefgrid.in", "NgoPass!123")
        wh = self.client.post(
            "/api/v1/resources/warehouses",
            headers=ngo,
            json={"name": "Chandrapur Depot", "location": {"lat": 19.9615, "lng": 79.2961}},
        )
        self.assertEqual(wh.status_code, 201)
        wh_id = wh.json()["id"]

        self.client.put(
            f"/api/v1/resources/warehouses/{wh_id}/stock",
            headers=ngo,
            json={"item_type": "water_kits", "quantity": 10, "unit": "kits"},
        )
        ok = self.client.post(
            f"/api/v1/resources/warehouses/{wh_id}/reserve",
            headers=ngo,
            json={"item_type": "water_kits", "quantity": 6},
        )
        self.assertEqual(ok.status_code, 200)
        self.assertEqual(ok.json()["remaining"], 4)

        over = self.client.post(
            f"/api/v1/resources/warehouses/{wh_id}/reserve",
            headers=ngo,
            json={"item_type": "water_kits", "quantity": 5},
        )
        self.assertEqual(over.status_code, 409)

    def test_volunteer_task_authorization_blocks_citizen(self) -> None:
        cit = auth_headers(self.client, "citizen@reliefgrid.in", "CitizenPass!123")
        res = self.client.get("/api/v1/dispatch/tasks", headers=cit)
        self.assertEqual(res.status_code, 403)

    def test_sentinel_alert_authorization_and_publish_cancel(self) -> None:
        cit = auth_headers(self.client, "citizen@reliefgrid.in", "CitizenPass!123")
        coord = auth_headers(self.client, "coordinator@reliefgrid.in", "CoordinatorPass!123")

        blocked = self.client.post(
            "/api/v1/sentinel/alerts",
            headers=cit,
            json={
                "title": "Unauthorized Alert",
                "zone_code": "CHD-IRA",
                "center": {"lat": 19.9615, "lng": 79.2961},
                "radius_km": 10.0,
                "message_en": "Test warning",
            },
        )
        self.assertEqual(blocked.status_code, 403)

        draft = self.client.post(
            "/api/v1/sentinel/alerts",
            headers=coord,
            json={
                "title": "Irai River Flood Warning",
                "zone_code": "CHD-IRA",
                "center": {"lat": 19.9615, "lng": 79.2961},
                "radius_km": 12.0,
                "severity": "emergency",
                "message_en": "Move to higher ground immediately.",
                "message_mr": "त्वरित उंच ठिकाणी जावे.",
            },
        )
        self.assertEqual(draft.status_code, 201)
        alert_id = draft.json()["id"]
        self.assertEqual(draft.json()["status"], "draft")

        pub = self.client.post(f"/api/v1/sentinel/alerts/{alert_id}/publish", headers=coord)
        self.assertEqual(pub.status_code, 200)
        self.assertEqual(pub.json()["status"], "published")
        self.assertEqual(pub.json()["channel_status"]["simulated_cell_broadcast"], "simulated_prototype_only")

        can = self.client.post(f"/api/v1/sentinel/alerts/{alert_id}/cancel", headers=coord)
        self.assertEqual(can.status_code, 200)
        self.assertEqual(can.json()["status"], "cancelled")


if __name__ == "__main__":
    unittest.main()
