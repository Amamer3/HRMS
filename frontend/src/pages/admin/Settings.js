import { useEffect, useState } from "react";
import { Plus, Edit2, Trash2, X, MapPin, Users, Settings as SettingsIcon, DollarSign } from "lucide-react";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";

const TABS = [
  { key: "branches", label: "Branches", icon: MapPin },
  { key: "users", label: "Users", icon: Users },
  { key: "payroll", label: "Payroll Settings", icon: DollarSign },
];

const ROLES = ["super_admin", "hr_admin", "manager", "employee", "read_only"];
const ROLE_BADGE = {
  super_admin: "bg-red-100 text-red-700",
  hr_admin: "bg-purple-100 text-purple-700",
  manager: "bg-blue-100 text-blue-700",
  employee: "bg-emerald-100 text-emerald-700",
  read_only: "bg-gray-100 text-gray-600",
};

export default function Settings() {
  const { user } = useAuth();
  const [tab, setTab] = useState("branches");
  const isSuperAdmin = user?.role === "super_admin";
  const isAdmin = user?.role === "super_admin" || user?.role === "hr_admin";

  // Branches
  const [branches, setBranches] = useState([]);
  const [branchLoading, setBranchLoading] = useState(false);
  const [showBranchModal, setShowBranchModal] = useState(false);
  const [editBranch, setEditBranch] = useState(null);
  const [branchForm, setBranchForm] = useState({
    name: "", code: "", city: "", address: "",
    latitude: "", longitude: "", geofence_radius: 300,
    working_hours_start: "08:00", working_hours_end: "17:00",
    late_threshold_minutes: 15,
  });
  const [branchSaving, setBranchSaving] = useState(false);
  const [branchError, setBranchError] = useState("");

  // Users
  const [users, setUsers] = useState([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [editingRole, setEditingRole] = useState(null);
  const [selectedRole, setSelectedRole] = useState("");

  // Payroll Settings
  const [payrollSettings, setPayrollSettings] = useState({
    late_threshold_per_month: 3,
    late_deduction_percentage: 0.5,
    absence_deduction_percentage: 4.0,
    overtime_rate_multiplier: 1.5,
  });
  const [payrollSaving, setPayrollSaving] = useState(false);
  const [payrollMsg, setPayrollMsg] = useState("");

  useEffect(() => {
    if (tab === "branches") loadBranches();
    else if (tab === "users") loadUsers();
    else if (tab === "payroll") loadPayrollSettings();
  }, [tab]);

  const loadBranches = async () => {
    setBranchLoading(true);
    try {
      const { data } = await api.get("/branches");
      setBranches(data);
    } catch (e) { console.error(e); }
    finally { setBranchLoading(false); }
  };

  const loadUsers = async () => {
    setUsersLoading(true);
    try {
      const { data } = await api.get("/users");
      setUsers(data);
    } catch (e) { console.error(e); }
    finally { setUsersLoading(false); }
  };

  const loadPayrollSettings = async () => {
    try {
      const { data } = await api.get("/settings/payroll");
      if (data) setPayrollSettings(data);
    } catch (e) { console.error(e); }
  };

  const openAddBranch = () => {
    setEditBranch(null);
    setBranchForm({
      name: "", code: "", city: "", address: "",
      latitude: "", longitude: "", geofence_radius: 300,
      working_hours_start: "08:00", working_hours_end: "17:00",
      late_threshold_minutes: 15,
    });
    setBranchError("");
    setShowBranchModal(true);
  };

  const openEditBranch = (b) => {
    setEditBranch(b);
    setBranchForm({ ...b });
    setBranchError("");
    setShowBranchModal(true);
  };

  const saveBranch = async () => {
    setBranchSaving(true);
    setBranchError("");
    try {
      const payload = {
        ...branchForm,
        latitude: parseFloat(branchForm.latitude) || 0,
        longitude: parseFloat(branchForm.longitude) || 0,
        geofence_radius: parseInt(branchForm.geofence_radius) || 300,
        late_threshold_minutes: parseInt(branchForm.late_threshold_minutes) || 15,
      };
      if (editBranch) {
        await api.put(`/branches/${editBranch.id}`, payload);
      } else {
        await api.post("/branches", payload);
      }
      setShowBranchModal(false);
      await loadBranches();
    } catch (e) {
      setBranchError(e.response?.data?.detail || "Failed to save branch");
    } finally { setBranchSaving(false); }
  };

  const deleteBranch = async (id) => {
    if (!window.confirm("Delete this branch?")) return;
    try {
      await api.delete(`/branches/${id}`);
      await loadBranches();
    } catch (e) { alert(e.response?.data?.detail || "Failed"); }
  };

  const saveRole = async (userId) => {
    try {
      await api.put(`/users/${userId}/role`, { role: selectedRole });
      setEditingRole(null);
      await loadUsers();
    } catch (e) { alert(e.response?.data?.detail || "Failed"); }
  };

  const savePayrollSettings = async () => {
    setPayrollSaving(true);
    setPayrollMsg("");
    try {
      await api.put("/settings/payroll", payrollSettings);
      setPayrollMsg("Settings saved successfully");
    } catch (e) {
      setPayrollMsg("Error: " + (e.response?.data?.detail || "Failed"));
    } finally { setPayrollSaving(false); }
  };

  const BF = ({ label, name, type = "text" }) => (
    <div>
      <label className="block text-xs font-medium text-gray-600 mb-1">{label}</label>
      <input
        type={type}
        value={branchForm[name] || ""}
        onChange={(e) => setBranchForm({ ...branchForm, [name]: e.target.value })}
        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
      />
    </div>
  );

  return (
    <div className="space-y-6" data-testid="settings-page">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Admin Settings</h1>
        <p className="text-gray-500 text-sm mt-1">Manage branches, users, and system configuration</p>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-gray-200">
        {TABS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            data-testid={`settings-tab-${key}`}
            className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors
              ${tab === key
                ? "border-emerald-600 text-emerald-700"
                : "border-transparent text-gray-500 hover:text-gray-700"
              }`}
          >
            <Icon className="w-4 h-4" />
            {label}
          </button>
        ))}
      </div>

      {/* ---- BRANCHES ---- */}
      {tab === "branches" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-500">{branches.length} branches configured</p>
            {isSuperAdmin && (
              <button
                onClick={openAddBranch}
                data-testid="add-branch-btn"
                className="flex items-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
              >
                <Plus className="w-4 h-4" />
                Add Branch
              </button>
            )}
          </div>

          {branchLoading ? (
            <div className="flex items-center justify-center py-12">
              <div className="w-6 h-6 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : (
            <div className="grid gap-4">
              {branches.map((b) => (
                <div
                  key={b.id}
                  className="bg-white rounded-lg border border-gray-200 p-5 hover:border-emerald-200 transition-colors"
                  data-testid={`branch-card-${b.id}`}
                >
                  <div className="flex items-start justify-between flex-wrap gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold text-gray-900">{b.name}</h3>
                        <span className="text-xs bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded font-mono">
                          {b.code}
                        </span>
                      </div>
                      <p className="text-sm text-gray-500 mt-0.5">{b.address || b.city}</p>
                    </div>
                    {isAdmin && (
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => openEditBranch(b)}
                          data-testid={`edit-branch-${b.id}`}
                          className="p-1.5 rounded hover:bg-blue-50 text-gray-400 hover:text-blue-600 transition-colors"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        {isSuperAdmin && (
                          <button
                            onClick={() => deleteBranch(b.id)}
                            data-testid={`delete-branch-${b.id}`}
                            className="p-1.5 rounded hover:bg-red-50 text-gray-400 hover:text-red-600 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                  <div className="mt-3 grid grid-cols-2 md:grid-cols-4 gap-3">
                    <div className="bg-gray-50 rounded-lg p-2.5">
                      <p className="text-xs text-gray-400 mb-0.5">GPS</p>
                      <p className="text-xs font-medium text-gray-700">
                        {b.latitude?.toFixed(4)}, {b.longitude?.toFixed(4)}
                      </p>
                    </div>
                    <div className="bg-gray-50 rounded-lg p-2.5">
                      <p className="text-xs text-gray-400 mb-0.5">Geofence</p>
                      <p className="text-xs font-medium text-gray-700">{b.geofence_radius}m radius</p>
                    </div>
                    <div className="bg-gray-50 rounded-lg p-2.5">
                      <p className="text-xs text-gray-400 mb-0.5">Working Hours</p>
                      <p className="text-xs font-medium text-gray-700">
                        {b.working_hours_start} — {b.working_hours_end}
                      </p>
                    </div>
                    <div className="bg-gray-50 rounded-lg p-2.5">
                      <p className="text-xs text-gray-400 mb-0.5">Late Threshold</p>
                      <p className="text-xs font-medium text-gray-700">
                        +{b.late_threshold_minutes} min
                      </p>
                    </div>
                  </div>
                </div>
              ))}
              {branches.length === 0 && (
                <div className="bg-white rounded-lg border border-gray-200 p-12 text-center text-gray-400">
                  <MapPin className="w-8 h-8 mx-auto mb-2 opacity-30" />
                  <p className="text-sm">No branches configured yet</p>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ---- USERS ---- */}
      {tab === "users" && (
        <div className="space-y-4">
          <p className="text-sm text-gray-500">{users.length} system users</p>
          {usersLoading ? (
            <div className="flex items-center justify-center py-12">
              <div className="w-6 h-6 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : (
            <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm" data-testid="users-table">
                  <thead className="border-b border-gray-100 bg-gray-50">
                    <tr>
                      {["Employee ID", "Name", "Email", "Department", "Role", ...(isSuperAdmin ? ["Action"] : [])].map(
                        (h) => (
                          <th
                            key={h}
                            className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500"
                          >
                            {h}
                          </th>
                        )
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((u) => (
                      <tr key={u.id} className="border-b border-gray-50 hover:bg-gray-50">
                        <td className="px-4 py-3 font-mono text-xs text-gray-500">
                          {u.employee_id || "—"}
                        </td>
                        <td className="px-4 py-3 font-medium text-gray-900">{u.name}</td>
                        <td className="px-4 py-3 text-gray-500 text-xs">{u.email}</td>
                        <td className="px-4 py-3 text-gray-500">{u.department}</td>
                        <td className="px-4 py-3">
                          {editingRole === u.id ? (
                            <div className="flex items-center gap-2">
                              <select
                                value={selectedRole}
                                onChange={(e) => setSelectedRole(e.target.value)}
                                data-testid={`role-select-${u.id}`}
                                className="border border-gray-300 rounded px-2 py-1 text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                              >
                                {ROLES.map((r) => (
                                  <option key={r} value={r}>{r.replace(/_/g, " ")}</option>
                                ))}
                              </select>
                              <button
                                onClick={() => saveRole(u.id)}
                                data-testid={`save-role-${u.id}`}
                                className="text-xs bg-emerald-700 text-white px-2 py-1 rounded hover:bg-emerald-800 transition-colors"
                              >
                                Save
                              </button>
                              <button
                                onClick={() => setEditingRole(null)}
                                className="text-xs text-gray-500 hover:text-gray-700"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <span
                              className={`text-xs px-2 py-0.5 rounded-full font-medium capitalize ${ROLE_BADGE[u.role] || "bg-gray-100 text-gray-600"}`}
                            >
                              {u.role?.replace(/_/g, " ")}
                            </span>
                          )}
                        </td>
                        {isSuperAdmin && (
                          <td className="px-4 py-3">
                            {editingRole !== u.id && user?.id !== u.id && (
                              <button
                                onClick={() => {
                                  setEditingRole(u.id);
                                  setSelectedRole(u.role);
                                }}
                                data-testid={`edit-role-${u.id}`}
                                className="text-xs text-blue-600 hover:text-blue-800 font-medium"
                              >
                                Change Role
                              </button>
                            )}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ---- PAYROLL SETTINGS ---- */}
      {tab === "payroll" && (
        <div className="space-y-5">
          <div className="bg-white rounded-lg border border-gray-200 p-6 max-w-xl">
            <h2 className="text-sm font-semibold text-gray-900 mb-5">Payroll Deduction Rules</h2>
            <div className="space-y-5">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Late Allowance (arrivals/month before deduction)
                </label>
                <input
                  type="number"
                  min="0"
                  value={payrollSettings.late_threshold_per_month}
                  onChange={(e) =>
                    setPayrollSettings({
                      ...payrollSettings,
                      late_threshold_per_month: parseInt(e.target.value) || 0,
                    })
                  }
                  data-testid="late-threshold-input"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
                <p className="text-xs text-gray-400 mt-1">
                  Employees can be late this many times per month before deductions apply.
                </p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Late Deduction (% of base salary per excess late arrival)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.1"
                  value={payrollSettings.late_deduction_percentage}
                  onChange={(e) =>
                    setPayrollSettings({
                      ...payrollSettings,
                      late_deduction_percentage: parseFloat(e.target.value) || 0,
                    })
                  }
                  data-testid="late-deduction-input"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Absence Deduction (% of daily rate per absent day)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  value={payrollSettings.absence_deduction_percentage}
                  onChange={(e) =>
                    setPayrollSettings({
                      ...payrollSettings,
                      absence_deduction_percentage: parseFloat(e.target.value) || 0,
                    })
                  }
                  data-testid="absence-deduction-input"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Overtime Rate Multiplier
                </label>
                <input
                  type="number"
                  min="1"
                  step="0.25"
                  value={payrollSettings.overtime_rate_multiplier}
                  onChange={(e) =>
                    setPayrollSettings({
                      ...payrollSettings,
                      overtime_rate_multiplier: parseFloat(e.target.value) || 1.5,
                    })
                  }
                  data-testid="overtime-rate-input"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
                <p className="text-xs text-gray-400 mt-1">
                  e.g. 1.5 = time and a half
                </p>
              </div>

              {payrollMsg && (
                <div
                  className={`p-3 rounded-lg text-sm ${
                    payrollMsg.startsWith("Error")
                      ? "bg-red-50 text-red-700"
                      : "bg-emerald-50 text-emerald-700"
                  }`}
                  data-testid="payroll-settings-msg"
                >
                  {payrollMsg}
                </div>
              )}

              {isAdmin && (
                <button
                  onClick={savePayrollSettings}
                  disabled={payrollSaving}
                  data-testid="save-payroll-settings-btn"
                  className="w-full bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-2.5 rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
                >
                  {payrollSaving ? "Saving..." : "Save Settings"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ---- BRANCH MODAL ---- */}
      {showBranchModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-5 border-b border-gray-100">
              <h2 className="text-base font-semibold text-gray-900">
                {editBranch ? "Edit Branch" : "Add Branch"}
              </h2>
              <button
                onClick={() => setShowBranchModal(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <BF label="Branch Name *" name="name" />
                <BF label="Branch Code *" name="code" />
                <BF label="City" name="city" />
                <div className="col-span-2">
                  <BF label="Full Address" name="address" />
                </div>
              </div>
              <div className="bg-blue-50 rounded-lg p-3">
                <p className="text-xs font-semibold text-blue-700 mb-2 uppercase tracking-wide">
                  GPS & Geofencing
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <BF label="Latitude" name="latitude" type="number" />
                  <BF label="Longitude" name="longitude" type="number" />
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      Geofence Radius (meters)
                    </label>
                    <input
                      type="number"
                      min="50"
                      value={branchForm.geofence_radius || ""}
                      onChange={(e) =>
                        setBranchForm({ ...branchForm, geofence_radius: e.target.value })
                      }
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      Late Threshold (minutes)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={branchForm.late_threshold_minutes || ""}
                      onChange={(e) =>
                        setBranchForm({ ...branchForm, late_threshold_minutes: e.target.value })
                      }
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Working Hours Start
                  </label>
                  <input
                    type="time"
                    value={branchForm.working_hours_start || "08:00"}
                    onChange={(e) =>
                      setBranchForm({ ...branchForm, working_hours_start: e.target.value })
                    }
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Working Hours End
                  </label>
                  <input
                    type="time"
                    value={branchForm.working_hours_end || "17:00"}
                    onChange={(e) =>
                      setBranchForm({ ...branchForm, working_hours_end: e.target.value })
                    }
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>
              </div>
              {branchError && (
                <p className="text-sm text-red-600 bg-red-50 rounded p-2">{branchError}</p>
              )}
              <div className="flex gap-3">
                <button
                  onClick={() => setShowBranchModal(false)}
                  className="flex-1 border border-gray-300 text-gray-700 px-4 py-2 rounded-lg text-sm font-medium hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  onClick={saveBranch}
                  disabled={branchSaving}
                  data-testid="save-branch-btn"
                  className="flex-1 bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
                >
                  {branchSaving ? "Saving..." : editBranch ? "Update Branch" : "Add Branch"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
