from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from typing import Optional
from datetime import datetime, timezone
from bson import ObjectId
from database import db, doc_to_dict, find_all
from auth import get_current_user

router = APIRouter(prefix="/api")


# ===== BRANCHES =====
class BranchCreate(BaseModel):
    name: str
    code: str
    city: str
    address: str = ""
    latitude: float = 0
    longitude: float = 0
    geofence_radius: int = 300
    working_hours_start: str = "08:00"
    working_hours_end: str = "17:00"
    late_threshold_minutes: int = 15


@router.get("/branches")
async def list_branches(current_user: dict = Depends(get_current_user)):
    return await find_all(db.branches, {}, sort=[("name", 1)])


@router.post("/branches")
async def create_branch(data: BranchCreate, current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ["super_admin"]:
        raise HTTPException(status_code=403, detail="Super admin only")
    doc = data.model_dump()
    doc["created_at"] = datetime.now(timezone.utc).isoformat()
    result = await db.branches.insert_one(doc)
    doc["id"] = str(result.inserted_id)
    doc.pop("_id", None)
    return doc


@router.put("/branches/{branch_id}")
async def update_branch(branch_id: str, data: dict, current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ["super_admin", "hr_admin"]:
        raise HTTPException(status_code=403, detail="Permission denied")
    data.pop("_id", None)
    data.pop("id", None)
    await db.branches.update_one({"_id": ObjectId(branch_id)}, {"$set": data})
    return {"message": "Branch updated"}


@router.delete("/branches/{branch_id}")
async def delete_branch(branch_id: str, current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "super_admin":
        raise HTTPException(status_code=403, detail="Super admin only")
    await db.branches.delete_one({"_id": ObjectId(branch_id)})
    return {"message": "Branch deleted"}


# ===== USERS =====
@router.get("/users")
async def list_users(current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ["super_admin", "hr_admin"]:
        raise HTTPException(status_code=403, detail="Permission denied")
    users = []
    async for user in db.users.find({}, {"password_hash": 0}):
        user["id"] = str(user.pop("_id"))
        users.append(user)
    return users


@router.put("/users/{user_id}/role")
async def update_user_role(user_id: str, data: dict, current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "super_admin":
        raise HTTPException(status_code=403, detail="Super admin only")
    await db.users.update_one(
        {"_id": ObjectId(user_id)},
        {"$set": {"role": data.get("role"), "updated_at": datetime.now(timezone.utc).isoformat()}}
    )
    return {"message": "User role updated"}


@router.put("/users/{user_id}")
async def update_user(user_id: str, data: dict, current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ["super_admin"] and current_user["id"] != user_id:
        raise HTTPException(status_code=403, detail="Permission denied")
    data.pop("_id", None)
    data.pop("id", None)
    data.pop("password_hash", None)
    data["updated_at"] = datetime.now(timezone.utc).isoformat()
    await db.users.update_one({"_id": ObjectId(user_id)}, {"$set": data})
    return {"message": "User updated"}


# ===== PAYROLL SETTINGS =====
@router.get("/settings/payroll")
async def get_payroll_settings(current_user: dict = Depends(get_current_user)):
    settings = await db.settings.find_one({"type": "payroll"})
    return doc_to_dict(settings) if settings else {}


@router.put("/settings/payroll")
async def update_payroll_settings(data: dict, current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ["super_admin", "hr_admin"]:
        raise HTTPException(status_code=403, detail="Permission denied")
    data.pop("_id", None)
    data.pop("id", None)
    data["type"] = "payroll"
    data["updated_at"] = datetime.now(timezone.utc).isoformat()
    await db.settings.update_one({"type": "payroll"}, {"$set": data}, upsert=True)
    return {"message": "Settings updated"}


# ===== NOTIFICATIONS =====
@router.get("/notifications")
async def list_notifications(current_user: dict = Depends(get_current_user)):
    user_id = current_user.get("id")
    query = {"$or": [{"user_id": user_id}, {"user_id": "all"}]}
    return await find_all(db.notifications, query, sort=[("created_at", -1)], limit=50)


@router.put("/notifications/{notif_id}/read")
async def mark_notification_read(notif_id: str, current_user: dict = Depends(get_current_user)):
    await db.notifications.update_one({"_id": ObjectId(notif_id)}, {"$set": {"is_read": True}})
    return {"message": "Marked as read"}


@router.put("/notifications/read-all")
async def mark_all_read(current_user: dict = Depends(get_current_user)):
    user_id = current_user.get("id")
    await db.notifications.update_many({"user_id": user_id}, {"$set": {"is_read": True}})
    return {"message": "All marked as read"}


# ===== REPORTS =====
@router.get("/reports/summary")
async def get_dashboard_summary(current_user: dict = Depends(get_current_user)):
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    total_employees = await db.employees.count_documents({"status": "active"})
    present_today = await db.attendance.count_documents({"date": today, "check_in_time": {"$ne": None}})
    on_leave_today = await db.leave_requests.count_documents({
        "status": "approved",
        "start_date": {"$lte": today},
        "end_date": {"$gte": today}
    })
    open_tickets = await db.tickets.count_documents({"status": {"$in": ["open", "in_progress"]}})
    pending_leave = await db.leave_requests.count_documents({"status": "pending"})
    pending_finance = await db.finance_requests.count_documents({"status": "pending"})
    late_today = await db.attendance.count_documents({"date": today, "is_late": True})

    total_pipeline_value = 0
    async for deal in db.pipeline.find({"stage": {"$nin": ["closed_won", "closed_lost"]}}):
        total_pipeline_value += deal.get("deal_value", 0)

    return {
        "total_employees": total_employees,
        "present_today": present_today,
        "on_leave_today": on_leave_today,
        "open_tickets": open_tickets,
        "pending_leave": pending_leave,
        "pending_finance": pending_finance,
        "late_today": late_today,
        "total_pipeline_value": total_pipeline_value,
        "attendance_rate": round(present_today / total_employees * 100 if total_employees > 0 else 0, 1)
    }


@router.get("/reports/attendance")
async def get_attendance_report(
    start_date: str = "",
    end_date: str = "",
    current_user: dict = Depends(get_current_user)
):
    query = {}
    if start_date and end_date:
        query["date"] = {"$gte": start_date, "$lte": end_date}
    elif start_date:
        query["date"] = {"$gte": start_date}
    records = await find_all(db.attendance, query, sort=[("date", 1)])
    date_stats = {}
    for rec in records:
        date = rec["date"]
        if date not in date_stats:
            date_stats[date] = {"date": date, "present": 0, "late": 0, "total": 0}
        date_stats[date]["total"] += 1
        if rec.get("check_in_time"):
            date_stats[date]["present"] += 1
        if rec.get("is_late"):
            date_stats[date]["late"] += 1
    return list(date_stats.values())


@router.get("/reports/leave")
async def get_leave_report(
    year: int = 0,
    month: int = 0,
    current_user: dict = Depends(get_current_user)
):
    query = {}
    if year:
        prefix = f"{year}-{month:02d}" if month else str(year)
        query["start_date"] = {"$regex": f"^{prefix}"}
    records = await find_all(db.leave_requests, query, sort=[("created_at", -1)])
    type_stats = {}
    for rec in records:
        t = rec.get("leave_type", "unknown")
        if t not in type_stats:
            type_stats[t] = {"type": t, "count": 0, "approved": 0, "pending": 0, "rejected": 0}
        type_stats[t]["count"] += 1
        status = rec.get("status", "pending")
        if status in type_stats[t]:
            type_stats[t][status] += 1
    return {"records": records[:50], "stats": list(type_stats.values()), "total": len(records)}


@router.get("/reports/payroll")
async def get_payroll_report(
    year: int = 0,
    current_user: dict = Depends(get_current_user)
):
    if current_user["role"] not in ["super_admin", "hr_admin"]:
        raise HTTPException(status_code=403, detail="Permission denied")
    query = {}
    if year:
        query["year"] = year
    records = await find_all(db.payroll, query, sort=[("year", -1), ("month", -1)])
    monthly_totals = {}
    for rec in records:
        key = f"{rec['year']}-{rec['month']:02d}"
        if key not in monthly_totals:
            monthly_totals[key] = {"period": key, "total_gross": 0, "total_deductions": 0, "total_net": 0, "count": 0}
        monthly_totals[key]["total_gross"] += rec.get("base_salary", 0)
        monthly_totals[key]["total_deductions"] += rec.get("total_deductions", 0)
        monthly_totals[key]["total_net"] += rec.get("net_salary", 0)
        monthly_totals[key]["count"] += 1
    return {"records": records[:50], "monthly_summary": list(monthly_totals.values()), "total": len(records)}
