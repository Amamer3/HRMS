from fastapi import APIRouter, HTTPException, Depends, Query
from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime, timezone
from bson import ObjectId
import math
import calendar
from database import db, doc_to_dict, find_all
from auth import get_current_user

router = APIRouter(prefix="/api")


# ===== EMPLOYEES =====
class EmployeeCreate(BaseModel):
    employee_id: str
    name: str
    email: str
    phone: str = ""
    department: str = ""
    branch: str = ""
    position: str = ""
    employment_type: str = "full_time"
    start_date: str = ""
    base_salary: float = 0
    gender: str = ""
    ic_number: str = ""
    status: str = "active"


@router.get("/employees")
async def list_employees(
    search: str = "",
    department: str = "",
    status: str = "",
    current_user: dict = Depends(get_current_user)
):
    query = {}
    if search:
        query["$or"] = [
            {"name": {"$regex": search, "$options": "i"}},
            {"email": {"$regex": search, "$options": "i"}},
            {"employee_id": {"$regex": search, "$options": "i"}}
        ]
    if department:
        query["department"] = department
    if status:
        query["status"] = status
    return await find_all(db.employees, query, sort=[("name", 1)])


@router.post("/employees")
async def create_employee(data: EmployeeCreate, current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ["super_admin", "hr_admin"]:
        raise HTTPException(status_code=403, detail="Permission denied")
    existing = await db.employees.find_one({"employee_id": data.employee_id})
    if existing:
        raise HTTPException(status_code=400, detail="Employee ID already exists")
    doc = data.model_dump()
    doc["created_at"] = datetime.now(timezone.utc).isoformat()
    result = await db.employees.insert_one(doc)
    doc["id"] = str(result.inserted_id)
    doc.pop("_id", None)
    return doc


@router.get("/employees/{emp_id}")
async def get_employee(emp_id: str, current_user: dict = Depends(get_current_user)):
    try:
        doc = await db.employees.find_one({"_id": ObjectId(emp_id)})
    except Exception:
        doc = await db.employees.find_one({"employee_id": emp_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Employee not found")
    return doc_to_dict(doc)


@router.put("/employees/{emp_id}")
async def update_employee(emp_id: str, data: dict, current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ["super_admin", "hr_admin"]:
        raise HTTPException(status_code=403, detail="Permission denied")
    data.pop("_id", None)
    data.pop("id", None)
    data["updated_at"] = datetime.now(timezone.utc).isoformat()
    try:
        result = await db.employees.update_one({"_id": ObjectId(emp_id)}, {"$set": data})
    except Exception:
        result = await db.employees.update_one({"employee_id": emp_id}, {"$set": data})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Employee not found")
    return {"message": "Employee updated"}


@router.delete("/employees/{emp_id}")
async def delete_employee(emp_id: str, current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ["super_admin", "hr_admin"]:
        raise HTTPException(status_code=403, detail="Permission denied")
    try:
        result = await db.employees.delete_one({"_id": ObjectId(emp_id)})
    except Exception:
        result = await db.employees.delete_one({"employee_id": emp_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Employee not found")
    return {"message": "Employee deleted"}


# ===== ATTENDANCE =====
def haversine(lat1, lon1, lat2, lon2):
    R = 6371000
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2) ** 2
    return R * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))


class CheckInRequest(BaseModel):
    latitude: float
    longitude: float
    branch_id: Optional[str] = None
    notes: Optional[str] = None


class CheckOutRequest(BaseModel):
    latitude: float
    longitude: float
    notes: Optional[str] = None


@router.get("/attendance/today")
async def get_today_attendance(current_user: dict = Depends(get_current_user)):
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    emp_id = current_user.get("employee_id", current_user.get("id"))
    doc = await db.attendance.find_one({"employee_id": emp_id, "date": today})
    return doc_to_dict(doc) if doc else None


@router.post("/attendance/checkin")
async def check_in(data: CheckInRequest, current_user: dict = Depends(get_current_user)):
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    now = datetime.now(timezone.utc)
    emp_id = current_user.get("employee_id", current_user.get("id"))

    existing = await db.attendance.find_one({"employee_id": emp_id, "date": today})
    if existing and existing.get("check_in_time"):
        raise HTTPException(status_code=400, detail="Already checked in today")

    is_within_geofence = True
    distance_from_branch = None
    geofence_status = "no_branch"
    is_late = False
    minutes_late = 0

    if data.branch_id:
        try:
            branch = await db.branches.find_one({"_id": ObjectId(data.branch_id)})
        except Exception:
            branch = await db.branches.find_one({"code": data.branch_id})

        if branch:
            dist = haversine(data.latitude, data.longitude,
                             branch.get("latitude", 0), branch.get("longitude", 0))
            distance_from_branch = round(dist, 2)
            radius = branch.get("geofence_radius", 500)
            is_within_geofence = dist <= radius
            geofence_status = "within" if is_within_geofence else "outside"

            start_time_str = branch.get("working_hours_start", "08:00")
            late_threshold = branch.get("late_threshold_minutes", 15)
            h, m = map(int, start_time_str.split(":"))
            cutoff_hour = h
            cutoff_minute = m + late_threshold
            if cutoff_minute >= 60:
                cutoff_hour += 1
                cutoff_minute -= 60
            late_cutoff = now.replace(hour=cutoff_hour, minute=cutoff_minute, second=0, microsecond=0)
            is_late = now > late_cutoff
            if is_late:
                diff = (now - late_cutoff).total_seconds() / 60
                minutes_late = max(0, int(diff))

    attendance_doc = {
        "employee_id": emp_id,
        "employee_name": current_user.get("name", ""),
        "date": today,
        "check_in_time": now.isoformat(),
        "check_in_lat": data.latitude,
        "check_in_lng": data.longitude,
        "check_out_time": None,
        "check_out_lat": None,
        "check_out_lng": None,
        "branch_id": data.branch_id,
        "is_late": is_late,
        "minutes_late": minutes_late,
        "is_within_geofence": is_within_geofence,
        "distance_from_branch": distance_from_branch,
        "geofence_status": geofence_status,
        "status": "present",
        "working_hours": None,
        "notes": data.notes,
        "created_at": now.isoformat()
    }

    if existing:
        await db.attendance.update_one({"_id": existing["_id"]}, {"$set": attendance_doc})
    else:
        await db.attendance.insert_one(attendance_doc)

    msg = "Checked in successfully"
    if is_late:
        msg += f" (Late by {minutes_late} min)"
    if not is_within_geofence and data.branch_id:
        msg += f" — Outside geofence ({distance_from_branch:.0f}m away)"

    return {
        "success": True,
        "is_late": is_late,
        "minutes_late": minutes_late,
        "is_within_geofence": is_within_geofence,
        "distance_from_branch": distance_from_branch,
        "geofence_status": geofence_status,
        "message": msg
    }


@router.post("/attendance/checkout")
async def check_out(data: CheckOutRequest, current_user: dict = Depends(get_current_user)):
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    now = datetime.now(timezone.utc)
    emp_id = current_user.get("employee_id", current_user.get("id"))

    existing = await db.attendance.find_one({"employee_id": emp_id, "date": today})
    if not existing or not existing.get("check_in_time"):
        raise HTTPException(status_code=400, detail="Not checked in yet today")
    if existing.get("check_out_time"):
        raise HTTPException(status_code=400, detail="Already checked out today")

    check_in_dt = datetime.fromisoformat(existing["check_in_time"])
    working_hours = round((now - check_in_dt).total_seconds() / 3600, 2)

    await db.attendance.update_one(
        {"_id": existing["_id"]},
        {"$set": {
            "check_out_time": now.isoformat(),
            "check_out_lat": data.latitude,
            "check_out_lng": data.longitude,
            "working_hours": working_hours,
            "notes": data.notes or existing.get("notes")
        }}
    )
    return {"success": True, "working_hours": working_hours,
            "message": f"Checked out. Worked {working_hours:.1f} hours."}


@router.get("/attendance")
async def list_attendance(
    employee_id: str = "",
    date: str = "",
    start_date: str = "",
    end_date: str = "",
    current_user: dict = Depends(get_current_user)
):
    query = {}
    if current_user["role"] == "employee":
        query["employee_id"] = current_user.get("employee_id", current_user.get("id"))
    elif employee_id:
        query["employee_id"] = employee_id

    if date:
        query["date"] = date
    elif start_date and end_date:
        query["date"] = {"$gte": start_date, "$lte": end_date}
    elif start_date:
        query["date"] = {"$gte": start_date}
    return await find_all(db.attendance, query, sort=[("date", -1)])


# ===== LEAVE =====
class LeaveCreate(BaseModel):
    leave_type: str
    start_date: str
    end_date: str
    days: int
    reason: str


class LeaveAction(BaseModel):
    reason: Optional[str] = ""


@router.get("/leave")
async def list_leave(
    status: str = "",
    employee_id: str = "",
    current_user: dict = Depends(get_current_user)
):
    query = {}
    if current_user["role"] == "employee":
        query["employee_id"] = current_user.get("employee_id", current_user.get("id"))
    elif employee_id:
        query["employee_id"] = employee_id
    if status:
        query["status"] = status
    return await find_all(db.leave_requests, query, sort=[("created_at", -1)])


@router.post("/leave")
async def create_leave(data: LeaveCreate, current_user: dict = Depends(get_current_user)):
    emp_id = current_user.get("employee_id", current_user.get("id"))
    employee = await db.employees.find_one({"employee_id": emp_id})
    emp_name = employee["name"] if employee else current_user.get("name", "")
    doc = {
        "employee_id": emp_id,
        "employee_name": emp_name,
        "leave_type": data.leave_type,
        "start_date": data.start_date,
        "end_date": data.end_date,
        "days": data.days,
        "reason": data.reason,
        "status": "pending",
        "approver_id": None,
        "approver_name": None,
        "approved_at": None,
        "rejection_reason": None,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    result = await db.leave_requests.insert_one(doc)
    doc["id"] = str(result.inserted_id)
    doc.pop("_id", None)
    return doc


@router.put("/leave/{leave_id}/approve")
async def approve_leave(leave_id: str, data: LeaveAction = LeaveAction(),
                        current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ["super_admin", "hr_admin", "manager"]:
        raise HTTPException(status_code=403, detail="Permission denied")
    await db.leave_requests.update_one(
        {"_id": ObjectId(leave_id)},
        {"$set": {
            "status": "approved",
            "approver_id": current_user.get("employee_id"),
            "approver_name": current_user.get("name"),
            "approved_at": datetime.now(timezone.utc).isoformat()
        }}
    )
    return {"message": "Leave approved"}


@router.put("/leave/{leave_id}/reject")
async def reject_leave(leave_id: str, data: LeaveAction = LeaveAction(),
                       current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ["super_admin", "hr_admin", "manager"]:
        raise HTTPException(status_code=403, detail="Permission denied")
    await db.leave_requests.update_one(
        {"_id": ObjectId(leave_id)},
        {"$set": {
            "status": "rejected",
            "approver_id": current_user.get("employee_id"),
            "approver_name": current_user.get("name"),
            "rejection_reason": data.reason,
            "approved_at": datetime.now(timezone.utc).isoformat()
        }}
    )
    return {"message": "Leave rejected"}


@router.delete("/leave/{leave_id}")
async def delete_leave(leave_id: str, current_user: dict = Depends(get_current_user)):
    doc = await db.leave_requests.find_one({"_id": ObjectId(leave_id)})
    if not doc:
        raise HTTPException(status_code=404, detail="Not found")
    if doc.get("status") != "pending":
        raise HTTPException(status_code=400, detail="Can only cancel pending requests")
    emp_id = current_user.get("employee_id", current_user.get("id"))
    if doc.get("employee_id") != emp_id and current_user["role"] not in ["super_admin", "hr_admin"]:
        raise HTTPException(status_code=403, detail="Permission denied")
    await db.leave_requests.delete_one({"_id": ObjectId(leave_id)})
    return {"message": "Cancelled"}


# Leave balance entitlements per year
LEAVE_ENTITLEMENTS = {
    "annual":    {"label": "Annual Leave",      "days": 14},
    "sick":      {"label": "Medical / Sick",     "days": 14},
    "emergency": {"label": "Emergency Leave",   "days": 3},
    "personal":  {"label": "Personal Leave",    "days": 3},
    "wfh":       {"label": "Work From Home",    "days": 30},
    "unpaid":    {"label": "Unpaid Leave",       "days": 999},
}


@router.get("/leave/balance")
async def get_leave_balance(
    year: int = 0,
    employee_id: str = "",
    current_user: dict = Depends(get_current_user)
):
    if not year:
        year = datetime.now(timezone.utc).year
    year_str = str(year)

    # Single employee: own balance or admin querying specific employee
    if current_user["role"] == "employee":
        target_emp_id = current_user.get("employee_id", current_user.get("id"))
    else:
        target_emp_id = employee_id or None

    if target_emp_id:
        leaves = await find_all(db.leave_requests, {
            "employee_id": target_emp_id,
            "status": "approved",
            "start_date": {"$regex": f"^{year_str}"}
        })
        used: dict = {}
        for lv in leaves:
            lt = lv.get("leave_type", "annual")
            used[lt] = used.get(lt, 0) + lv.get("days", 0)

        balances = []
        for lt, info in LEAVE_ENTITLEMENTS.items():
            allocated = info["days"]
            u = used.get(lt, 0)
            balances.append({
                "type": lt,
                "label": info["label"],
                "allocated": allocated,
                "used": u,
                "remaining": max(0, allocated - u) if allocated < 999 else None,
            })
        return {"employee_id": target_emp_id, "year": year, "balances": balances}

    # Admin: all active employees
    employees = await find_all(db.employees, {"status": "active"})
    all_leaves = await find_all(db.leave_requests, {
        "status": "approved",
        "start_date": {"$regex": f"^{year_str}"}
    })

    leave_by_emp: dict = {}
    for lv in all_leaves:
        eid = lv.get("employee_id")
        lt = lv.get("leave_type", "annual")
        if eid not in leave_by_emp:
            leave_by_emp[eid] = {}
        leave_by_emp[eid][lt] = leave_by_emp[eid].get(lt, 0) + lv.get("days", 0)

    result = []
    for emp in employees:
        eid = emp.get("employee_id")
        used = leave_by_emp.get(eid, {})
        balances = []
        for lt, info in LEAVE_ENTITLEMENTS.items():
            allocated = info["days"]
            u = used.get(lt, 0)
            balances.append({
                "type": lt,
                "label": info["label"],
                "allocated": allocated,
                "used": u,
                "remaining": max(0, allocated - u) if allocated < 999 else None,
            })
        result.append({
            "employee_id": eid,
            "employee_name": emp.get("name"),
            "department": emp.get("department"),
            "year": year,
            "balances": balances,
        })
    return result


# ===== PAYROLL =====
@router.get("/payroll")
async def list_payroll(
    month: int = 0,
    year: int = 0,
    employee_id: str = "",
    current_user: dict = Depends(get_current_user)
):
    query = {}
    if current_user["role"] == "employee":
        query["employee_id"] = current_user.get("employee_id", current_user.get("id"))
    elif employee_id:
        query["employee_id"] = employee_id
    if month:
        query["month"] = month
    if year:
        query["year"] = year
    return await find_all(db.payroll, query, sort=[("year", -1), ("month", -1)])


@router.post("/payroll/generate")
async def generate_payroll(month: int, year: int, current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ["super_admin", "hr_admin"]:
        raise HTTPException(status_code=403, detail="Permission denied")

    settings = await db.settings.find_one({"type": "payroll"})
    late_per_month = settings.get("late_threshold_per_month", 3) if settings else 3
    late_deduction_pct = settings.get("late_deduction_percentage", 0.5) if settings else 0.5
    absence_deduction_pct = settings.get("absence_deduction_percentage", 4.0) if settings else 4.0

    employees = await find_all(db.employees, {"status": "active"})
    _, days_in_month = calendar.monthrange(year, month)
    weekdays = sum(1 for d in range(1, days_in_month + 1) if datetime(year, month, d).weekday() < 5)
    generated = []

    for emp in employees:
        emp_id = emp["employee_id"]
        base_salary = emp.get("base_salary", 0)
        month_str = f"{year}-{month:02d}"
        attendance_docs = await find_all(db.attendance, {
            "employee_id": emp_id,
            "date": {"$regex": f"^{month_str}"}
        })

        late_count = sum(1 for a in attendance_docs if a.get("is_late"))
        present_count = len(attendance_docs)
        absent_count = max(0, weekdays - present_count)

        daily_rate = base_salary / weekdays if weekdays > 0 else 0
        late_deductions = 0
        if late_count > late_per_month:
            excess = late_count - late_per_month
            late_deductions = (late_deduction_pct / 100) * base_salary * excess
        absence_deductions = absent_count * daily_rate * (absence_deduction_pct / 100) * 100
        total_deductions = round(late_deductions + absence_deductions, 2)
        net_salary = max(0.0, round(base_salary - total_deductions, 2))

        payroll_doc = {
            "employee_id": emp_id,
            "employee_name": emp.get("name"),
            "department": emp.get("department"),
            "month": month, "year": year,
            "base_salary": base_salary,
            "present_days": present_count,
            "absent_days": absent_count,
            "late_count": late_count,
            "late_deductions": round(late_deductions, 2),
            "absence_deductions": round(absence_deductions, 2),
            "total_deductions": total_deductions,
            "bonus": 0,
            "net_salary": net_salary,
            "status": "generated",
            "generated_at": datetime.now(timezone.utc).isoformat()
        }
        existing = await db.payroll.find_one({"employee_id": emp_id, "month": month, "year": year})
        if existing:
            await db.payroll.update_one({"_id": existing["_id"]}, {"$set": payroll_doc})
        else:
            await db.payroll.insert_one(payroll_doc)
        generated.append(emp_id)

    return {"message": f"Payroll generated for {len(generated)} employees", "count": len(generated)}


# ===== SHIFTS =====
class ShiftCreate(BaseModel):
    name: str
    start_time: str
    end_time: str
    branch: str = ""
    days_of_week: List[str] = []
    description: str = ""


class ShiftAssignmentCreate(BaseModel):
    employee_id: str
    shift_id: str
    start_date: str
    end_date: str


@router.get("/shifts")
async def list_shifts(current_user: dict = Depends(get_current_user)):
    return await find_all(db.shifts, {}, sort=[("name", 1)])


@router.post("/shifts")
async def create_shift(data: ShiftCreate, current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ["super_admin", "hr_admin"]:
        raise HTTPException(status_code=403, detail="Permission denied")
    doc = data.model_dump()
    doc["created_at"] = datetime.now(timezone.utc).isoformat()
    doc["created_by"] = current_user.get("employee_id")
    result = await db.shifts.insert_one(doc)
    doc["id"] = str(result.inserted_id)
    doc.pop("_id", None)
    return doc


@router.delete("/shifts/{shift_id}")
async def delete_shift(shift_id: str, current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ["super_admin", "hr_admin"]:
        raise HTTPException(status_code=403, detail="Permission denied")
    await db.shifts.delete_one({"_id": ObjectId(shift_id)})
    return {"message": "Shift deleted"}


@router.get("/shift-assignments")
async def list_shift_assignments(
    employee_id: str = "",
    current_user: dict = Depends(get_current_user)
):
    query = {}
    if current_user["role"] == "employee":
        query["employee_id"] = current_user.get("employee_id")
    elif employee_id:
        query["employee_id"] = employee_id
    return await find_all(db.shift_assignments, query, sort=[("start_date", -1)])


@router.post("/shift-assignments")
async def create_shift_assignment(data: ShiftAssignmentCreate, current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ["super_admin", "hr_admin", "manager"]:
        raise HTTPException(status_code=403, detail="Permission denied")
    emp = await db.employees.find_one({"employee_id": data.employee_id})
    emp_name = emp["name"] if emp else ""
    try:
        shift = await db.shifts.find_one({"_id": ObjectId(data.shift_id)})
    except Exception:
        shift = None
    shift_name = shift.get("name", "") if shift else ""
    doc = data.model_dump()
    doc["employee_name"] = emp_name
    doc["shift_name"] = shift_name
    doc["created_at"] = datetime.now(timezone.utc).isoformat()
    result = await db.shift_assignments.insert_one(doc)
    doc["id"] = str(result.inserted_id)
    doc.pop("_id", None)
    return doc


# ===== APPRAISALS =====
class AppraisalCreate(BaseModel):
    employee_id: str
    period: str
    overall_score: float
    performance_rating: str
    goals_achieved: int = 0
    goals_total: int = 0
    strengths: str = ""
    areas_of_improvement: str = ""
    comments: str = ""


@router.get("/appraisals")
async def list_appraisals(
    employee_id: str = "",
    current_user: dict = Depends(get_current_user)
):
    query = {}
    if current_user["role"] == "employee":
        query["employee_id"] = current_user.get("employee_id")
    elif employee_id:
        query["employee_id"] = employee_id
    return await find_all(db.appraisals, query, sort=[("created_at", -1)])


@router.post("/appraisals")
async def create_appraisal(data: AppraisalCreate, current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ["super_admin", "hr_admin", "manager"]:
        raise HTTPException(status_code=403, detail="Permission denied")
    emp = await db.employees.find_one({"employee_id": data.employee_id})
    doc = data.model_dump()
    doc["employee_name"] = emp["name"] if emp else ""
    doc["reviewer_id"] = current_user.get("employee_id")
    doc["reviewer_name"] = current_user.get("name")
    doc["created_at"] = datetime.now(timezone.utc).isoformat()
    result = await db.appraisals.insert_one(doc)
    doc["id"] = str(result.inserted_id)
    doc.pop("_id", None)
    return doc
