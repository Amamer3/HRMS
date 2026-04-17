import { useEffect, useState } from "react";
import { Plus, X, Trash2 } from "lucide-react";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export default function Shifts() {
  const { user } = useAuth();
  const [shifts, setShifts] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [showShiftModal, setShowShiftModal] = useState(false);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [form, setForm] = useState({ name: "", start_time: "08:00", end_time: "17:00", days_of_week: [], description: "" });
  const [assignForm, setAssignForm] = useState({ employee_id: "", shift_id: "", start_date: "", end_date: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const canManage = ["super_admin", "hr_admin"].includes(user?.role);

  useEffect(() => { loadData(); }, []);

  const loadData = async () => {
    const [sRes, aRes, eRes] = await Promise.all([
      api.get("/shifts"),
      api.get("/shift-assignments"),
      api.get("/employees"),
    ]);
    setShifts(sRes.data);
    setAssignments(aRes.data);
    setEmployees(eRes.data);
  };

  const toggleDay = (day) => {
    setForm(f => ({
      ...f,
      days_of_week: f.days_of_week.includes(day)
        ? f.days_of_week.filter(d => d !== day)
        : [...f.days_of_week, day]
    }));
  };

  const saveShift = async () => {
    setSaving(true);
    setError("");
    try {
      await api.post("/shifts", form);
      setShowShiftModal(false);
      setForm({ name: "", start_time: "08:00", end_time: "17:00", days_of_week: [], description: "" });
      await loadData();
    } catch (e) {
      setError(e.response?.data?.detail || "Failed");
    } finally { setSaving(false); }
  };

  const deleteShift = async (id) => {
    if (!window.confirm("Delete this shift?")) return;
    try { await api.delete(`/shifts/${id}`); await loadData(); }
    catch (e) { alert(e.response?.data?.detail || "Failed"); }
  };

  const saveAssignment = async () => {
    setSaving(true);
    setError("");
    try {
      await api.post("/shift-assignments", assignForm);
      setShowAssignModal(false);
      setAssignForm({ employee_id: "", shift_id: "", start_date: "", end_date: "" });
      await loadData();
    } catch (e) {
      setError(e.response?.data?.detail || "Failed");
    } finally { setSaving(false); }
  };

  return (
    <div className="space-y-6" data-testid="shifts-page">
      <h1 className="text-2xl font-bold text-gray-900">Shift Scheduling</h1>

      {/* Shift Templates */}
      <div className="bg-white rounded-lg border border-gray-200 p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-gray-700">Shift Templates</h2>
          {canManage && (
            <button onClick={() => setShowShiftModal(true)} data-testid="add-shift-btn"
              className="flex items-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white px-3 py-1.5 rounded-lg text-xs font-medium transition-colors">
              <Plus className="w-3.5 h-3.5" />Add Shift
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {shifts.map((s) => (
            <div key={s.id} className="border border-gray-200 rounded-lg p-4 hover:border-emerald-200 transition-colors">
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-semibold text-gray-800">{s.name}</p>
                  <p className="text-emerald-700 font-medium text-sm mt-1">{s.start_time} — {s.end_time}</p>
                  <p className="text-xs text-gray-500 mt-1">{s.branch || "All Branches"}</p>
                  <div className="flex flex-wrap gap-1 mt-2">
                    {(s.days_of_week || []).map(d => (
                      <span key={d} className="text-xs bg-blue-50 text-blue-700 px-1.5 py-0.5 rounded">{d.slice(0, 3)}</span>
                    ))}
                  </div>
                </div>
                {canManage && (
                  <button onClick={() => deleteShift(s.id)} className="p-1 text-gray-300 hover:text-red-500 transition-colors">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              {s.description && <p className="text-xs text-gray-400 mt-2">{s.description}</p>}
            </div>
          ))}
          {shifts.length === 0 && <p className="text-gray-400 text-sm col-span-3 py-4 text-center">No shifts created yet</p>}
        </div>
      </div>

      {/* Assignments */}
      <div className="bg-white rounded-lg border border-gray-200 p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-gray-700">Shift Assignments</h2>
          {canManage && (
            <button onClick={() => setShowAssignModal(true)} data-testid="assign-shift-btn"
              className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded-lg text-xs font-medium transition-colors">
              <Plus className="w-3.5 h-3.5" />Assign
            </button>
          )}
        </div>
        {assignments.length === 0 ? (
          <p className="text-gray-400 text-sm text-center py-6">No shift assignments yet</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm" data-testid="assignments-table">
              <thead className="border-b border-gray-100">
                <tr>
                  {["Employee", "Shift", "From", "To"].map(h => (
                    <th key={h} className="text-left px-4 py-2 text-xs font-semibold uppercase tracking-wider text-gray-500">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {assignments.map((a) => (
                  <tr key={a.id} className="border-b border-gray-50 hover:bg-gray-50">
                    <td className="px-4 py-2.5 text-gray-800 font-medium">{a.employee_name || a.employee_id}</td>
                    <td className="px-4 py-2.5 text-gray-600">{a.shift_name || a.shift_id}</td>
                    <td className="px-4 py-2.5 text-gray-500">{a.start_date}</td>
                    <td className="px-4 py-2.5 text-gray-500">{a.end_date}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Shift Modal */}
      {showShiftModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md">
            <div className="flex items-center justify-between p-5 border-b border-gray-100">
              <h2 className="text-base font-semibold text-gray-900">Add Shift Template</h2>
              <button onClick={() => setShowShiftModal(false)} className="text-gray-400 hover:text-gray-600"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-5 space-y-4">
              <div><label className="block text-xs font-medium text-gray-600 mb-1">Shift Name *</label>
                <input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none" /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="block text-xs font-medium text-gray-600 mb-1">Start Time</label>
                  <input type="time" value={form.start_time} onChange={e => setForm({ ...form, start_time: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none" /></div>
                <div><label className="block text-xs font-medium text-gray-600 mb-1">End Time</label>
                  <input type="time" value={form.end_time} onChange={e => setForm({ ...form, end_time: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none" /></div>
              </div>
              <div><label className="block text-xs font-medium text-gray-600 mb-2">Days of Week</label>
                <div className="flex flex-wrap gap-2">
                  {DAYS.map(d => (
                    <button key={d} type="button" onClick={() => toggleDay(d)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors
                        ${form.days_of_week.includes(d) ? "bg-emerald-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}>
                      {d.slice(0, 3)}
                    </button>
                  ))}
                </div>
              </div>
              <div><label className="block text-xs font-medium text-gray-600 mb-1">Description</label>
                <input value={form.description} onChange={e => setForm({ ...form, description: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none" /></div>
              {error && <p className="text-sm text-red-600 bg-red-50 rounded p-2">{error}</p>}
              <div className="flex gap-3">
                <button onClick={() => setShowShiftModal(false)} className="flex-1 border border-gray-300 text-gray-700 px-4 py-2 rounded-lg text-sm">Cancel</button>
                <button onClick={saveShift} disabled={saving} data-testid="save-shift-btn"
                  className="flex-1 bg-emerald-700 text-white px-4 py-2 rounded-lg text-sm disabled:opacity-50">
                  {saving ? "Saving..." : "Add Shift"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Assign Modal */}
      {showAssignModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md">
            <div className="flex items-center justify-between p-5 border-b border-gray-100">
              <h2 className="text-base font-semibold text-gray-900">Assign Shift</h2>
              <button onClick={() => setShowAssignModal(false)} className="text-gray-400 hover:text-gray-600"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-5 space-y-4">
              <div><label className="block text-xs font-medium text-gray-600 mb-1">Employee</label>
                <select value={assignForm.employee_id} onChange={e => setAssignForm({ ...assignForm, employee_id: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none">
                  <option value="">Select employee</option>
                  {employees.map(e => <option key={e.id} value={e.employee_id}>{e.name} ({e.employee_id})</option>)}
                </select></div>
              <div><label className="block text-xs font-medium text-gray-600 mb-1">Shift</label>
                <select value={assignForm.shift_id} onChange={e => setAssignForm({ ...assignForm, shift_id: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none">
                  <option value="">Select shift</option>
                  {shifts.map(s => <option key={s.id} value={s.id}>{s.name} ({s.start_time}–{s.end_time})</option>)}
                </select></div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="block text-xs font-medium text-gray-600 mb-1">Start Date</label>
                  <input type="date" value={assignForm.start_date} onChange={e => setAssignForm({ ...assignForm, start_date: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none" /></div>
                <div><label className="block text-xs font-medium text-gray-600 mb-1">End Date</label>
                  <input type="date" value={assignForm.end_date} onChange={e => setAssignForm({ ...assignForm, end_date: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none" /></div>
              </div>
              {error && <p className="text-sm text-red-600 bg-red-50 rounded p-2">{error}</p>}
              <div className="flex gap-3">
                <button onClick={() => setShowAssignModal(false)} className="flex-1 border border-gray-300 text-gray-700 px-4 py-2 rounded-lg text-sm">Cancel</button>
                <button onClick={saveAssignment} disabled={saving} data-testid="save-assignment-btn"
                  className="flex-1 bg-blue-600 text-white px-4 py-2 rounded-lg text-sm disabled:opacity-50">
                  {saving ? "Assigning..." : "Assign Shift"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
