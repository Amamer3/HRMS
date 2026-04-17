from dotenv import load_dotenv
load_dotenv()

from fastapi import FastAPI
from starlette.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
import os
import logging
from datetime import datetime, timezone

from database import client, db
from auth import hash_password, verify_password
from routes.auth_routes import router as auth_router
from routes.hr_routes import router as hr_router
from routes.operations_routes import router as ops_router
from routes.it_routes import router as it_router
from routes.finance_routes import router as finance_router
from routes.admin_routes import router as admin_router

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


async def create_indexes():
    await db.users.create_index("email", unique=True)
    await db.login_attempts.create_index("identifier")
    await db.attendance.create_index([("employee_id", 1), ("date", -1)])
    await db.leave_requests.create_index([("employee_id", 1)])
    await db.tickets.create_index([("status", 1)])
    await db.finance_requests.create_index([("status", 1)])


async def seed_admin():
    admin_email = os.environ.get("ADMIN_EMAIL", "admin@echt.com")
    admin_password = os.environ.get("ADMIN_PASSWORD", "Admin@2024!")
    existing = await db.users.find_one({"email": admin_email})
    if not existing:
        await db.users.insert_one({
            "email": admin_email,
            "password_hash": hash_password(admin_password),
            "name": "System Admin",
            "role": "super_admin",
            "department": "IT",
            "employee_id": "EMP-001",
            "phone": "+60123456789",
            "branch_id": None,
            "is_active": True,
            "position": "System Administrator",
            "created_at": datetime.now(timezone.utc).isoformat()
        })
        logger.info("Admin user created")
    elif not verify_password(admin_password, existing.get("password_hash", "")):
        await db.users.update_one(
            {"email": admin_email},
            {"$set": {"password_hash": hash_password(admin_password)}}
        )


async def seed_initial_data():
    now = datetime.now(timezone.utc).isoformat()
    user_count = await db.users.count_documents({})
    if user_count <= 1:
        default_pw = hash_password("Test@2024!")
        test_users = [
            {"email": "hr.admin@echt.com", "name": "Sarah Johnson", "role": "hr_admin",
             "department": "Human Resources", "employee_id": "EMP-002", "phone": "+60198765432",
             "position": "HR Manager", "is_active": True, "branch_id": None},
            {"email": "manager@echt.com", "name": "Michael Tan", "role": "manager",
             "department": "Operations", "employee_id": "EMP-003", "phone": "+60121234567",
             "position": "Operations Manager", "is_active": True, "branch_id": None},
            {"email": "employee@echt.com", "name": "Ahmad Rahman", "role": "employee",
             "department": "Operations", "employee_id": "EMP-004", "phone": "+60127654321",
             "position": "Field Officer", "is_active": True, "branch_id": None},
            {"email": "readonly@echt.com", "name": "Read Only User", "role": "read_only",
             "department": "Management", "employee_id": "EMP-RO", "phone": "+60199999999",
             "position": "Executive", "is_active": True, "branch_id": None},
        ]
        for u in test_users:
            u["password_hash"] = default_pw
            u["created_at"] = now
        try:
            await db.users.insert_many(test_users)
        except Exception as e:
            logger.warning(f"Test users seed: {e}")

    if await db.branches.count_documents({}) == 0:
        await db.branches.insert_many([
            {"name": "Headquarters", "code": "HQ", "city": "Kuala Lumpur",
             "address": "Level 12, Menara DBKL, Jalan Raja Laut, 50350 KL",
             "latitude": 3.1516, "longitude": 101.6942, "geofence_radius": 500,
             "working_hours_start": "08:00", "working_hours_end": "17:00",
             "late_threshold_minutes": 15, "created_at": now},
            {"name": "Petaling Jaya Branch", "code": "PJ", "city": "Petaling Jaya",
             "address": "Suite 8, The Curve, Mutiara Damansara, 47810 PJ",
             "latitude": 3.1567, "longitude": 101.6138, "geofence_radius": 300,
             "working_hours_start": "08:00", "working_hours_end": "17:00",
             "late_threshold_minutes": 15, "created_at": now},
            {"name": "Shah Alam Branch", "code": "SA", "city": "Shah Alam",
             "address": "Plaza Masalam, Jalan Tengku Ampuan Zabedah, 40150 SA",
             "latitude": 3.0738, "longitude": 101.5183, "geofence_radius": 300,
             "working_hours_start": "08:00", "working_hours_end": "17:00",
             "late_threshold_minutes": 15, "created_at": now},
        ])
        logger.info("Branches seeded")

    if await db.employees.count_documents({}) == 0:
        await db.employees.insert_many([
            {"employee_id": "EMP-001", "name": "System Admin", "email": "admin@echt.com",
             "phone": "+60123456789", "department": "IT", "branch": "Headquarters",
             "position": "System Administrator", "employment_type": "full_time",
             "start_date": "2020-01-15", "base_salary": 8000, "status": "active",
             "gender": "Male", "ic_number": "880115-14-5678", "created_at": now},
            {"employee_id": "EMP-002", "name": "Sarah Johnson", "email": "hr.admin@echt.com",
             "phone": "+60198765432", "department": "Human Resources", "branch": "Headquarters",
             "position": "HR Manager", "employment_type": "full_time",
             "start_date": "2019-03-01", "base_salary": 9500, "status": "active",
             "gender": "Female", "ic_number": "870301-10-1234", "created_at": now},
            {"employee_id": "EMP-003", "name": "Michael Tan", "email": "manager@echt.com",
             "phone": "+60121234567", "department": "Operations", "branch": "Petaling Jaya Branch",
             "position": "Operations Manager", "employment_type": "full_time",
             "start_date": "2018-07-20", "base_salary": 10000, "status": "active",
             "gender": "Male", "ic_number": "850720-56-7890", "created_at": now},
            {"employee_id": "EMP-004", "name": "Ahmad Rahman", "email": "employee@echt.com",
             "phone": "+60127654321", "department": "Operations", "branch": "Petaling Jaya Branch",
             "position": "Field Officer", "employment_type": "full_time",
             "start_date": "2021-02-01", "base_salary": 4500, "status": "active",
             "gender": "Male", "ic_number": "920201-02-3456", "created_at": now},
            {"employee_id": "EMP-005", "name": "Priya Kumar", "email": "priya.kumar@echt.com",
             "phone": "+60133456789", "department": "Finance", "branch": "Headquarters",
             "position": "Finance Executive", "employment_type": "full_time",
             "start_date": "2022-04-15", "base_salary": 5500, "status": "active",
             "gender": "Female", "ic_number": "940415-10-5678", "created_at": now},
            {"employee_id": "EMP-006", "name": "Wong Siew Lin", "email": "siewlin@echt.com",
             "phone": "+60144567890", "department": "IT", "branch": "Shah Alam Branch",
             "position": "IT Support Specialist", "employment_type": "full_time",
             "start_date": "2021-11-01", "base_salary": 5000, "status": "active",
             "gender": "Female", "ic_number": "951101-14-2345", "created_at": now},
            {"employee_id": "EMP-007", "name": "Razif Hakim", "email": "razif@echt.com",
             "phone": "+60155678901", "department": "Operations", "branch": "Shah Alam Branch",
             "position": "Environmental Consultant", "employment_type": "full_time",
             "start_date": "2020-08-15", "base_salary": 6500, "status": "active",
             "gender": "Male", "ic_number": "900815-10-6789", "created_at": now},
            {"employee_id": "EMP-008", "name": "Linda Chong", "email": "linda@echt.com",
             "phone": "+60166789012", "department": "Human Resources", "branch": "Headquarters",
             "position": "HR Executive", "employment_type": "full_time",
             "start_date": "2023-01-10", "base_salary": 4000, "status": "active",
             "gender": "Female", "ic_number": "980110-14-7890", "created_at": now},
            {"employee_id": "EMP-009", "name": "Hassan Abdullah", "email": "hassan@echt.com",
             "phone": "+60177890123", "department": "Finance", "branch": "Petaling Jaya Branch",
             "position": "Accounts Officer", "employment_type": "full_time",
             "start_date": "2022-06-20", "base_salary": 4200, "status": "active",
             "gender": "Male", "ic_number": "960620-56-8901", "created_at": now},
            {"employee_id": "EMP-010", "name": "Aisha Mohd", "email": "aisha@echt.com",
             "phone": "+60188901234", "department": "Operations", "branch": "Headquarters",
             "position": "Environmental Inspector", "employment_type": "contract",
             "start_date": "2023-05-01", "base_salary": 3800, "status": "active",
             "gender": "Female", "ic_number": "970501-10-9012", "created_at": now},
        ])
        logger.info("Employees seeded")

    if await db.tickets.count_documents({}) == 0:
        await db.tickets.insert_many([
            {"ticket_number": "TKT-0001", "title": "Email configuration issue",
             "description": "Unable to send emails via Outlook. Getting authentication errors.",
             "category": "Email", "priority": "high", "status": "open",
             "assigned_to": "EMP-006", "created_by": "EMP-003", "created_by_name": "Michael Tan",
             "tags": ["email", "outlook"], "resolution": None, "created_at": now, "updated_at": now},
            {"ticket_number": "TKT-0002", "title": "Laptop keyboard not working",
             "description": "Keys A, S, D are not responding on the keyboard.",
             "category": "Hardware", "priority": "medium", "status": "in_progress",
             "assigned_to": "EMP-006", "created_by": "EMP-005", "created_by_name": "Priya Kumar",
             "tags": ["hardware", "keyboard"], "resolution": None, "created_at": now, "updated_at": now},
            {"ticket_number": "TKT-0003", "title": "VPN connection failing",
             "description": "Cannot connect to VPN from home. Error: Connection timed out.",
             "category": "Network", "priority": "high", "status": "resolved",
             "assigned_to": "EMP-006", "created_by": "EMP-007", "created_by_name": "Razif Hakim",
             "tags": ["vpn", "network"], "resolution": "Updated VPN client to latest version.",
             "created_at": now, "updated_at": now},
            {"ticket_number": "TKT-0004", "title": "Software license renewal needed",
             "description": "AutoCAD license expiring next week. Please renew.",
             "category": "Software", "priority": "medium", "status": "open",
             "assigned_to": None, "created_by": "EMP-007", "created_by_name": "Razif Hakim",
             "tags": ["license", "software"], "resolution": None, "created_at": now, "updated_at": now},
            {"ticket_number": "TKT-0005", "title": "Printer paper jam on floor 3",
             "description": "Shared printer paper jam cannot be cleared.",
             "category": "Hardware", "priority": "low", "status": "closed",
             "assigned_to": "EMP-001", "created_by": "EMP-008", "created_by_name": "Linda Chong",
             "tags": ["printer"], "resolution": "Paper jam cleared. Printer operational.",
             "created_at": now, "updated_at": now},
        ])
        logger.info("Tickets seeded")

    if await db.clients.count_documents({}) == 0:
        await db.clients.insert_many([
            {"name": "Dato Ahmad Zahid", "company": "Green Earth Industries Sdn Bhd",
             "email": "az@greenearth.com", "phone": "+60123987654", "industry": "Manufacturing",
             "status": "active", "assigned_to": "EMP-003",
             "notes": "Key client for environmental compliance consulting", "created_at": now},
            {"name": "Jennifer Lim", "company": "Sunrise Properties Bhd",
             "email": "jennifer@sunriseprop.com", "phone": "+60198765431", "industry": "Real Estate",
             "status": "active", "assigned_to": "EMP-007",
             "notes": "Interested in EIA services", "created_at": now},
            {"name": "Rajesh Naidu", "company": "Petronas Technical Services",
             "email": "r.naidu@petronas.com", "phone": "+60177654321", "industry": "Oil & Gas",
             "status": "prospect", "assigned_to": "EMP-003",
             "notes": "Needs water treatment consultation", "created_at": now},
            {"name": "Fatimah Zahra", "company": "Selangor State Government",
             "email": "fatimah@selangor.gov.my", "phone": "+60142345678", "industry": "Government",
             "status": "active", "assigned_to": "EMP-007",
             "notes": "State environmental monitoring contract", "created_at": now},
            {"name": "David Wong", "company": "WR Industries Sdn Bhd",
             "email": "david@wrindustries.com", "phone": "+60163456789", "industry": "Construction",
             "status": "inactive", "assigned_to": "EMP-003",
             "notes": "Project completed", "created_at": now},
        ])
        logger.info("Clients seeded")

    if await db.pipeline.count_documents({}) == 0:
        await db.pipeline.insert_many([
            {"client_name": "Green Earth Industries", "title": "Annual Environmental Compliance Audit",
             "stage": "proposal", "deal_value": 150000, "probability": 70,
             "expected_close": "2025-03-31", "assigned_to": "EMP-003",
             "notes": "Proposal submitted", "created_at": now},
            {"client_name": "Petronas Technical Services", "title": "Water Treatment Assessment",
             "stage": "discovery", "deal_value": 280000, "probability": 40,
             "expected_close": "2025-04-15", "assigned_to": "EMP-003",
             "notes": "Initial discovery calls done", "created_at": now},
            {"client_name": "Selangor State Government", "title": "3-Year Environmental Monitoring",
             "stage": "negotiation", "deal_value": 850000, "probability": 85,
             "expected_close": "2025-02-28", "assigned_to": "EMP-007",
             "notes": "Contract terms under review", "created_at": now},
            {"client_name": "Sunrise Properties", "title": "EIA for Residential Development",
             "stage": "closed_won", "deal_value": 75000, "probability": 100,
             "expected_close": "2025-01-15", "assigned_to": "EMP-007",
             "notes": "Contract signed", "created_at": now},
            {"client_name": "WR Industries", "title": "Industrial Waste Management",
             "stage": "closed_lost", "deal_value": 45000, "probability": 0,
             "expected_close": "2024-12-31", "assigned_to": "EMP-003",
             "notes": "Lost to competitor", "created_at": now},
        ])
        logger.info("Pipeline seeded")

    if await db.finance_requests.count_documents({}) == 0:
        await db.finance_requests.insert_many([
            {"request_number": "FIN-0001", "title": "Office supplies purchase",
             "description": "Q1 2025 office supplies", "category": "office_supplies",
             "amount": 1850.00, "currency": "MYR", "status": "approved",
             "created_by": "EMP-008", "created_by_name": "Linda Chong",
             "approver_name": "Sarah Johnson", "created_at": now, "approved_at": now},
            {"request_number": "FIN-0002", "title": "Field equipment maintenance",
             "description": "Annual maintenance for testing equipment",
             "category": "equipment", "amount": 12500.00, "currency": "MYR",
             "status": "pending", "created_by": "EMP-007",
             "created_by_name": "Razif Hakim", "created_at": now},
            {"request_number": "FIN-0003", "title": "Training - ISO 14001",
             "description": "ISO 14001 training for 5 staff members",
             "category": "training", "amount": 8750.00, "currency": "MYR",
             "status": "approved", "created_by": "EMP-002",
             "created_by_name": "Sarah Johnson", "approver_name": "System Admin",
             "created_at": now, "approved_at": now},
            {"request_number": "FIN-0004", "title": "Business travel - Selangor project",
             "description": "Travel and accommodation for site visits",
             "category": "travel", "amount": 3200.00, "currency": "MYR",
             "status": "pending", "created_by": "EMP-007",
             "created_by_name": "Razif Hakim", "created_at": now},
        ])
        logger.info("Finance requests seeded")

    if await db.leave_requests.count_documents({}) == 0:
        await db.leave_requests.insert_many([
            {"employee_id": "EMP-004", "employee_name": "Ahmad Rahman",
             "leave_type": "annual", "start_date": "2025-02-17", "end_date": "2025-02-21",
             "days": 5, "reason": "Family vacation", "status": "approved",
             "approver_name": "Michael Tan", "approved_at": now, "created_at": now},
            {"employee_id": "EMP-005", "employee_name": "Priya Kumar",
             "leave_type": "sick", "start_date": "2025-02-10", "end_date": "2025-02-11",
             "days": 2, "reason": "Flu and fever", "status": "approved",
             "approver_name": "Sarah Johnson", "approved_at": now, "created_at": now},
            {"employee_id": "EMP-007", "employee_name": "Razif Hakim",
             "leave_type": "wfh", "start_date": "2025-02-13", "end_date": "2025-02-13",
             "days": 1, "reason": "Site report preparation", "status": "pending",
             "approver_id": None, "created_at": now},
            {"employee_id": "EMP-009", "employee_name": "Hassan Abdullah",
             "leave_type": "annual", "start_date": "2025-03-03", "end_date": "2025-03-07",
             "days": 5, "reason": "Personal travel", "status": "pending",
             "approver_id": None, "created_at": now},
        ])
        logger.info("Leave requests seeded")

    if await db.settings.count_documents({"type": "payroll"}) == 0:
        await db.settings.insert_one({
            "type": "payroll",
            "late_threshold_per_month": 3,
            "late_deduction_percentage": 0.5,
            "absence_deduction_percentage": 4.0,
            "overtime_rate_multiplier": 1.5,
            "updated_at": now
        })
        logger.info("Payroll settings seeded")

    if await db.shifts.count_documents({}) == 0:
        await db.shifts.insert_many([
            {"name": "Morning Shift", "start_time": "08:00", "end_time": "17:00",
             "branch": "All", "days_of_week": ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
             "description": "Standard office hours", "created_at": now},
            {"name": "Field Shift A", "start_time": "07:00", "end_time": "16:00",
             "branch": "Petaling Jaya Branch",
             "days_of_week": ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
             "description": "Field operations morning shift", "created_at": now},
            {"name": "Evening Shift", "start_time": "14:00", "end_time": "23:00",
             "branch": "Shah Alam Branch",
             "days_of_week": ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
             "description": "Evening operations", "created_at": now},
        ])
        logger.info("Shifts seeded")


@asynccontextmanager
async def lifespan(app: FastAPI):
    await create_indexes()
    await seed_admin()
    await seed_initial_data()
    yield
    client.close()


app = FastAPI(lifespan=lifespan)

cors_origins = [o.strip() for o in os.environ.get('CORS_ORIGINS', 'http://localhost:3000').split(',')]
app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(hr_router)
app.include_router(ops_router)
app.include_router(it_router)
app.include_router(finance_router)
app.include_router(admin_router)
