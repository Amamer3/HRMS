import { useEffect, useState } from "react";
import { Plus, X, Star } from "lucide-react";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";

const RATINGS = ["Excellent", "Good", "Satisfactory", "Needs Improvement", "Unsatisfactory"];
const RATING_COLOR = {
  Excellent: "text-emerald-600 bg-emerald-50",
  Good: "text-blue-600 bg-blue-50",
  Satisfactory: "text-amber-600 bg-amber-50",
  "Needs Improvement": "text-orange-600 bg-orange-50",
  Unsatisfactory: "text-red-600 bg-red-50",
};

export default function Appraisal() {
  const { user } = useAuth();
  const [appraisals, setAppraisals] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ period: "", overall_score: 3, performance_rating: "Good", goals_achieved: 0, goals_total: 5, strengths: "", areas_of_improvement: "", comments: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const canCreate = ["super_admin", "hr_admin", "manager"].includes(user?.role);

  useEffect(() => { loadData(); }, []);

  const loadData = async () => {
    setLoading(true);
    const [aRes, eRes] = await Promise.all([api.get("/appraisals"), api.get("/employees")]);
    setAppraisals(aRes.data);
    setEmployees(eRes.data);
    setLoading(false);
  };

  const handleSubmit = async () => {
    setSaving(true);
    setError("");
    try {
      await api.post("/appraisals", form);
      setShowModal(false);
      await loadData();
    } catch (e) {
      setError(e.response?.data?.detail || "Failed");
    } finally { setSaving(false); }
  };

  const currentYear = new Date().getFullYear();
  const periods = [`Q1 ${currentYear}`, `Q2 ${currentYear}`, `Q3 ${currentYear}`, `Q4 ${currentYear}`,
    `Annual ${currentYear}`, `Annual ${currentYear - 1}`];

  return (
    <div className="space-y-5" data-testid="appraisal-page">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Performance Appraisal</h1>
          <p className="text-gray-500 text-sm">{appraisals.length} appraisals</p>
        </div>
        {canCreate && (
          <button onClick={() => setShowModal(true)} data-testid="new-appraisal-btn"
            className="flex items-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors">
            <Plus className="w-4 h-4" />New Appraisal
          </button>
        )}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <div className="w-6 h-6 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : appraisals.length === 0 ? (
        <div className="bg-white rounded-lg border border-gray-200 p-12 text-center text-gray-400">
          <Star className="w-8 h-8 mx-auto mb-2 opacity-30" />
          <p className="text-sm">No appraisals yet</p>
        </div>
      ) : (
        <div className="grid gap-4">
          {appraisals.map((a) => (
            <div key={a.id} className="bg-white rounded-lg border border-gray-200 p-5 hover:border-emerald-200 transition-colors">
              <div className="flex items-start justify-between flex-wrap gap-3">
                <div>
                  <p className="font-semibold text-gray-900">{a.employee_name}</p>
                  <p className="text-xs text-gray-500 mt-0.5">Period: {a.period} · Reviewed by: {a.reviewer_name}</p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-center">
                    <p className="text-2xl font-bold text-gray-900">{a.overall_score}<span className="text-sm text-gray-400">/5</span></p>
                    <p className="text-xs text-gray-400">Score</p>
                  </div>
                  <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${RATING_COLOR[a.performance_rating] || "bg-gray-100 text-gray-700"}`}>
                    {a.performance_rating}
                  </span>
                </div>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-3 text-center">
                <div className="bg-emerald-50 rounded-lg p-2">
                  <p className="text-sm font-bold text-emerald-700">{a.goals_achieved}/{a.goals_total}</p>
                  <p className="text-xs text-gray-500">Goals</p>
                </div>
                <div className="bg-blue-50 rounded-lg p-2 col-span-2 text-left">
                  <p className="text-xs text-gray-500">Strengths</p>
                  <p className="text-xs text-gray-700 mt-0.5">{a.strengths || "—"}</p>
                </div>
              </div>
              {a.comments && (
                <p className="mt-3 text-xs text-gray-500 bg-gray-50 rounded p-2">{a.comments}</p>
              )}
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-5 border-b border-gray-100">
              <h2 className="text-base font-semibold text-gray-900">New Performance Appraisal</h2>
              <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-gray-600"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-5 space-y-4">
              <div><label className="block text-xs font-medium text-gray-600 mb-1">Employee *</label>
                <select value={form.employee_id || ""} onChange={e => setForm({ ...form, employee_id: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none">
                  <option value="">Select employee</option>
                  {employees.map(e => <option key={e.id} value={e.employee_id}>{e.name}</option>)}
                </select></div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="block text-xs font-medium text-gray-600 mb-1">Period *</label>
                  <select value={form.period} onChange={e => setForm({ ...form, period: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none">
                    <option value="">Select period</option>
                    {periods.map(p => <option key={p}>{p}</option>)}
                  </select></div>
                <div><label className="block text-xs font-medium text-gray-600 mb-1">Rating</label>
                  <select value={form.performance_rating} onChange={e => setForm({ ...form, performance_rating: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none">
                    {RATINGS.map(r => <option key={r}>{r}</option>)}
                  </select></div>
              </div>
              <div><label className="block text-xs font-medium text-gray-600 mb-1">Overall Score (1-5)</label>
                <input type="number" min="1" max="5" step="0.1" value={form.overall_score}
                  onChange={e => setForm({ ...form, overall_score: parseFloat(e.target.value) })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none" /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="block text-xs font-medium text-gray-600 mb-1">Goals Achieved</label>
                  <input type="number" min="0" value={form.goals_achieved}
                    onChange={e => setForm({ ...form, goals_achieved: parseInt(e.target.value) || 0 })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none" /></div>
                <div><label className="block text-xs font-medium text-gray-600 mb-1">Total Goals</label>
                  <input type="number" min="0" value={form.goals_total}
                    onChange={e => setForm({ ...form, goals_total: parseInt(e.target.value) || 0 })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none" /></div>
              </div>
              <div><label className="block text-xs font-medium text-gray-600 mb-1">Strengths</label>
                <textarea rows={2} value={form.strengths} onChange={e => setForm({ ...form, strengths: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none resize-none" /></div>
              <div><label className="block text-xs font-medium text-gray-600 mb-1">Areas of Improvement</label>
                <textarea rows={2} value={form.areas_of_improvement} onChange={e => setForm({ ...form, areas_of_improvement: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none resize-none" /></div>
              <div><label className="block text-xs font-medium text-gray-600 mb-1">Comments</label>
                <textarea rows={2} value={form.comments} onChange={e => setForm({ ...form, comments: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none resize-none" /></div>
              {error && <p className="text-sm text-red-600 bg-red-50 rounded p-2">{error}</p>}
              <div className="flex gap-3">
                <button onClick={() => setShowModal(false)} className="flex-1 border border-gray-300 text-gray-700 px-4 py-2 rounded-lg text-sm">Cancel</button>
                <button onClick={handleSubmit} disabled={saving} data-testid="save-appraisal-btn"
                  className="flex-1 bg-emerald-700 text-white px-4 py-2 rounded-lg text-sm disabled:opacity-50">
                  {saving ? "Saving..." : "Save Appraisal"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
