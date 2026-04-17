import { useEffect, useState } from "react";
import { Plus, X, TrendingUp } from "lucide-react";
import api from "../../services/api";

const STAGES = [
  { key: "discovery", label: "Discovery", color: "bg-gray-100 border-gray-200" },
  { key: "proposal", label: "Proposal", color: "bg-blue-50 border-blue-200" },
  { key: "negotiation", label: "Negotiation", color: "bg-amber-50 border-amber-200" },
  { key: "closed_won", label: "Closed Won", color: "bg-emerald-50 border-emerald-200" },
  { key: "closed_lost", label: "Closed Lost", color: "bg-red-50 border-red-200" },
];
const STAGE_BADGE = {
  discovery: "bg-gray-100 text-gray-700",
  proposal: "bg-blue-100 text-blue-700",
  negotiation: "bg-amber-100 text-amber-700",
  closed_won: "bg-emerald-100 text-emerald-700",
  closed_lost: "bg-red-100 text-red-700",
};

export default function Pipeline() {
  const [deals, setDeals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editDeal, setEditDeal] = useState(null);
  const [form, setForm] = useState({ stage: "discovery", deal_value: 0, probability: 30 });
  const [saving, setSaving] = useState(false);

  useEffect(() => { loadDeals(); }, []);

  const loadDeals = async () => {
    setLoading(true);
    const { data } = await api.get("/pipeline");
    setDeals(data);
    setLoading(false);
  };

  const openAdd = () => { setEditDeal(null); setForm({ stage: "discovery", deal_value: 0, probability: 30 }); setShowModal(true); };
  const openEdit = (d) => { setEditDeal(d); setForm({ ...d }); setShowModal(true); };

  const handleSave = async () => {
    setSaving(true);
    try {
      if (editDeal) await api.put(`/pipeline/${editDeal.id}`, form);
      else await api.post("/pipeline", form);
      setShowModal(false);
      await loadDeals();
    } catch (e) { alert(e.response?.data?.detail || "Failed"); }
    finally { setSaving(false); }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this deal?")) return;
    await api.delete(`/pipeline/${id}`);
    await loadDeals();
  };

  const updateStage = async (id, stage) => {
    await api.put(`/pipeline/${id}`, { stage });
    await loadDeals();
  };

  const totalActive = deals.filter(d => !["closed_won", "closed_lost"].includes(d.stage)).reduce((s, d) => s + (d.deal_value || 0), 0);
  const totalWon = deals.filter(d => d.stage === "closed_won").reduce((s, d) => s + (d.deal_value || 0), 0);

  const F = ({ label, name, type = "text" }) => (
    <div>
      <label className="block text-xs font-medium text-gray-600 mb-1">{label}</label>
      <input type={type} value={form[name] || ""} onChange={e => setForm({ ...form, [name]: type === "number" ? Number(e.target.value) : e.target.value })}
        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none" />
    </div>
  );

  return (
    <div className="space-y-5" data-testid="pipeline-page">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Sales Pipeline</h1>
          <p className="text-gray-500 text-sm">{deals.length} deals · Active: RM {totalActive.toLocaleString()} · Won: RM {totalWon.toLocaleString()}</p>
        </div>
        <button onClick={openAdd} data-testid="add-deal-btn"
          className="flex items-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors">
          <Plus className="w-4 h-4" />Add Deal
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <div className="w-6 h-6 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4" data-testid="pipeline-board">
          {STAGES.map(stage => {
            const stageDeals = deals.filter(d => d.stage === stage.key);
            return (
              <div key={stage.key} className={`rounded-lg border p-3 min-h-48 ${stage.color}`}>
                <div className="flex items-center justify-between mb-3">
                  <p className="text-xs font-semibold text-gray-700 uppercase tracking-wider">{stage.label}</p>
                  <span className="text-xs bg-white rounded-full px-1.5 py-0.5 font-medium text-gray-600">{stageDeals.length}</span>
                </div>
                <div className="space-y-2">
                  {stageDeals.map(deal => (
                    <div key={deal.id} className="bg-white rounded-lg border border-gray-200 p-3 shadow-sm hover:shadow-md transition-shadow cursor-pointer"
                      onClick={() => openEdit(deal)} data-testid={`deal-card-${deal.id}`}>
                      <p className="text-xs font-semibold text-gray-800 leading-tight">{deal.title}</p>
                      <p className="text-xs text-gray-500 mt-0.5">{deal.client_name}</p>
                      <p className="text-sm font-bold text-emerald-700 mt-1">RM {(deal.deal_value || 0).toLocaleString()}</p>
                      <div className="flex items-center justify-between mt-1.5">
                        <span className="text-xs text-gray-400">{deal.probability}%</span>
                        <span className="text-xs text-gray-400">{deal.expected_close}</span>
                      </div>
                    </div>
                  ))}
                  {stageDeals.length === 0 && (
                    <p className="text-xs text-gray-300 text-center py-4">No deals</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-5 border-b border-gray-100">
              <h2 className="text-base font-semibold text-gray-900">{editDeal ? "Edit Deal" : "Add Deal"}</h2>
              <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-gray-600"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-5 space-y-3">
              <F label="Deal Title" name="title" />
              <F label="Client / Company" name="client_name" />
              <div><label className="block text-xs font-medium text-gray-600 mb-1">Stage</label>
                <select value={form.stage} onChange={e => setForm({ ...form, stage: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none">
                  {STAGES.map(s => <option key={s.key} value={s.key}>{s.label}</option>)}
                </select></div>
              <div className="grid grid-cols-2 gap-3">
                <F label="Deal Value (RM)" name="deal_value" type="number" />
                <F label="Probability (%)" name="probability" type="number" />
              </div>
              <F label="Expected Close Date" name="expected_close" type="date" />
              <F label="Assigned To (Employee ID)" name="assigned_to" />
              <div><label className="block text-xs font-medium text-gray-600 mb-1">Notes</label>
                <textarea rows={3} value={form.notes || ""} onChange={e => setForm({ ...form, notes: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none resize-none" /></div>
              <div className="flex gap-3 pt-2">
                {editDeal && (
                  <button onClick={() => { handleDelete(editDeal.id); setShowModal(false); }}
                    className="px-3 py-2 bg-red-50 hover:bg-red-100 text-red-600 rounded-lg text-sm">Delete</button>
                )}
                <button onClick={() => setShowModal(false)} className="flex-1 border border-gray-300 text-gray-700 px-4 py-2 rounded-lg text-sm">Cancel</button>
                <button onClick={handleSave} disabled={saving} data-testid="save-deal-btn"
                  className="flex-1 bg-emerald-700 text-white px-4 py-2 rounded-lg text-sm disabled:opacity-50">
                  {saving ? "Saving..." : "Save Deal"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
