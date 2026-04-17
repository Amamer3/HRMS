import { useEffect, useState } from "react";
import { Plus, Check, X, Trash2, TrendingDown } from "lucide-react";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";

const LEAVE_TYPES = [
  { value: "annual", label: "Annual Leave" },
  { value: "sick", label: "Medical / Sick Leave" },
  { value: "emergency", label: "Emergency Leave" },
  { value: "personal", label: "Personal Leave" },
  { value: "wfh", label: "Work From Home" },
  { value: "unpaid", label: "Unpaid Leave" },
];

const STATUS_BADGE = {
  approved: "bg-emerald-100 text-emerald-700",
  pending: "bg-amber-100 text-amber-700",
  rejected: "bg-red-100 text-red-700",
};

const TYPE_BADGE = {
  annual: "bg-blue-100 text-blue-700",
  sick: "bg-orange-100 text-orange-700",
  emergency: "bg-red-100 text-red-700",
  personal: "bg-purple-100 text-purple-700",
  wfh: "bg-teal-100 text-teal-700",
  unpaid: "bg-gray-100 text-gray-700",
};

// Balance color based on how much is remaining
function balanceColor(remaining, allocated) {
  if (remaining === null) return "text-gray-500"; // unlimited
  const pct = remaining / allocated;
  if (pct > 0.4) return "text-emerald-700";
  if (pct > 0.15) return "text-amber-600";
  return "text-red-600";
}

function BalanceCard({ balance }) {
  const isUnlimited = balance.allocated >= 999;
  const pct = isUnlimited ? 100 : ((balance.remaining / balance.allocated) * 100);
  const color = balanceColor(balance.remaining, balance.allocated);
  return (
    <div className="bg-white border border-gray-200 rounded-lg p-3 flex flex-col gap-1.5"
      data-testid={`balance-card-${balance.type}`}>
      <p className="text-xs text-gray-500 font-medium leading-tight">{balance.label}</p>
      <div className="flex items-end justify-between">
        <p className={`text-xl font-bold ${color}`}>
          {isUnlimited ? "∞" : balance.remaining}
        </p>
        {!isUnlimited && (
          <p className="text-xs text-gray-400">{balance.used}/{balance.allocated}</p>
        )}
      </div>
      {!isUnlimited && (
        <div className="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all ${
              pct > 40 ? "bg-emerald-500" : pct > 15 ? "bg-amber-400" : "bg-red-500"
            }`}
            style={{ width: `${Math.max(2, pct)}%` }}
          />
        </div>
      )}
      {!isUnlimited && (
        <p className="text-xs text-gray-400">{isUnlimited ? "No limit" : "days remaining"}</p>
      )}
    </div>
  );
}

export default function Leave() {
  const { user } = useAuth();
  const [tab, setTab] = useState("my");
  const [leaves, setLeaves] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ leave_type: "annual", days: 1, reason: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [balances, setBalances] = useState([]);
  const currentYear = new Date().getFullYear();

  const canApprove = ["super_admin", "hr_admin", "manager"].includes(user?.role);
  const isManager = canApprove;

  useEffect(() => { loadLeave(); }, [tab]); // eslint-disable-line

  useEffect(() => { loadBalance(); }, []); // eslint-disable-line

  const loadLeave = async () => {
    setLoading(true);
    try {
      const params = tab === "my" ? `?employee_id=${user?.employee_id || ""}` : "";
      const { data } = await api.get(`/leave${params}`);
      setLeaves(data);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const loadBalance = async () => {
    try {
      const empId = user?.employee_id;
      const query = empId
        ? `/leave/balance?year=${currentYear}&employee_id=${empId}`
        : `/leave/balance?year=${currentYear}`;
      const { data } = await api.get(query);
      if (Array.isArray(data)) {
        setBalances([]);
      } else {
        setBalances(data.balances || []);
      }
    } catch (e) { console.error(e); }
  };

  const handleApprove = async (id) => {
    try { await api.put(`/leave/${id}/approve`); await loadLeave(); }
    catch (e) { alert(e.response?.data?.detail || "Failed"); }
  };

  const handleReject = async (id) => {
    const reason = prompt("Rejection reason (optional):");
    try { await api.put(`/leave/${id}/reject`, { reason: reason || "" }); await loadLeave(); }
    catch (e) { alert(e.response?.data?.detail || "Failed"); }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Cancel this leave request?")) return;
    try { await api.delete(`/leave/${id}`); await loadLeave(); }
    catch (e) { alert(e.response?.data?.detail || "Failed"); }
  };

  const handleSubmit = async () => {
    if (!form.start_date || !form.end_date || !form.reason) {
      setError("All fields are required");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await api.post("/leave", form);
      setShowModal(false);
      setForm({ leave_type: "annual", days: 1, reason: "" });
      if (tab === "my") await loadLeave();
    } catch (e) {
      setError(e.response?.data?.detail || "Failed to submit");
    } finally { setSaving(false); }
  };

  return (
    <div className="space-y-5" data-testid="leave-page">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Leave Management</h1>
          <p className="text-gray-500 text-sm">{leaves.length} records</p>
        </div>
        <button onClick={() => { setShowModal(true); setError(""); }} data-testid="new-leave-btn"
          className="flex items-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors">
          <Plus className="w-4 h-4" />New Request
        </button>
      </div>

      {/* Leave Balance Cards */}
      {balances.length > 0 && (
        <div data-testid="leave-balance-section">
          <div className="flex items-center gap-2 mb-2">
            <TrendingDown className="w-4 h-4 text-gray-400" />
            <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">
              My Leave Balance — {currentYear}
            </p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            {balances
              .filter(b => b.type !== "unpaid")
              .map(b => <BalanceCard key={b.type} balance={b} />)}
          </div>
        </div>
      )}

      {/* Tabs */}
      {isManager && (
        <div className="flex border-b border-gray-200">
          {[["my", "My Requests"], ["team", "All Requests"]].map(([v, l]) => (
            <button key={v} onClick={() => setTab(v)} data-testid={`tab-${v}`}
              className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors
              ${tab === v ? "border-emerald-600 text-emerald-700" : "border-transparent text-gray-500 hover:text-gray-700"}`}>
              {l}
            </button>
          ))}
        </div>
      )}

      {/* Table */}
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <div className="w-6 h-6 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : leaves.length === 0 ? (
          <p className="text-center py-12 text-gray-400 text-sm">No leave requests found</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm" data-testid="leave-table">
              <thead className="border-b border-gray-100 bg-gray-50">
                <tr>
                  {["Employee", "Type", "Period", "Days", "Reason", "Status", "Approver", "Actions"].map(h => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {leaves.map((l) => (
                  <tr key={l.id} className="border-b border-gray-50 hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium text-gray-800">{l.employee_name}</td>
                    <td className="px-4 py-3">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${TYPE_BADGE[l.leave_type] || "bg-gray-100"}`}>
                        {LEAVE_TYPES.find(t => t.value === l.leave_type)?.label || l.leave_type}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-600 text-xs">{l.start_date} → {l.end_date}</td>
                    <td className="px-4 py-3 text-gray-700 font-medium">{l.days}</td>
                    <td className="px-4 py-3 text-gray-500 max-w-xs truncate">{l.reason}</td>
                    <td className="px-4 py-3">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_BADGE[l.status] || ""}`}>
                        {l.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-500 text-xs">{l.approver_name || "—"}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        {canApprove && l.status === "pending" && (
                          <>
                            <button onClick={() => handleApprove(l.id)} data-testid={`approve-leave-${l.id}`}
                              className="p-1.5 rounded hover:bg-emerald-50 text-gray-400 hover:text-emerald-600 transition-colors" title="Approve">
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button onClick={() => handleReject(l.id)} data-testid={`reject-leave-${l.id}`}
                              className="p-1.5 rounded hover:bg-red-50 text-gray-400 hover:text-red-600 transition-colors" title="Reject">
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                        {l.status === "pending" && l.employee_id === user?.employee_id && (
                          <button onClick={() => handleDelete(l.id)} data-testid={`cancel-leave-${l.id}`}
                            className="p-1.5 rounded hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors" title="Cancel">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* New Request Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md">
            <div className="flex items-center justify-between p-5 border-b border-gray-100">
              <h2 className="text-base font-semibold text-gray-900">New Leave Request</h2>
              <button onClick={() => setShowModal(false)} className="p-1 rounded hover:bg-gray-100 text-gray-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Leave Type *</label>
                <select value={form.leave_type} onChange={(e) => setForm({ ...form, leave_type: e.target.value })}
                  data-testid="leave-type-select"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none">
                  {LEAVE_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Start Date *</label>
                  <input type="date" value={form.start_date || ""} onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                    data-testid="leave-start-date"
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">End Date *</label>
                  <input type="date" value={form.end_date || ""} onChange={(e) => setForm({ ...form, end_date: e.target.value })}
                    data-testid="leave-end-date"
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Number of Days *</label>
                <input type="number" min="1" value={form.days} onChange={(e) => setForm({ ...form, days: parseInt(e.target.value) || 1 })}
                  data-testid="leave-days-input"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none" />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Reason *</label>
                <textarea rows={3} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })}
                  placeholder="Please provide a reason..." data-testid="leave-reason-input"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none resize-none" />
              </div>
              {error && <p className="text-sm text-red-600 bg-red-50 rounded p-2">{error}</p>}
              <div className="flex gap-3">
                <button onClick={() => setShowModal(false)}
                  className="flex-1 border border-gray-300 text-gray-700 px-4 py-2 rounded-lg text-sm font-medium hover:bg-gray-50">
                  Cancel
                </button>
                <button onClick={handleSubmit} disabled={saving} data-testid="submit-leave-btn"
                  className="flex-1 bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-2 rounded-lg text-sm font-medium disabled:opacity-50">
                  {saving ? "Submitting..." : "Submit Request"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
