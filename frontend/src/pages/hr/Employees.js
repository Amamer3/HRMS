import { useEffect, useState } from "react";
import { Plus, Search, Edit2, Trash2, X, User } from "lucide-react";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";

const DEPTS = ["Human Resources", "Operations", "IT", "Finance", "Field Services"];
const EMPLOYMENT_TYPES = ["full_time", "part_time", "contract", "intern"];
const STATUS_BADGE = {
  active: "bg-emerald-100 text-emerald-700",
  inactive: "bg-gray-100 text-gray-600",
  suspended: "bg-red-100 text-red-700",
};

function Modal({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-5 border-b border-gray-100">
          <h2 className="text-base font-semibold text-gray-900">{title}</h2>
          <button onClick={onClose} className="p-1 rounded hover:bg-gray-100 text-gray-400 hover:text-gray-600">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export default function Employees() {
  const { user } = useAuth();
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [dept, setDept] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editEmp, setEditEmp] = useState(null);
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const canEdit = ["super_admin", "hr_admin"].includes(user?.role);

  useEffect(() => { loadEmployees(); }, [search, dept]);

  const loadEmployees = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      if (dept) params.set("department", dept);
      const { data } = await api.get(`/employees?${params}`);
      setEmployees(data);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const openAdd = () => {
    setEditEmp(null);
    setForm({ employment_type: "full_time", status: "active", gender: "Male" });
    setError("");
    setShowModal(true);
  };

  const openEdit = (emp) => {
    setEditEmp(emp);
    setForm({ ...emp });
    setError("");
    setShowModal(true);
  };

  const handleSave = async () => {
    setSaving(true);
    setError("");
    try {
      if (editEmp) {
        await api.put(`/employees/${editEmp.id}`, form);
      } else {
        await api.post("/employees", form);
      }
      setShowModal(false);
      await loadEmployees();
    } catch (e) {
      setError(e.response?.data?.detail || "Save failed");
    } finally { setSaving(false); }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this employee?")) return;
    try {
      await api.delete(`/employees/${id}`);
      await loadEmployees();
    } catch (e) {
      alert(e.response?.data?.detail || "Delete failed");
    }
  };

  const Field = ({ label, name, type = "text", options, required }) => (
    <div>
      <label className="block text-xs font-medium text-gray-600 mb-1">{label}{required && " *"}</label>
      {options ? (
        <select value={form[name] || ""} onChange={(e) => setForm({ ...form, [name]: e.target.value })}
          className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500">
          <option value="">Select {label}</option>
          {options.map(o => <option key={o} value={o}>{o}</option>)}
        </select>
      ) : (
        <input type={type} value={form[name] || ""} onChange={(e) => setForm({ ...form, [name]: e.target.value })}
          className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
      )}
    </div>
  );

  return (
    <div className="space-y-5" data-testid="employees-page">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Employees</h1>
          <p className="text-gray-500 text-sm">{employees.length} employees</p>
        </div>
        {canEdit && (
          <button onClick={openAdd} data-testid="add-employee-btn"
            className="flex items-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors">
            <Plus className="w-4 h-4" />Add Employee
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name, email, ID..."
            data-testid="employee-search-input"
            className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
        </div>
        <select value={dept} onChange={(e) => setDept(e.target.value)} data-testid="dept-filter"
          className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500">
          <option value="">All Departments</option>
          {DEPTS.map(d => <option key={d}>{d}</option>)}
        </select>
      </div>

      {/* Table */}
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <div className="w-6 h-6 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : employees.length === 0 ? (
          <div className="text-center py-16 text-gray-400">
            <User className="w-8 h-8 mx-auto mb-2 opacity-30" />
            <p className="text-sm">No employees found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm" data-testid="employees-table">
              <thead className="border-b border-gray-100 bg-gray-50">
                <tr>
                  {["ID", "Name", "Department", "Branch", "Position", "Type", "Salary", "Status", ...(canEdit ? ["Actions"] : [])].map(h => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {employees.map((emp) => (
                  <tr key={emp.id} className="border-b border-gray-50 hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3 font-medium text-gray-700">{emp.employee_id}</td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-gray-900">{emp.name}</p>
                      <p className="text-xs text-gray-400">{emp.email}</p>
                    </td>
                    <td className="px-4 py-3 text-gray-600">{emp.department}</td>
                    <td className="px-4 py-3 text-gray-600">{emp.branch}</td>
                    <td className="px-4 py-3 text-gray-600">{emp.position}</td>
                    <td className="px-4 py-3 text-gray-600 capitalize">{emp.employment_type?.replace(/_/g, " ")}</td>
                    <td className="px-4 py-3 text-gray-700">RM {(emp.base_salary || 0).toLocaleString()}</td>
                    <td className="px-4 py-3">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_BADGE[emp.status] || "bg-gray-100 text-gray-600"}`}>
                        {emp.status}
                      </span>
                    </td>
                    {canEdit && (
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1">
                          <button onClick={() => openEdit(emp)} data-testid={`edit-emp-${emp.id}`}
                            className="p-1.5 rounded hover:bg-blue-50 text-gray-400 hover:text-blue-600 transition-colors">
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button onClick={() => handleDelete(emp.id)} data-testid={`delete-emp-${emp.id}`}
                            className="p-1.5 rounded hover:bg-red-50 text-gray-400 hover:text-red-600 transition-colors">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal */}
      {showModal && (
        <Modal title={editEmp ? "Edit Employee" : "Add New Employee"} onClose={() => setShowModal(false)}>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Employee ID" name="employee_id" required />
            <Field label="Full Name" name="name" required />
            <Field label="Email" name="email" type="email" required />
            <Field label="Phone" name="phone" />
            <Field label="Department" name="department" options={DEPTS} />
            <Field label="Branch" name="branch" />
            <Field label="Position" name="position" />
            <Field label="Employment Type" name="employment_type" options={EMPLOYMENT_TYPES} />
            <Field label="Start Date" name="start_date" type="date" />
            <Field label="Base Salary (MYR)" name="base_salary" type="number" />
            <Field label="Gender" name="gender" options={["Male", "Female"]} />
            <Field label="IC Number" name="ic_number" />
          </div>
          {error && <p className="mt-3 text-sm text-red-600 bg-red-50 rounded p-2">{error}</p>}
          <div className="flex gap-3 mt-5">
            <button onClick={() => setShowModal(false)}
              className="flex-1 border border-gray-300 text-gray-700 px-4 py-2 rounded-lg text-sm font-medium hover:bg-gray-50 transition-colors">
              Cancel
            </button>
            <button onClick={handleSave} disabled={saving} data-testid="save-employee-btn"
              className="flex-1 bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50">
              {saving ? "Saving..." : "Save Employee"}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
