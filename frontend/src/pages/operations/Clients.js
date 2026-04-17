import { useEffect, useState } from "react";
import { Plus, Search, Edit2, Trash2, X, Building2 } from "lucide-react";
import api from "../../services/api";

const STATUSES = ["active", "prospect", "inactive"];
const INDUSTRIES = ["Manufacturing", "Construction", "Oil & Gas", "Government", "Real Estate", "Healthcare", "Other"];
const STATUS_COLOR = {
  active: "bg-emerald-100 text-emerald-700",
  prospect: "bg-blue-100 text-blue-700",
  inactive: "bg-gray-100 text-gray-600",
};

export default function Clients() {
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editClient, setEditClient] = useState(null);
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => { loadClients(); }, [search, status]);

  const loadClients = async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (status) params.set("status", status);
    const { data } = await api.get(`/clients?${params}`);
    setClients(data);
    setLoading(false);
  };

  const openAdd = () => { setEditClient(null); setForm({ status: "prospect" }); setError(""); setShowModal(true); };
  const openEdit = (c) => { setEditClient(c); setForm({ ...c }); setError(""); setShowModal(true); };

  const handleSave = async () => {
    setSaving(true);
    setError("");
    try {
      if (editClient) await api.put(`/clients/${editClient.id}`, form);
      else await api.post("/clients", form);
      setShowModal(false);
      await loadClients();
    } catch (e) { setError(e.response?.data?.detail || "Failed"); }
    finally { setSaving(false); }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this client?")) return;
    try { await api.delete(`/clients/${id}`); await loadClients(); }
    catch (e) { alert(e.response?.data?.detail || "Failed"); }
  };

  const F = ({ label, name, type = "text", options }) => (
    <div>
      <label className="block text-xs font-medium text-gray-600 mb-1">{label}</label>
      {options ? (
        <select value={form[name] || ""} onChange={e => setForm({ ...form, [name]: e.target.value })}
          className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none">
          <option value="">Select {label}</option>
          {options.map(o => <option key={o} value={o}>{o}</option>)}
        </select>
      ) : (
        <input type={type} value={form[name] || ""} onChange={e => setForm({ ...form, [name]: e.target.value })}
          className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none" />
      )}
    </div>
  );

  return (
    <div className="space-y-5" data-testid="clients-page">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Clients</h1>
          <p className="text-gray-500 text-sm">{clients.length} clients</p>
        </div>
        <button onClick={openAdd} data-testid="add-client-btn"
          className="flex items-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors">
          <Plus className="w-4 h-4" />Add Client
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search clients..."
            data-testid="client-search-input"
            className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none" />
        </div>
        <select value={status} onChange={e => setStatus(e.target.value)} data-testid="client-status-filter"
          className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none">
          <option value="">All Status</option>
          {STATUSES.map(s => <option key={s} className="capitalize">{s}</option>)}
        </select>
      </div>

      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <div className="w-6 h-6 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : clients.length === 0 ? (
          <div className="text-center py-16 text-gray-400">
            <Building2 className="w-8 h-8 mx-auto mb-2 opacity-30" />
            <p className="text-sm">No clients found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm" data-testid="clients-table">
              <thead className="border-b border-gray-100 bg-gray-50">
                <tr>
                  {["Contact", "Company", "Industry", "Phone", "Status", "Assigned To", "Actions"].map(h => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {clients.map(c => (
                  <tr key={c.id} className="border-b border-gray-50 hover:bg-gray-50">
                    <td className="px-4 py-3"><p className="font-medium text-gray-800">{c.name}</p>
                      <p className="text-xs text-gray-400">{c.email}</p></td>
                    <td className="px-4 py-3 text-gray-700 font-medium">{c.company}</td>
                    <td className="px-4 py-3 text-gray-500">{c.industry}</td>
                    <td className="px-4 py-3 text-gray-500">{c.phone}</td>
                    <td className="px-4 py-3"><span className={`text-xs px-2 py-0.5 rounded-full font-medium capitalize ${STATUS_COLOR[c.status] || ""}`}>{c.status}</span></td>
                    <td className="px-4 py-3 text-gray-500">{c.assigned_to}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        <button onClick={() => openEdit(c)} data-testid={`edit-client-${c.id}`}
                          className="p-1.5 rounded hover:bg-blue-50 text-gray-400 hover:text-blue-600"><Edit2 className="w-3.5 h-3.5" /></button>
                        <button onClick={() => handleDelete(c.id)} data-testid={`delete-client-${c.id}`}
                          className="p-1.5 rounded hover:bg-red-50 text-gray-400 hover:text-red-600"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-5 border-b border-gray-100">
              <h2 className="text-base font-semibold text-gray-900">{editClient ? "Edit Client" : "Add Client"}</h2>
              <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-gray-600"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-5 grid grid-cols-2 gap-3">
              <div className="col-span-2"><F label="Contact Name" name="name" /></div>
              <div className="col-span-2"><F label="Company" name="company" /></div>
              <F label="Email" name="email" type="email" />
              <F label="Phone" name="phone" />
              <F label="Industry" name="industry" options={INDUSTRIES} />
              <F label="Status" name="status" options={STATUSES} />
              <F label="Assigned To (Employee ID)" name="assigned_to" />
              <div className="col-span-2"><label className="block text-xs font-medium text-gray-600 mb-1">Notes</label>
                <textarea rows={3} value={form.notes || ""} onChange={e => setForm({ ...form, notes: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none resize-none" /></div>
              {error && <p className="col-span-2 text-sm text-red-600 bg-red-50 rounded p-2">{error}</p>}
              <button onClick={() => setShowModal(false)} className="border border-gray-300 text-gray-700 px-4 py-2 rounded-lg text-sm">Cancel</button>
              <button onClick={handleSave} disabled={saving} data-testid="save-client-btn"
                className="bg-emerald-700 text-white px-4 py-2 rounded-lg text-sm disabled:opacity-50">
                {saving ? "Saving..." : "Save Client"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
