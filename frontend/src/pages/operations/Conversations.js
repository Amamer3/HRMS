import { useEffect, useState } from "react";
import { Plus, X, MessageSquare } from "lucide-react";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";

const CHANNELS = ["Phone Call", "Email", "Video Call", "In-person", "WhatsApp", "Other"];

export default function Conversations() {
  const { user } = useAuth();
  const [clients, setClients] = useState([]);
  const [selectedClient, setSelectedClient] = useState("");
  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ channel: "Phone Call", contact_date: new Date().toISOString().slice(0, 10), summary: "", next_action: "", next_action_date: "" });
  const [saving, setSaving] = useState(false);

  useEffect(() => { api.get("/clients").then(r => setClients(r.data)); }, []);
  useEffect(() => { if (selectedClient) loadConversations(); }, [selectedClient]);

  const loadConversations = async () => {
    setLoading(true);
    const { data } = await api.get(`/conversations?client_id=${selectedClient}`);
    setConversations(data);
    setLoading(false);
  };

  const handleSave = async () => {
    if (!form.summary || !selectedClient) return;
    setSaving(true);
    const client = clients.find(c => c.id === selectedClient);
    try {
      await api.post("/conversations", { ...form, client_id: selectedClient, client_name: client?.company || "" });
      setShowModal(false);
      setForm({ channel: "Phone Call", contact_date: new Date().toISOString().slice(0, 10), summary: "", next_action: "", next_action_date: "" });
      await loadConversations();
    } catch (e) { alert(e.response?.data?.detail || "Failed"); }
    finally { setSaving(false); }
  };

  return (
    <div className="space-y-5" data-testid="conversations-page">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Client Conversations</h1>
          <p className="text-gray-500 text-sm">Log and track client interactions</p>
        </div>
        <button onClick={() => setShowModal(true)} disabled={!selectedClient} data-testid="add-conversation-btn"
          className="flex items-center gap-2 bg-emerald-700 hover:bg-emerald-800 disabled:bg-gray-300 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors">
          <Plus className="w-4 h-4" />Log Conversation
        </button>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">Select Client</label>
        <select value={selectedClient} onChange={e => setSelectedClient(e.target.value)}
          data-testid="client-selector"
          className="w-full max-w-sm border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none">
          <option value="">-- Select a client to view conversations --</option>
          {clients.map(c => <option key={c.id} value={c.id}>{c.name} — {c.company}</option>)}
        </select>
      </div>

      {selectedClient && (
        loading ? (
          <div className="flex items-center justify-center py-16">
            <div className="w-6 h-6 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : conversations.length === 0 ? (
          <div className="bg-white rounded-lg border border-gray-200 p-12 text-center text-gray-400">
            <MessageSquare className="w-8 h-8 mx-auto mb-2 opacity-30" />
            <p className="text-sm">No conversations logged yet for this client</p>
          </div>
        ) : (
          <div className="space-y-3" data-testid="conversations-list">
            {conversations.map((c) => (
              <div key={c.id} className="bg-white rounded-lg border border-gray-200 p-5 hover:border-emerald-200 transition-colors">
                <div className="flex items-start justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <span className="bg-emerald-100 text-emerald-700 text-xs font-medium px-2.5 py-0.5 rounded-full">{c.channel}</span>
                    <span className="text-sm text-gray-500">{c.contact_date}</span>
                  </div>
                  <p className="text-xs text-gray-400">Logged by {c.created_by_name}</p>
                </div>
                <p className="mt-2 text-sm text-gray-700">{c.summary}</p>
                {c.next_action && (
                  <div className="mt-2 flex items-center gap-2 text-xs text-amber-700 bg-amber-50 rounded p-2">
                    <span className="font-medium">Next Action:</span> {c.next_action}
                    {c.next_action_date && <span className="ml-auto">by {c.next_action_date}</span>}
                  </div>
                )}
              </div>
            ))}
          </div>
        )
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md">
            <div className="flex items-center justify-between p-5 border-b border-gray-100">
              <h2 className="text-base font-semibold text-gray-900">Log Conversation</h2>
              <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-gray-600"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div><label className="block text-xs font-medium text-gray-600 mb-1">Channel</label>
                  <select value={form.channel} onChange={e => setForm({ ...form, channel: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none">
                    {CHANNELS.map(c => <option key={c}>{c}</option>)}
                  </select></div>
                <div><label className="block text-xs font-medium text-gray-600 mb-1">Date</label>
                  <input type="date" value={form.contact_date} onChange={e => setForm({ ...form, contact_date: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none" /></div>
              </div>
              <div><label className="block text-xs font-medium text-gray-600 mb-1">Conversation Summary *</label>
                <textarea rows={4} value={form.summary} onChange={e => setForm({ ...form, summary: e.target.value })}
                  placeholder="What was discussed..." data-testid="conversation-summary"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none resize-none" /></div>
              <div><label className="block text-xs font-medium text-gray-600 mb-1">Next Action</label>
                <input value={form.next_action} onChange={e => setForm({ ...form, next_action: e.target.value })}
                  placeholder="What needs to be done next?"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none" /></div>
              <div><label className="block text-xs font-medium text-gray-600 mb-1">Next Action Date</label>
                <input type="date" value={form.next_action_date} onChange={e => setForm({ ...form, next_action_date: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none" /></div>
              <div className="flex gap-3">
                <button onClick={() => setShowModal(false)} className="flex-1 border border-gray-300 text-gray-700 px-4 py-2 rounded-lg text-sm">Cancel</button>
                <button onClick={handleSave} disabled={saving} data-testid="save-conversation-btn"
                  className="flex-1 bg-emerald-700 text-white px-4 py-2 rounded-lg text-sm disabled:opacity-50">
                  {saving ? "Saving..." : "Log Conversation"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
