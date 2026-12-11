"""ReliefGrid Model Context Protocol (MCP) Server.

Exposes 8 read-only, schema-validated operational tools to compatible AI clients.
All tool invocations are logged in the append-only audit log and PII is restricted.
"""

from typing import Any

from mcp.server.mcpserver import MCPServer

from app.core.domain import NeedUrgency, TaskStatus
from app.core.store import store
from app.modules.command_center.reporting import build_situation_report
from app.modules.command_center.router import compute_zone_priority

mcp = MCPServer("reliefgrid")


def _audit_mcp(tool_name: str, params: dict[str, Any] | None = None) -> None:
    store.log_audit(
        actor_role="mcp_client",
        module="mcp",
        action=f"tool:{tool_name}",
        entity_type="mcp_tool",
        entity_id=tool_name,
        payload=params or {},
    )


@mcp.tool()
def get_disaster_overview() -> dict[str, Any]:
    """Return high-level operational counts across reports, clusters, tasks, and zones."""
    _audit_mcp("get_disaster_overview")
    return {
        "reports_total": len(store.reports),
        "clusters_total": len(store.clusters),
        "tasks_total": len(store.tasks),
        "zones_monitored": len(store.zones),
        "silent_zones_count": sum(1 for z in store.zones.values() if z.get("is_silent_flagged")),
        "closed_roads": sorted(store.closed_roads),
    }


@mcp.tool()
def get_active_needs(zone_code: str | None = None) -> list[dict[str, Any]]:
    """Return active deduplicated need clusters (no reporter PII), optionally filtered by zone."""
    _audit_mcp("get_active_needs", {"zone_code": zone_code})
    items = []
    for c in store.clusters.values():
        if zone_code and c.zone_code != zone_code:
            continue
        items.append(
            {
                "cluster_id": str(c.id),
                "zone_code": c.zone_code,
                "need_type": c.need_type,
                "headcount": c.headcount,
                "urgency": c.urgency.value,
                "confirmation_count": c.confirmation_count,
                "credibility_score": c.credibility_score,
                "verification": c.verification.value,
            }
        )
    return items


@mcp.tool()
def get_critical_needs() -> list[dict[str, Any]]:
    """Return only CRITICAL urgency clusters requiring immediate attention."""
    _audit_mcp("get_critical_needs")
    return [
        {
            "cluster_id": str(c.id),
            "zone_code": c.zone_code,
            "need_type": c.need_type,
            "headcount": c.headcount,
            "verification": c.verification.value,
        }
        for c in store.clusters.values()
        if c.urgency == NeedUrgency.CRITICAL
    ]


@mcp.tool()
def get_warehouse_inventory() -> list[dict[str, Any]]:
    """Return current non-negative stock levels per registered warehouse."""
    _audit_mcp("get_warehouse_inventory")
    return [
        {
            "warehouse_id": str(wh.id),
            "name": wh.name,
            "stock": list(store.stock.get(wh.id, {}).values()),
        }
        for wh in store.warehouses.values()
    ]


@mcp.tool()
def get_volunteer_availability() -> dict[str, Any]:
    """Return summary of active vs. completed dispatch tasks for volunteers."""
    _audit_mcp("get_volunteer_availability")
    active = sum(1 for t in store.tasks.values() if t.status != TaskStatus.CLOSED)
    closed = sum(1 for t in store.tasks.values() if t.status == TaskStatus.CLOSED)
    return {"active_tasks": active, "closed_tasks": closed}


@mcp.tool()
def get_weather_conditions(zone_code: str | None = None) -> list[dict[str, Any]]:
    """Return flood-risk and expected reporting baselines per monitored zone."""
    _audit_mcp("get_weather_conditions", {"zone_code": zone_code})
    return [
        {
            "zone_code": z["code"],
            "name": z["name"],
            "flood_risk_score": z.get("flood_risk_score", 0.5),
            "priority_score": compute_zone_priority(z),
        }
        for z in store.zones.values()
        if not zone_code or z["code"] == zone_code
    ]


@mcp.tool()
def get_silent_zones() -> list[dict[str, Any]]:
    """Return zones flagged as silent (anomalously low reports despite high flood risk)."""
    _audit_mcp("get_silent_zones")
    return [
        {
            "zone_code": z["code"],
            "name": z["name"],
            "flood_risk_score": z.get("flood_risk_score", 0.0),
            "expected_reports_per_hour": z.get("expected_reports_per_hour", 0.0),
        }
        for z in store.zones.values()
        if z.get("is_silent_flagged")
    ]


@mcp.tool()
def get_situation_report() -> dict[str, Any]:
    """Return grounded situation briefing computed strictly from verified counts."""
    _audit_mcp("get_situation_report")
    return build_situation_report()


if __name__ == "__main__":  # pragma: no cover
    mcp.run()
