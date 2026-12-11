from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from app.core.domain import StockItemUpsert, WarehouseCreate, WarehouseRecord
from app.core.security import UserRole, require_roles
from app.core.store import store

router = APIRouter(prefix="/resources", tags=["3. Resource Registry"])


class StockReserveRequest(BaseModel):
    item_type: str = Field(..., min_length=1, max_length=100)
    quantity: int = Field(..., gt=0)


@router.get("/warehouses", response_model=list[WarehouseRecord])
def list_warehouses() -> list[WarehouseRecord]:
    return list(store.warehouses.values())


@router.post("/warehouses", response_model=WarehouseRecord, status_code=status.HTTP_201_CREATED)
def create_warehouse(
    payload: WarehouseCreate,
    role: UserRole = Depends(
        require_roles(UserRole.NGO_MANAGER, UserRole.COORDINATOR, UserRole.ADMIN)
    ),
) -> WarehouseRecord:
    wh = WarehouseRecord(**payload.model_dump())
    store.warehouses[wh.id] = wh
    store.stock[wh.id] = {}
    store.log_audit(
        actor_role=role.value,
        module="resources",
        action="warehouse_created",
        entity_type="warehouse",
        entity_id=str(wh.id),
        payload={"name": wh.name},
    )
    return wh


@router.put("/warehouses/{warehouse_id}/stock")
def upsert_stock(
    warehouse_id: UUID,
    item: StockItemUpsert,
    role: UserRole = Depends(
        require_roles(UserRole.NGO_MANAGER, UserRole.COORDINATOR, UserRole.ADMIN)
    ),
) -> dict:
    if warehouse_id not in store.warehouses:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Warehouse not found.")
    store.stock[warehouse_id][item.item_type] = {
        "item_type": item.item_type,
        "quantity": item.quantity,
        "unit": item.unit,
    }
    store.log_audit(
        actor_role=role.value,
        module="resources",
        action="stock_updated",
        entity_type="warehouse",
        entity_id=str(warehouse_id),
        payload=item.model_dump(),
    )
    return {"warehouse_id": str(warehouse_id), "stock": list(store.stock[warehouse_id].values())}


@router.post("/warehouses/{warehouse_id}/reserve")
def reserve_stock(
    warehouse_id: UUID,
    req: StockReserveRequest,
    role: UserRole = Depends(
        require_roles(UserRole.NGO_MANAGER, UserRole.COORDINATOR, UserRole.ADMIN)
    ),
) -> dict:
    """Reserve stock for dispatch while strictly preventing negative inventory."""
    if warehouse_id not in store.warehouses:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Warehouse not found.")
    entry = store.stock[warehouse_id].get(req.item_type)
    available = int(entry["quantity"]) if entry else 0
    if available < req.quantity:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Insufficient stock for '{req.item_type}': available={available}, requested={req.quantity}.",
        )
    entry["quantity"] = available - req.quantity
    store.log_audit(
        actor_role=role.value,
        module="resources",
        action="stock_reserved",
        entity_type="warehouse",
        entity_id=str(warehouse_id),
        payload={"item_type": req.item_type, "reserved": req.quantity, "remaining": entry["quantity"]},
    )
    return {"warehouse_id": str(warehouse_id), "item_type": req.item_type, "remaining": entry["quantity"]}
