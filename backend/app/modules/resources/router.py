from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status

from app.core.domain import StockItemUpsert, WarehouseCreate, WarehouseRecord
from app.core.security import UserRole, require_roles
from app.core.store import store

router = APIRouter(prefix="/resources", tags=["3. Resource Registry"])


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
