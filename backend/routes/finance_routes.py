from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from typing import Optional
from datetime import datetime, timezone
from bson import ObjectId
from database import db, doc_to_dict, find_all
from auth import get_current_user

router = APIRouter(prefix="/api")


class FinanceRequestCreate(BaseModel):
    title: str
    description: str
    category: str
    amount: float
    currency: str = "MYR"


class FinanceAction(BaseModel):
    reason: Optional[str] = ""


@router.get("/finance/requests")
async def list_finance_requests(
    status: str = "",
    category: str = "",
    current_user: dict = Depends(get_current_user)
):
    query = {}
    if current_user["role"] == "employee":
        query["created_by"] = current_user.get("employee_id")
    if status:
        query["status"] = status
    if category:
        query["category"] = category
    return await find_all(db.finance_requests, query, sort=[("created_at", -1)])


@router.post("/finance/requests")
async def create_finance_request(data: FinanceRequestCreate, current_user: dict = Depends(get_current_user)):
    count = await db.finance_requests.count_documents({})
    request_number = f"FIN-{count + 1:04d}"
    doc = data.model_dump()
    doc["request_number"] = request_number
    doc["status"] = "pending"
    doc["created_by"] = current_user.get("employee_id")
    doc["created_by_name"] = current_user.get("name")
    doc["approver_id"] = None
    doc["approver_name"] = None
    doc["approved_at"] = None
    doc["rejection_reason"] = None
    doc["created_at"] = datetime.now(timezone.utc).isoformat()
    result = await db.finance_requests.insert_one(doc)
    doc["id"] = str(result.inserted_id)
    doc.pop("_id", None)
    return doc


@router.put("/finance/requests/{req_id}/approve")
async def approve_finance(req_id: str, data: FinanceAction = FinanceAction(),
                          current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ["super_admin", "hr_admin"]:
        raise HTTPException(status_code=403, detail="Permission denied")
    await db.finance_requests.update_one(
        {"_id": ObjectId(req_id)},
        {"$set": {
            "status": "approved",
            "approver_id": current_user.get("employee_id"),
            "approver_name": current_user.get("name"),
            "approved_at": datetime.now(timezone.utc).isoformat()
        }}
    )
    return {"message": "Request approved"}


@router.put("/finance/requests/{req_id}/reject")
async def reject_finance(req_id: str, data: FinanceAction = FinanceAction(),
                         current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ["super_admin", "hr_admin"]:
        raise HTTPException(status_code=403, detail="Permission denied")
    await db.finance_requests.update_one(
        {"_id": ObjectId(req_id)},
        {"$set": {
            "status": "rejected",
            "approver_id": current_user.get("employee_id"),
            "approver_name": current_user.get("name"),
            "rejection_reason": data.reason,
            "approved_at": datetime.now(timezone.utc).isoformat()
        }}
    )
    return {"message": "Request rejected"}


@router.delete("/finance/requests/{req_id}")
async def delete_finance_request(req_id: str, current_user: dict = Depends(get_current_user)):
    doc = await db.finance_requests.find_one({"_id": ObjectId(req_id)})
    if not doc:
        raise HTTPException(status_code=404, detail="Not found")
    if doc.get("status") != "pending" and current_user["role"] not in ["super_admin"]:
        raise HTTPException(status_code=400, detail="Cannot delete processed requests")
    await db.finance_requests.delete_one({"_id": ObjectId(req_id)})
    return {"message": "Deleted"}
