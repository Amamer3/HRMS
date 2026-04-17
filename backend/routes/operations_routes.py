from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from typing import Optional
from datetime import datetime, timezone
from bson import ObjectId
from database import db, doc_to_dict, find_all
from auth import get_current_user

router = APIRouter(prefix="/api")


# ===== CLIENTS =====
class ClientCreate(BaseModel):
    name: str
    company: str
    email: str = ""
    phone: str = ""
    industry: str = ""
    status: str = "prospect"
    assigned_to: str = ""
    notes: str = ""


@router.get("/clients")
async def list_clients(search: str = "", status: str = "", current_user: dict = Depends(get_current_user)):
    query = {}
    if search:
        query["$or"] = [
            {"name": {"$regex": search, "$options": "i"}},
            {"company": {"$regex": search, "$options": "i"}}
        ]
    if status:
        query["status"] = status
    return await find_all(db.clients, query, sort=[("company", 1)])


@router.post("/clients")
async def create_client(data: ClientCreate, current_user: dict = Depends(get_current_user)):
    doc = data.model_dump()
    doc["created_by"] = current_user.get("employee_id")
    doc["created_at"] = datetime.now(timezone.utc).isoformat()
    result = await db.clients.insert_one(doc)
    doc["id"] = str(result.inserted_id)
    doc.pop("_id", None)
    return doc


@router.put("/clients/{client_id}")
async def update_client(client_id: str, data: dict, current_user: dict = Depends(get_current_user)):
    data.pop("_id", None)
    data.pop("id", None)
    data["updated_at"] = datetime.now(timezone.utc).isoformat()
    await db.clients.update_one({"_id": ObjectId(client_id)}, {"$set": data})
    return {"message": "Client updated"}


@router.delete("/clients/{client_id}")
async def delete_client(client_id: str, current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ["super_admin", "manager", "hr_admin"]:
        raise HTTPException(status_code=403, detail="Permission denied")
    await db.clients.delete_one({"_id": ObjectId(client_id)})
    return {"message": "Client deleted"}


# ===== CONVERSATIONS =====
class ConversationCreate(BaseModel):
    client_id: str
    client_name: str = ""
    contact_date: str
    channel: str
    summary: str
    next_action: str = ""
    next_action_date: str = ""


@router.get("/conversations")
async def list_conversations(client_id: str = "", current_user: dict = Depends(get_current_user)):
    query = {}
    if client_id:
        query["client_id"] = client_id
    return await find_all(db.conversations, query, sort=[("contact_date", -1)])


@router.post("/conversations")
async def create_conversation(data: ConversationCreate, current_user: dict = Depends(get_current_user)):
    doc = data.model_dump()
    doc["created_by"] = current_user.get("employee_id")
    doc["created_by_name"] = current_user.get("name")
    doc["created_at"] = datetime.now(timezone.utc).isoformat()
    result = await db.conversations.insert_one(doc)
    doc["id"] = str(result.inserted_id)
    doc.pop("_id", None)
    return doc


@router.delete("/conversations/{conv_id}")
async def delete_conversation(conv_id: str, current_user: dict = Depends(get_current_user)):
    await db.conversations.delete_one({"_id": ObjectId(conv_id)})
    return {"message": "Deleted"}


# ===== PIPELINE =====
class PipelineCreate(BaseModel):
    client_name: str
    title: str
    stage: str
    deal_value: float = 0
    probability: int = 0
    expected_close: str = ""
    assigned_to: str = ""
    notes: str = ""


@router.get("/pipeline")
async def list_pipeline(stage: str = "", current_user: dict = Depends(get_current_user)):
    query = {}
    if stage:
        query["stage"] = stage
    return await find_all(db.pipeline, query, sort=[("deal_value", -1)])


@router.post("/pipeline")
async def create_pipeline(data: PipelineCreate, current_user: dict = Depends(get_current_user)):
    doc = data.model_dump()
    doc["created_by"] = current_user.get("employee_id")
    doc["created_at"] = datetime.now(timezone.utc).isoformat()
    result = await db.pipeline.insert_one(doc)
    doc["id"] = str(result.inserted_id)
    doc.pop("_id", None)
    return doc


@router.put("/pipeline/{deal_id}")
async def update_pipeline(deal_id: str, data: dict, current_user: dict = Depends(get_current_user)):
    data.pop("_id", None)
    data.pop("id", None)
    data["updated_at"] = datetime.now(timezone.utc).isoformat()
    await db.pipeline.update_one({"_id": ObjectId(deal_id)}, {"$set": data})
    return {"message": "Pipeline updated"}


@router.delete("/pipeline/{deal_id}")
async def delete_pipeline(deal_id: str, current_user: dict = Depends(get_current_user)):
    await db.pipeline.delete_one({"_id": ObjectId(deal_id)})
    return {"message": "Deleted"}
