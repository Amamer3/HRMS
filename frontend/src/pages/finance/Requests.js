import { useEffect, useState } from "react";
import { Plus, Check, X, DollarSign } from "lucide-react";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";

const CATEGORIES = [
  { value: "office_supplies", label: "Office Supplies" },
  { value: "equipment", label: "Equipment" },
  { value: "travel", label: "Travel & Accommodation" },
  { value: "training", label: "Training & Development" },
  { value: "software", label: "Software & Licenses" },
  { value: "other", label: "Other" },
];

const STATUS_BADGE = {
  approved: "bg-emerald-100 text-emerald-700",
  pending: "bg-amber-100 text-amber-700",
  rejected: "bg-red-100 text-red-700",
};

export default function Requests() {
  const { user } = useAuth();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ title: "", description: "", category: "office_supplies", amount: "", currency: "MYR" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const canApprove = ["super_admin", "hr_admin"].includes(user?.role);

  useEffect(() => { loadRequests(); }, [statusFilter]);

  const loadRequests = async () => {
    setLoading(true);
    const params = statusFilter ? `?status=${statusFilter}` : "";
    const { data } = await api.get(`/finance/requests${params}`);
    setRequests(data);
    setLoading(false);
  };

  const handleApprove = async (id) => {
    try { await api.put(`/finance/requests/${id}/approve`); await loadRequests(); }
    catch (e) { alert(e.response?.data?.detail || "Failed"); }
  };

  const handleReject = async (id) => {
    const reason = prompt("Rejection reason (optional):");
    try { await api.put(`/finance/requests/${id}/reject`, { reason: reason || "" }); await loadRequests(); }
    catch (e) { alert(e.response?.data?.detail || "Failed"); }
  };

  const handleSubmit = async () => {
    if (!form.title || !form.amount) { setError("Title and amount are required"); return; }
    setSaving(true);
    setError("");
    try {
      await api.post("/finance/requests", { ...form, amount: parseFloat(form.amount) });
      setShowModal(false);
      setForm({ title: "", description: "", category: "office_supplies", amount: "", currency: "MYR" });
      await loadRequests();
    } catch (e) { setError(e.response?.data?.detail || "Failed"); }
    finally { setSaving(false); }
  };

  const totalPending = requests.filter(r => r.status === "pending").reduce((s, r) => s + (r.amount || 0), 0);
  const totalApproved = requests.filter(r => r.status === "approved").reduce((s, r) => s + (r.amount || 0), 0);

  return (
    <div className="space-y-5" data-testid="finance-requests-page">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Finance Requests</h1>
          <p className="text-gray-500 text-sm">{requests.length} requests</p>
        </div>
        <button onClick={() => { setShowModal(true); setError(""); }} data-testid="new-finance-request-btn"
          className="flex items-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors">
          <Plus className="w-4 h-4" />New Request
        </button>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Total Requests", value: requests.length, color: "text-gray-900" },
          { label: "Pending Amount", value: `RM ${totalPending.toLocaleString()}`, color: "text-amber-600" },
          { label: "Approved Amount", value: `RM ${totalApproved.toLocaleString()}`, color: "text-emerald-700" },
          { label: "Pending Count", value: requests.filter(r => r.status === "pending").length, color: "text-amber-600" },
        ].map(({ label, value, color }) => (
          <div key={label} className="bg-white rounded-lg border border-gray-200 p-4">
            <p className="text-xs text-gray-500 uppercase font-semibold mb-1">{label}</p>
            <p className={`text-xl font-bold ${color}`}>{value}</p>
          </div>
        ))}
      </div>

      {/* Filter */}
      <div className="flex items-center gap-2">
        {["", "pending", "approved", "rejected"].map(s => (
          <button key={s} onClick={() => setStatusFilter(s)} data-testid={`filter-${s || "all"}`}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors capitalize
              ${statusFilter === s ? "bg-emerald-700 text-white" : "bg-white border border-gray-300 text-gray-600 hover:bg-gray-50"}`}>
            {s || "All"}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <div className="w-6 h-6 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : requests.length === 0 ? (
          <div className="text-center py-16 text-gray-400">
            <DollarSign className="w-8 h-8 mx-auto mb-2 opacity-30" />
            <p className="text-sm">No finance requests found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm" data-testid="finance-requests-table">
              <thead className="border-b border-gray-100 bg-gray-50">
                <tr>
                  {["Ref", "Title", "Category", "Amount", "Submitted By", "Status", "Approver", ...(canApprove ? ["Actions"] : [])].map(h => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {requests.map(r => (
                  <tr key={r.id} className="border-b border-gray-50 hover:bg-gray-50">
                    <td className="px-4 py-3 font-mono text-xs text-gray-500">{r.request_number}</td>
                    <td className="px-4 py-3"><p className="font-medium text-gray-800">{r.title}</p>
                      <p className="text-xs text-gray-400 max-w-xs truncate">{r.description}</p></td>
                    <td className="px-4 py-3 text-gray-600">
                      {CATEGORIES.find(c => c.value === r.category)?.label || r.category}
                    </td>
                    <td className="px-4 py-3 font-semibold text-gray-800">{r.currency} {(r.amount || 0).toLocaleString()}</td>
                    <td className="px-4 py-3 text-gray-500">{r.created_by_name}</td>
                    <td className="px-4 py-3">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_BADGE[r.status] || ""}`}>{r.status}</span>
                    </td>
                    <td className="px-4 py-3 text-gray-500">{r.approver_name || "—"}</td>
                    {canApprove && (
                      <td className="px-4 py-3">
                        {r.status === "pending" && (
                          <div className="flex items-center gap-1">
                            <button onClick={() => handleApprove(r.id)} data-testid={`approve-finance-${r.id}`}
                              className="p-1.5 rounded hover:bg-emerald-50 text-gray-400 hover:text-emerald-600 transition-colors" title="Approve">
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button onClick={() => handleReject(r.id)} data-testid={`reject-finance-${r.id}`}
                              className="p-1.5 rounded hover:bg-red-50 text-gray-400 hover:text-red-600 transition-colors" title="Reject">
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </td>
                    )}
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
              <h2 className="text-base font-semibold text-gray-900">New Finance Request</h2>
              <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-gray-600"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-5 space-y-4">
              <div><label className="block text-xs font-medium text-gray-600 mb-1">Title *</label>
                <input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })}
                  placeholder="Request title" data-testid="finance-title-input"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none" /></div>
              <div><label className="block text-xs font-medium text-gray-600 mb-1">Category</label>
                <select value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}
                  data-testid="finance-category-select"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none">
                  {CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                </select></div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="block text-xs font-medium text-gray-600 mb-1">Amount *</label>
                  <input type="number" min="0" step="0.01" value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })}
                    placeholder="0.00" data-testid="finance-amount-input"
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none" /></div>
                <div><label className="block text-xs font-medium text-gray-600 mb-1">Currency</label>
                  <select value={form.currency} onChange={e => setForm({ ...form, currency: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none">
                    <option>MYR</option><option>USD</option><option>SGD</option>
                  </select></div>
              </div>
              <div><label className="block text-xs font-medium text-gray-600 mb-1">Description</label>
                <textarea rows={3} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })}
                  placeholder="Provide details about this request..." data-testid="finance-description-input"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none resize-none" /></div>
              {error && <p className="text-sm text-red-600 bg-red-50 rounded p-2">{error}</p>}
              <div className="flex gap-3">
                <button onClick={() => setShowModal(false)} className="flex-1 border border-gray-300 text-gray-700 px-4 py-2 rounded-lg text-sm">Cancel</button>
                <button onClick={handleSubmit} disabled={saving} data-testid="submit-finance-request-btn"
                  className="flex-1 bg-emerald-700 text-white px-4 py-2 rounded-lg text-sm disabled:opacity-50">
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
