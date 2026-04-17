# PRD — Echt Environmental HR & Operations Management System

## Original Problem Statement
Build an integrated HR & Operational Management System for Echt Environmental Service Limited.
Requirements:
- Blend HR (attendance, leave, payroll, shifts, appraisal) and Operations (clients, pipeline) modules
- JWT-based custom login with role-based access control
- Real GPS check-in with geofencing validation
- Multi-role system: super_admin, hr_admin, manager, employee, read_only

## Tech Stack
- Frontend: React.js + Tailwind CSS + Recharts + Lucide icons + Shadcn UI
- Backend: FastAPI (Python) + Motor (async MongoDB driver)
- Database: MongoDB
- Auth: Custom JWT (bcrypt hashed passwords, httpOnly cookies)

## User Roles
| Role | Description |
|------|-------------|
| super_admin | Full access including admin settings, user role management |
| hr_admin | HR modules, payroll generation, leave/finance approvals |
| manager | Attendance oversight, leave approval, shift management |
| employee | Own attendance, own leave, IT ticket submission |
| read_only | View-only access |

## Core Architecture
```
/app/
├── backend/
│   ├── server.py          # FastAPI entry, CORS, lifespan, seeding
│   ├── database.py        # MongoDB async client + helpers
│   ├── auth.py            # bcrypt, JWT, cookie helpers, get_current_user
│   └── routes/
│       ├── auth_routes.py     # /api/auth/login|logout|me|refresh
│       ├── hr_routes.py       # /api/employees|attendance|leave|payroll|shifts|appraisals
│       ├── operations_routes.py # /api/clients|conversations|pipeline
│       ├── it_routes.py       # /api/tickets
│       ├── finance_routes.py  # /api/finance/requests
│       └── admin_routes.py    # /api/branches|users|settings|notifications|reports
└── frontend/src/
    ├── App.js             # Route definitions
    ├── context/AuthContext.js
    ├── services/api.js    # Axios instance with token refresh interceptor
    └── pages/
        ├── Login.js
        ├── Dashboard.js   # Stats overview + charts
        ├── Notifications.js
        ├── Reports.js     # Attendance/Leave/Payroll analytics
        ├── hr/
        │   ├── Attendance.js  # GPS check-in with geofencing
        │   ├── Employees.js   # Employee CRUD
        │   ├── Leave.js       # Leave requests + approval
        │   ├── Payroll.js     # Payroll generation + Payslip modal
        │   ├── Shifts.js      # Shift templates + assignments
        │   └── Appraisal.js   # Performance reviews
        ├── operations/
        │   ├── Clients.js
        │   ├── Conversations.js
        │   └── Pipeline.js    # Kanban board
        ├── it/Tickets.js
        ├── finance/Requests.js
        └── admin/Settings.js  # Branches, Users, Payroll settings
```

## Key DB Collections
- `users`: email, password_hash, role, employee_id, department, is_active
- `employees`: full employee records with salary, branch, start_date
- `attendance`: employee_id, date, check_in/out times, GPS coords, geofence_status, is_late
- `branches`: name, code, latitude, longitude, geofence_radius, working hours
- `leave_requests`: employee_id, leave_type, dates, status, approver
- `payroll`: employee_id, month, year, base_salary, deductions, net_salary
- `shifts` + `shift_assignments`
- `appraisals`: employee_id, period, overall_score, performance_rating
- `clients`, `conversations`, `pipeline`
- `tickets`, `finance_requests`
- `notifications`, `settings`

## GPS Geofencing
- Uses haversine distance formula in backend
- Branches store lat/lng + radius in meters
- Attendance check-in posts user GPS coordinates
- Backend calculates distance from branch, marks is_within_geofence
- Late threshold per branch configurable (default: 15 min after start time)

## Seeded Data
- 3 branches: HQ (KL), PJ Branch, Shah Alam Branch
- 10 employees across Finance, HR, IT, Operations
- 4 login accounts: admin, hr.admin, manager, employee
- Sample: tickets, leave requests, pipeline deals, finance requests, clients

---

## What Has Been Implemented (as of Feb 2026)

### ✅ Phase 1: Foundation
- [x] FastAPI backend with async MongoDB (Motor)
- [x] Custom JWT auth (bcrypt + httpOnly cookies + refresh)
- [x] Brute-force protection (5 attempts per IP/email)
- [x] Admin seeding on startup

### ✅ Phase 2: HR Module
- [x] Employee management (CRUD with department/branch/salary)
- [x] GPS Attendance with geofencing validation
- [x] Leave management with approval workflow
- [x] Payroll generation with deduction calculation + Payslip view
- [x] Shift scheduling (templates + assignments)
- [x] Performance appraisal

### ✅ Phase 3: Operations Module
- [x] Client management (CRUD)
- [x] Conversation log per client
- [x] Sales pipeline (Kanban board view)

### ✅ Phase 4: Support Modules
- [x] IT ticketing system
- [x] Finance request approvals
- [x] Notifications center
- [x] Reports & Analytics (Attendance/Leave/Payroll with Recharts)
- [x] Admin Settings (Branches, Users, Payroll settings)
- [x] Dashboard with KPIs and attendance trend chart

---

## P0 Backlog (Next Priority)
- [ ] Mobile-responsive testing (attendance check-in on mobile)
- [ ] Leave balance tracking per employee (Annual: 14d, Sick: 14d)
- [x] Net salary capped at 0 (can't be negative) — fixed Feb 2026

## P1 Backlog
- [ ] Export to CSV/PDF (payroll reports)
- [ ] Email notifications for leave approval
- [ ] Employee self-service portal (profile update)

## P2 / Future
- [ ] Advanced geofencing analytics
- [ ] OT (overtime) claims submission
- [ ] Bulk payroll actions
- [ ] Multi-language support (BM/EN)
