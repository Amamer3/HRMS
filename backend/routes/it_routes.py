from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime, timezone
from bson import ObjectId
from database import db, doc_to_dict, find_all
from auth import get_current_user

router = APIRouter(prefix="/api")


class TicketCreate(BaseModel):
    title: str
    description: str
    category: str
    priority: str = "medium"
    tags: List[str] = []


class TicketUpdate(BaseModel):
    status: Optional[str] = None
    assigned_to: Optional[str] = None
    priority: Optional[str] = None
    resolution: Optional[str] = None
    notes: Optional[str] = None


@router.get("/tickets")
async def list_tickets(
    status: str = "",
    priority: str = "",
    category: str = "",
    search: str = "",
    current_user: dict = Depends(get_current_user)
):
    query = {}
    if status:
        query["status"] = status
    if priority:
        query["priority"] = priority
    if category:
        query["category"] = category
    if search:
        query["$or"] = [
            {"title": {"$regex": search, "$options": "i"}},
            {"description": {"$regex": search, "$options": "i"}}
        ]
    if current_user["role"] == "employee":
        query["created_by"] = current_user.get("employee_id")
    return await find_all(db.tickets, query, sort=[("created_at", -1)])


@router.post("/tickets")
async def create_ticket(data: TicketCreate, current_user: dict = Depends(get_current_user)):
    count = await db.tickets.count_documents({})
    ticket_number = f"TKT-{count + 1:04d}"
    doc = data.model_dump()
    doc["ticket_number"] = ticket_number
    doc["status"] = "open"
    doc["assigned_to"] = None
    doc["created_by"] = current_user.get("employee_id")
    doc["created_by_name"] = current_user.get("name")
    doc["resolution"] = None
    doc["created_at"] = datetime.now(timezone.utc).isoformat()
    doc["updated_at"] = datetime.now(timezone.utc).isoformat()
    result = await db.tickets.insert_one(doc)
    doc["id"] = str(result.inserted_id)
    doc.pop("_id", None)
    return doc


@router.put("/tickets/{ticket_id}")
async def update_ticket(ticket_id: str, data: TicketUpdate, current_user: dict = Depends(get_current_user)):
    update_data = {k: v for k, v in data.model_dump().items() if v is not None}
    update_data["updated_at"] = datetime.now(timezone.utc).isoformat()
    if data.status == "resolved":
        update_data["resolved_at"] = datetime.now(timezone.utc).isoformat()
    await db.tickets.update_one({"_id": ObjectId(ticket_id)}, {"$set": update_data})
    updated = await db.tickets.find_one({"_id": ObjectId(ticket_id)})
    return doc_to_dict(updated)


@router.delete("/tickets/{ticket_id}")
async def delete_ticket(ticket_id: str, current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ["super_admin", "hr_admin"]:
        raise HTTPException(status_code=403, detail="Permission denied")
    await db.tickets.delete_one({"_id": ObjectId(ticket_id)})
    return {"message": "Ticket deleted"}
