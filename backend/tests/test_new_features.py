"""Tests for new features: Leave Balance API, Payroll"""
import pytest
import requests
import os

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')


def get_session(email, password):
    session = requests.Session()
    r = session.post(f"{BASE_URL}/api/auth/login", json={"email": email, "password": password})
    if r.status_code == 200:
        return session
    print(f"Login failed for {email}: {r.status_code} {r.text}")
    return None


class TestLeaveBalanceAPI:
    """Leave balance endpoint tests"""

    def test_leave_balance_employee_own(self):
        """Employee gets own leave balance dict with balances array"""
        session = get_session("employee@echt.com", "Test@2024!")
        assert session, "Login failed for employee"
        r = session.get(f"{BASE_URL}/api/leave/balance?year=2026")
        assert r.status_code == 200, f"Expected 200, got {r.status_code}: {r.text}"
        data = r.json()
        assert isinstance(data, dict), f"Expected dict for employee, got {type(data)}"
        assert "balances" in data
        assert len(data["balances"]) > 0
        types = {b["type"] for b in data["balances"]}
        for t in ["annual", "sick", "emergency", "personal", "wfh"]:
            assert t in types, f"Missing leave type: {t}"
        print(f"✓ Employee leave balance OK: {len(data['balances'])} types")

    def test_leave_balance_employee_with_emp_id(self):
        """Employee with employee_id param still returns own balance"""
        session = get_session("employee@echt.com", "Test@2024!")
        assert session
        r = session.get(f"{BASE_URL}/api/leave/balance?year=2026&employee_id=EMP-004")
        assert r.status_code == 200
        data = r.json()
        assert isinstance(data, dict)
        assert "balances" in data
        print(f"✓ Employee balance with emp_id: {data.get('employee_id')}")

    def test_leave_balance_admin_all_employees(self):
        """Admin without employee_id param gets list of all employees"""
        session = get_session("admin@echt.com", "Admin@2024!")
        assert session, "Login failed for admin"
        r = session.get(f"{BASE_URL}/api/leave/balance?year=2026")
        assert r.status_code == 200, f"Expected 200, got {r.status_code}: {r.text}"
        data = r.json()
        assert isinstance(data, list), f"Expected list for admin, got {type(data)}"
        assert len(data) > 0
        for emp in data:
            assert "employee_id" in emp
            assert "balances" in emp
        print(f"✓ Admin all employees balance: {len(data)} employees")

    def test_leave_balance_admin_specific_employee(self):
        """Admin with employee_id param gets specific employee balance dict"""
        session = get_session("hr.admin@echt.com", "Test@2024!")
        assert session, "Login failed for hr.admin"
        r = session.get(f"{BASE_URL}/api/leave/balance?year=2026&employee_id=EMP-004")
        assert r.status_code == 200
        data = r.json()
        assert isinstance(data, dict), f"Expected dict for admin+emp_id, got {type(data)}"
        assert data.get("employee_id") == "EMP-004"
        assert "balances" in data
        print(f"✓ Admin specific employee balance: {data.get('employee_id')}")

    def test_leave_balance_unauthenticated(self):
        """Unauthenticated request should return 401"""
        r = requests.get(f"{BASE_URL}/api/leave/balance?year=2026")
        assert r.status_code == 401, f"Expected 401, got {r.status_code}"
        print("✓ Unauthenticated returns 401")

    def test_leave_balance_correct_allocations(self):
        """Check leave allocations match: Annual=14, Sick=14, Emergency=3, Personal=3, WFH=30"""
        session = get_session("employee@echt.com", "Test@2024!")
        assert session
        r = session.get(f"{BASE_URL}/api/leave/balance?year=2026")
        assert r.status_code == 200
        data = r.json()
        balances = {b["type"]: b for b in data["balances"]}
        assert balances["annual"]["allocated"] == 14
        assert balances["sick"]["allocated"] == 14
        assert balances["emergency"]["allocated"] == 3
        assert balances["personal"]["allocated"] == 3
        assert balances["wfh"]["allocated"] == 30
        print("✓ All leave allocations correct")

    def test_leave_balance_hr_admin_list(self):
        """HR admin without emp_id gets list of all employees"""
        session = get_session("hr.admin@echt.com", "Test@2024!")
        assert session
        r = session.get(f"{BASE_URL}/api/leave/balance?year=2026")
        assert r.status_code == 200
        data = r.json()
        assert isinstance(data, list), f"HR admin without emp_id should get list, got {type(data)}"
        print(f"✓ HR admin gets list: {len(data)} employees")


class TestPayrollEndpoints:
    """Payroll API tests"""

    def test_payroll_get_existing_data(self):
        """GET payroll for Mar 2026 should return existing records"""
        session = get_session("admin@echt.com", "Admin@2024!")
        assert session
        r = session.get(f"{BASE_URL}/api/payroll?month=3&year=2026")
        assert r.status_code == 200
        data = r.json()
        assert isinstance(data, list)
        print(f"✓ Payroll records for Mar 2026: {len(data)}")
        if data:
            p = data[0]
            assert "employee_id" in p
            assert "net_salary" in p
            assert "base_salary" in p


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
