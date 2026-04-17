"""
Backend API tests for Echt HR & Operations System
Tests: auth, dashboard, HR, operations, IT, finance, admin, notifications, reports
"""
import pytest
import requests
import os

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "").rstrip("/")

ADMIN_CREDS = {"email": "admin@echt.com", "password": "Admin@2024!"}
HR_CREDS = {"email": "hr.admin@echt.com", "password": "Test@2024!"}
EMPLOYEE_CREDS = {"email": "employee@echt.com", "password": "Test@2024!"}


@pytest.fixture(scope="module")
def admin_session():
    session = requests.Session()
    r = session.post(f"{BASE_URL}/api/auth/login", json=ADMIN_CREDS)
    assert r.status_code == 200, f"Admin login failed: {r.text}"
    return session


@pytest.fixture(scope="module")
def employee_session():
    session = requests.Session()
    r = session.post(f"{BASE_URL}/api/auth/login", json=EMPLOYEE_CREDS)
    assert r.status_code == 200, f"Employee login failed: {r.text}"
    return session


# ===== AUTH =====
class TestAuth:
    def test_login_admin(self):
        r = requests.post(f"{BASE_URL}/api/auth/login", json=ADMIN_CREDS)
        assert r.status_code == 200
        data = r.json()
        assert "email" in data or "user" in data
        role = data.get("role") or data.get("user", {}).get("role")
        assert role == "super_admin"

    def test_login_invalid(self):
        r = requests.post(f"{BASE_URL}/api/auth/login", json={"email": "wrong@x.com", "password": "bad"})
        assert r.status_code in [401, 400]

    def test_get_me(self, admin_session):
        r = admin_session.get(f"{BASE_URL}/api/auth/me")
        assert r.status_code == 200
        data = r.json()
        assert data["email"] == "admin@echt.com"

    def test_logout(self):
        session = requests.Session()
        session.post(f"{BASE_URL}/api/auth/login", json=ADMIN_CREDS)
        r = session.post(f"{BASE_URL}/api/auth/logout")
        assert r.status_code == 200


# ===== DASHBOARD =====
class TestDashboard:
    def test_summary(self, admin_session):
        r = admin_session.get(f"{BASE_URL}/api/reports/summary")
        assert r.status_code == 200
        data = r.json()
        assert "total_employees" in data
        assert "present_today" in data
        assert "open_tickets" in data


# ===== HR =====
class TestHR:
    def test_list_employees(self, admin_session):
        r = admin_session.get(f"{BASE_URL}/api/employees")
        assert r.status_code == 200
        data = r.json()
        assert isinstance(data, list)
        assert len(data) >= 5

    def test_list_attendance(self, admin_session):
        r = admin_session.get(f"{BASE_URL}/api/attendance")
        assert r.status_code == 200

    def test_list_leave_requests(self, admin_session):
        r = admin_session.get(f"{BASE_URL}/api/leave")
        assert r.status_code == 200

    def test_list_shifts(self, admin_session):
        r = admin_session.get(f"{BASE_URL}/api/shifts")
        assert r.status_code == 200

    def test_list_appraisals(self, admin_session):
        r = admin_session.get(f"{BASE_URL}/api/appraisals")
        assert r.status_code == 200

    def test_list_payroll(self, admin_session):
        r = admin_session.get(f"{BASE_URL}/api/payroll")
        assert r.status_code == 200


# ===== OPERATIONS =====
class TestOperations:
    def test_list_clients(self, admin_session):
        r = admin_session.get(f"{BASE_URL}/api/clients")
        assert r.status_code == 200
        data = r.json()
        assert isinstance(data, list)

    def test_list_conversations(self, admin_session):
        r = admin_session.get(f"{BASE_URL}/api/conversations")
        assert r.status_code == 200

    def test_list_pipeline(self, admin_session):
        r = admin_session.get(f"{BASE_URL}/api/pipeline")
        assert r.status_code == 200


# ===== IT =====
class TestIT:
    def test_list_tickets(self, admin_session):
        r = admin_session.get(f"{BASE_URL}/api/tickets")
        assert r.status_code == 200
        data = r.json()
        assert isinstance(data, list)
        assert len(data) >= 1


# ===== FINANCE =====
class TestFinance:
    def test_list_finance_requests(self, admin_session):
        r = admin_session.get(f"{BASE_URL}/api/finance/requests")
        assert r.status_code == 200


# ===== ADMIN =====
class TestAdmin:
    def test_list_branches(self, admin_session):
        r = admin_session.get(f"{BASE_URL}/api/branches")
        assert r.status_code == 200
        data = r.json()
        assert isinstance(data, list)
        assert len(data) >= 3

    def test_list_users(self, admin_session):
        r = admin_session.get(f"{BASE_URL}/api/users")
        assert r.status_code == 200
        data = r.json()
        assert isinstance(data, list)
        assert len(data) >= 4

    def test_get_payroll_settings(self, admin_session):
        r = admin_session.get(f"{BASE_URL}/api/settings/payroll")
        assert r.status_code == 200

    def test_update_payroll_settings(self, admin_session):
        r = admin_session.put(f"{BASE_URL}/api/settings/payroll", json={
            "epf_employee_rate": 11,
            "epf_employer_rate": 13,
            "socso_rate": 0.5
        })
        assert r.status_code == 200


# ===== NOTIFICATIONS =====
class TestNotifications:
    def test_list_notifications(self, admin_session):
        r = admin_session.get(f"{BASE_URL}/api/notifications")
        assert r.status_code == 200
        data = r.json()
        assert isinstance(data, list)


# ===== REPORTS =====
class TestReports:
    def test_attendance_report(self, admin_session):
        r = admin_session.get(f"{BASE_URL}/api/reports/attendance")
        assert r.status_code == 200

    def test_leave_report(self, admin_session):
        r = admin_session.get(f"{BASE_URL}/api/reports/leave")
        assert r.status_code == 200
        data = r.json()
        assert "records" in data

    def test_payroll_report(self, admin_session):
        r = admin_session.get(f"{BASE_URL}/api/reports/payroll")
        assert r.status_code == 200
        data = r.json()
        assert "records" in data
