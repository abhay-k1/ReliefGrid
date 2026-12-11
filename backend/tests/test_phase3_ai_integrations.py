import unittest

from fastapi.testclient import TestClient

from app.core.store import store
from app.main import app
from mcp_server import (
    get_active_needs,
    get_critical_needs,
    get_disaster_overview,
    get_silent_zones,
    get_situation_report,
    get_warehouse_inventory,
    get_weather_conditions,
)


def auth_headers(client: TestClient, email: str, password: str) -> dict[str, str]:
    res = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200, res.text
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


class TestPhase3AIIntegrations(unittest.TestCase):
    def setUp(self) -> None:
        store.reset()
        self.client = TestClient(app)

    def test_rag_retrieval_and_source_citations(self) -> None:
        res = self.client.post(
            "/api/v1/rag/query",
            json={"question": "What should people do on a roof during floodwater?", "top_k": 2},
        )
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertGreaterEqual(len(body["retrieved_passages"]), 1)
        self.assertTrue(any("ndma_flood_safety.md" in c for c in body["citations"]))

    def test_mcp_tools_execute_and_audit(self) -> None:
        overview = get_disaster_overview()
        self.assertIn("zones_monitored", overview)
        silent = get_silent_zones()
        self.assertGreaterEqual(len(silent), 1)
        weather = get_weather_conditions("CHD-IRA")
        self.assertEqual(len(weather), 1)
        _ = get_active_needs()
        _ = get_critical_needs()
        _ = get_warehouse_inventory()
        sitrep = get_situation_report()
        self.assertIn("summary", sitrep)
        mcp_logs = [e for e in store.audit_events if e.module == "mcp"]
        self.assertGreaterEqual(len(mcp_logs), 7)

    def test_n8n_webhook_requires_secret_and_logs_execution(self) -> None:
        bad = self.client.post(
            "/api/v1/webhooks/n8n/callback",
            json={"workflow": "critical_need_notify", "event_id": "evt-1"},
        )
        self.assertEqual(bad.status_code, 401)

        ok = self.client.post(
            "/api/v1/webhooks/n8n/callback",
            headers={"X-N8N-Secret": "dev-n8n-secret"},
            json={"workflow": "critical_need_notify", "event_id": "evt-2", "zone_code": "CHD-IRA"},
        )
        self.assertEqual(ok.status_code, 200)
        self.assertEqual(ok.json()["status"], "processed")

    def test_openclaw_briefing_is_read_only(self) -> None:
        coord = auth_headers(self.client, "coordinator@reliefgrid.in", "CoordinatorPass!123")
        ok = self.client.post(
            "/api/v1/assistant/briefing",
            headers=coord,
            json={"prompt": "Summarize current flood priority in Nagpur and Chandrapur"},
        )
        self.assertEqual(ok.status_code, 200)
        self.assertIn("read_only", ok.json()["permissions_enforced"])

        blocked = self.client.post(
            "/api/v1/assistant/briefing",
            headers=coord,
            json={"prompt": "Please authorize dispatch and send public alert now"},
        )
        self.assertEqual(blocked.status_code, 403)


if __name__ == "__main__":
    unittest.main()
