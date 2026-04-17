import { useEffect, useState } from "react";
import { Plus, Search, X, CheckCircle, Clock, AlertCircle } from "lucide-react";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";

const CATEGORIES = ["Hardware", "Software", "Network", "Email", "Access", "Other"];
const PRIORITIES = ["low", "medium", "high"];
const STATUSES_LIST = ["open", "in_progress", "resolved", "closed"];

const PRIORITY_COLOR = {
  high: "bg-red-100 text-red-700",
  medium: "bg-amber-100 text-amber-700",
  low: "bg-green-100 text-green-700",
};
const STATUS_COLOR = {
  open: "bg-blue-100 text-blue-700",
  in_progress: "bg-amber-100 text-amber-700",
  resolved: "bg-emerald-100 text-emerald-700",
  closed: "bg-gray-100 text-gray-600",
};
const STATUS_ICON = {
  open: <AlertCircle className="w-3.5 h-3.5" />,
  in_progress: <Clock className="w-3.5 h-3.5" />,
  resolved: <CheckCircle className="w-3.5 h-3.5" />,
  closed: <CheckCircle className="w-3.5 h-3.5" />,
};

export default function Tickets() {
  const { user } = useAuth();
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [search, setSearch] = useState("");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [form, setForm] = useState({ title: "", description: "", category: "Hardware", priority: "medium", tags: [] });
  const [updateForm, setUpdateForm] = useState({});
  const [saving, setSaving] = useState(false);

  const canManage = ["super_admin", "hr_admin"].includes(user?.role);

  useEffect(() => { loadTickets(); }, [statusFilter, priorityFilter, search]);

  const loadTickets = async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (statusFilter) params.set("status", statusFilter);
    if (priorityFilter) params.set("priority", priorityFilter);
    if (search) params.set("search", search);
    const { data } = await api.get(`/tickets?${params}`);
    setTickets(data);
    setLoading(false);
  };

  const handleCreate = async () => {
    setSaving(true);
    try {
      await api.post("/tickets", form);
      setShowCreateModal(false);
      setForm({ title: "", description: "", category: "Hardware", priority: "medium", tags: [] });
      await loadTickets();
    } catch (e) { alert(e.response?.data?.detail || "Failed"); }
    finally { setSaving(false); }
  };

  const handleUpdate = async () => {
    if (!selectedTicket) return;
    setSaving(true);
    try {
      await api.put(`/tickets/${selectedTicket.id}`, updateForm);
      setSelectedTicket(null);
      await loadTickets();
    } catch (e) { alert(e.response?.data?.detail || "Failed"); }
    finally { setSaving(false); }
  };

  const openTicket = (t) => {
    setSelectedTicket(t);
    setUpdateForm({ status: t.status, assigned_to: t.assigned_to || "", priority: t.priority, resolution: t.resolution || "" });
  };

  return (
    <div className="space-y-5" data-testid="tickets-page">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">IT Tickets</h1>
          <p className="text-gray-500 text-sm">{tickets.length} tickets</p>
        </div>
        <button onClick={() => setShowCreateModal(true)} data-testid="create-ticket-btn"
          className="flex items-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors">
          <Plus className="w-4 h-4" />New Ticket
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search tickets..."
            data-testid="ticket-search"
            className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none" />
        </div>
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} data-testid="status-filter"
          className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none">
          <option value="">All Status</option>
          {STATUSES_LIST.map(s => <option key={s} value={s} className="capitalize">{s.replace(/_/g, " ")}</option>)}
        </select>
        <select value={priorityFilter} onChange={e => setPriorityFilter(e.target.value)} data-testid="priority-filter"
          className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none">
          <option value="">All Priority</option>
          {PRIORITIES.map(p => <option key={p} className="capitalize">{p}</option>)}
        </select>
      </div>

      {/* Ticket List */}
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <div className="w-6 h-6 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : tickets.length === 0 ? (
          <p className="text-center py-12 text-gray-400 text-sm">No tickets found</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm" data-testid="tickets-table">
              <thead className="border-b border-gray-100 bg-gray-50">
                <tr>
                  {["Ticket", "Title", "Category", "Priority", "Status", "Assigned", "Created By", "Actions"].map(h => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {tickets.map(t => (
                  <tr key={t.id} className="border-b border-gray-50 hover:bg-gray-50 cursor-pointer" onClick={() => openTicket(t)} data-testid={`ticket-row-${t.id}`}>
                    <td className="px-4 py-3 font-mono text-xs text-gray-500">{t.ticket_number}</td>
                    <td className="px-4 py-3"><p className="font-medium text-gray-800 max-w-xs truncate">{t.title}</p></td>
                    <td className="px-4 py-3 text-gray-500">{t.category}</td>
                    <td className="px-4 py-3"><span className={`text-xs px-2 py-0.5 rounded-full font-medium ${PRIORITY_COLOR[t.priority] || ""}`}>{t.priority}</span></td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_COLOR[t.status] || ""}`}>
                        {STATUS_ICON[t.status]}{t.status?.replace(/_/g, " ")}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-500">{t.assigned_to || "—"}</td>
                    <td className="px-4 py-3 text-gray-500">{t.created_by_name}</td>
                    <td className="px-4 py-3">
                      {canManage && (
                        <button onClick={(e) => { e.stopPropagation(); api.delete(`/tickets/${t.id}`).then(loadTickets); }}
                          className="text-xs text-red-400 hover:text-red-600 transition-colors">Delete</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Ticket Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md">
            <div className="flex items-center justify-between p-5 border-b border-gray-100">
              <h2 className="text-base font-semibold text-gray-900">New IT Ticket</h2>
              <button onClick={() => setShowCreateModal(false)} className="text-gray-400 hover:text-gray-600"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-5 space-y-4">
              <div><label className="block text-xs font-medium text-gray-600 mb-1">Title *</label>
                <input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })}
                  placeholder="Brief description of the issue" data-testid="ticket-title-input"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none" /></div>
              <div><label className="block text-xs font-medium text-gray-600 mb-1">Description *</label>
                <textarea rows={4} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })}
                  placeholder="Detailed description..." data-testid="ticket-description-input"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none resize-none" /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="block text-xs font-medium text-gray-600 mb-1">Category</label>
                  <select value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none">
                    {CATEGORIES.map(c => <option key={c}>{c}</option>)}
                  </select></div>
                <div><label className="block text-xs font-medium text-gray-600 mb-1">Priority</label>
                  <select value={form.priority} onChange={e => setForm({ ...form, priority: e.target.value })}
                    data-testid="ticket-priority-select"
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none">
                    {PRIORITIES.map(p => <option key={p} className="capitalize">{p}</option>)}
                  </select></div>
              </div>
              <div className="flex gap-3">
                <button onClick={() => setShowCreateModal(false)} className="flex-1 border border-gray-300 text-gray-700 px-4 py-2 rounded-lg text-sm">Cancel</button>
                <button onClick={handleCreate} disabled={saving} data-testid="submit-ticket-btn"
                  className="flex-1 bg-emerald-700 text-white px-4 py-2 rounded-lg text-sm disabled:opacity-50">
                  {saving ? "Creating..." : "Create Ticket"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Update Ticket Modal */}
      {selectedTicket && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md">
            <div className="flex items-center justify-between p-5 border-b border-gray-100">
              <div>
                <p className="text-xs font-mono text-gray-400">{selectedTicket.ticket_number}</p>
                <h2 className="text-base font-semibold text-gray-900 mt-0.5">{selectedTicket.title}</h2>
              </div>
              <button onClick={() => setSelectedTicket(null)} className="text-gray-400 hover:text-gray-600"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-5 space-y-4">
              <div className="bg-gray-50 rounded-lg p-3">
                <p className="text-xs text-gray-500">Description</p>
                <p className="text-sm text-gray-700 mt-1">{selectedTicket.description}</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="block text-xs font-medium text-gray-600 mb-1">Status</label>
                  <select value={updateForm.status} onChange={e => setUpdateForm({ ...updateForm, status: e.target.value })}
                    data-testid="ticket-status-update"
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none">
                    {STATUSES_LIST.map(s => <option key={s} value={s} className="capitalize">{s.replace(/_/g, " ")}</option>)}
                  </select></div>
                <div><label className="block text-xs font-medium text-gray-600 mb-1">Priority</label>
                  <select value={updateForm.priority} onChange={e => setUpdateForm({ ...updateForm, priority: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none">
                    {PRIORITIES.map(p => <option key={p} className="capitalize">{p}</option>)}
                  </select></div>
              </div>
              <div><label className="block text-xs font-medium text-gray-600 mb-1">Assign To (Employee ID)</label>
                <input value={updateForm.assigned_to} onChange={e => setUpdateForm({ ...updateForm, assigned_to: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none" /></div>
              {(updateForm.status === "resolved" || updateForm.status === "closed") && (
                <div><label className="block text-xs font-medium text-gray-600 mb-1">Resolution Notes</label>
                  <textarea rows={3} value={updateForm.resolution} onChange={e => setUpdateForm({ ...updateForm, resolution: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none resize-none" /></div>
              )}
              <div className="flex gap-3">
                <button onClick={() => setSelectedTicket(null)} className="flex-1 border border-gray-300 text-gray-700 px-4 py-2 rounded-lg text-sm">Cancel</button>
                <button onClick={handleUpdate} disabled={saving} data-testid="update-ticket-btn"
                  className="flex-1 bg-emerald-700 text-white px-4 py-2 rounded-lg text-sm disabled:opacity-50">
                  {saving ? "Updating..." : "Update Ticket"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
