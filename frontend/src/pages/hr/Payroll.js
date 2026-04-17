import { useEffect, useState } from "react";
import { RefreshCw, FileText } from "lucide-react";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";

const STATUS_BADGE = {
  generated: "bg-blue-100 text-blue-700",
  processed: "bg-emerald-100 text-emerald-700",
  draft: "bg-gray-100 text-gray-600",
};

export default function Payroll() {
  const { user } = useAuth();
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [payrolls, setPayrolls] = useState([]);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [message, setMessage] = useState("");

  const canGenerate = ["super_admin", "hr_admin"].includes(user?.role);

  useEffect(() => { loadPayroll(); }, [month, year]);

  const loadPayroll = async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/payroll?month=${month}&year=${year}`);
      setPayrolls(data);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const handleGenerate = async () => {
    if (!window.confirm(`Generate payroll for ${month}/${year}?`)) return;
    setGenerating(true);
    setMessage("");
    try {
      const { data } = await api.post(`/payroll/generate?month=${month}&year=${year}`);
      setMessage(`✓ ${data.message}`);
      await loadPayroll();
    } catch (e) {
      setMessage("Error: " + (e.response?.data?.detail || "Failed"));
    } finally { setGenerating(false); }
  };

  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const years = [now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1];
  const total_net = payrolls.reduce((s, p) => s + (p.net_salary || 0), 0);
  const total_deductions = payrolls.reduce((s, p) => s + (p.total_deductions || 0), 0);

  return (
    <div className="space-y-5" data-testid="payroll-page">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Payroll</h1>
          <p className="text-gray-500 text-sm">{payrolls.length} records for {months[month - 1]} {year}</p>
        </div>
        <div className="flex gap-2">
          <select value={month} onChange={(e) => setMonth(Number(e.target.value))} data-testid="payroll-month-select"
            className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none">
            {months.map((m, i) => <option key={i} value={i + 1}>{m}</option>)}
          </select>
          <select value={year} onChange={(e) => setYear(Number(e.target.value))} data-testid="payroll-year-select"
            className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none">
            {years.map(y => <option key={y}>{y}</option>)}
          </select>
          {canGenerate && (
            <button onClick={handleGenerate} disabled={generating} data-testid="generate-payroll-btn"
              className="flex items-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50">
              <RefreshCw className={`w-4 h-4 ${generating ? "animate-spin" : ""}`} />
              {generating ? "Generating..." : "Generate"}
            </button>
          )}
        </div>
      </div>

      {message && (
        <div className={`p-3 rounded-lg text-sm ${message.startsWith("✓") ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}
          data-testid="payroll-message">
          {message}
        </div>
      )}

      {/* Summary */}
      {payrolls.length > 0 && (
        <div className="grid grid-cols-3 gap-4">
          <div className="bg-white rounded-lg border border-gray-200 p-4">
            <p className="text-xs text-gray-500 uppercase font-semibold mb-1">Total Gross</p>
            <p className="text-xl font-bold text-gray-900">RM {payrolls.reduce((s, p) => s + (p.base_salary || 0), 0).toLocaleString()}</p>
          </div>
          <div className="bg-white rounded-lg border border-gray-200 p-4">
            <p className="text-xs text-gray-500 uppercase font-semibold mb-1">Total Deductions</p>
            <p className="text-xl font-bold text-red-600">RM {total_deductions.toLocaleString()}</p>
          </div>
          <div className="bg-white rounded-lg border border-gray-200 p-4">
            <p className="text-xs text-gray-500 uppercase font-semibold mb-1">Total Net Pay</p>
            <p className="text-xl font-bold text-emerald-700">RM {total_net.toLocaleString()}</p>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <div className="w-6 h-6 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : payrolls.length === 0 ? (
          <div className="text-center py-16 text-gray-400">
            <FileText className="w-8 h-8 mx-auto mb-2 opacity-30" />
            <p className="text-sm">No payroll generated for this period</p>
            {canGenerate && <p className="text-xs mt-1">Click "Generate" to create payroll records</p>}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm" data-testid="payroll-table">
              <thead className="border-b border-gray-100 bg-gray-50">
                <tr>
                  {["Employee", "Department", "Base Salary", "Present", "Absent", "Late", "Deductions", "Net Salary", "Status"].map(h => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {payrolls.map((p) => (
                  <tr key={p.id} className="border-b border-gray-50 hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <p className="font-medium text-gray-800">{p.employee_name}</p>
                      <p className="text-xs text-gray-400">{p.employee_id}</p>
                    </td>
                    <td className="px-4 py-3 text-gray-600">{p.department}</td>
                    <td className="px-4 py-3 text-gray-700">RM {(p.base_salary || 0).toLocaleString()}</td>
                    <td className="px-4 py-3 text-gray-600">{p.present_days}</td>
                    <td className="px-4 py-3 text-red-500">{p.absent_days}</td>
                    <td className="px-4 py-3 text-amber-600">{p.late_count}</td>
                    <td className="px-4 py-3 text-red-600">RM {(p.total_deductions || 0).toFixed(2)}</td>
                    <td className="px-4 py-3 font-semibold text-emerald-700">RM {(p.net_salary || 0).toLocaleString()}</td>
                    <td className="px-4 py-3">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_BADGE[p.status] || "bg-gray-100"}`}>
                        {p.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
