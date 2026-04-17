import { useEffect, useState } from "react";
import { RefreshCw, FileText, X, Printer, Download } from "lucide-react";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";

function PayslipModal({ record, onClose }) {
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const handlePrint = () => window.print();
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md print:shadow-none print:rounded-none" id="payslip-content">
        <div className="flex items-center justify-between p-4 border-b border-gray-100 print:hidden">
          <p className="text-sm font-semibold text-gray-700">Payslip Preview</p>
          <div className="flex items-center gap-2">
            <button onClick={handlePrint} data-testid="print-payslip-btn"
              className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-xs font-medium transition-colors">
              <Printer className="w-3.5 h-3.5" />Print
            </button>
            <button onClick={onClose} className="p-1 rounded hover:bg-gray-100 text-gray-400">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
        <div className="p-6">
          {/* Header */}
          <div className="text-center border-b border-gray-200 pb-4 mb-4">
            <div className="w-10 h-10 bg-emerald-700 rounded-lg mx-auto flex items-center justify-center mb-2">
              <span className="text-white font-bold text-sm">EE</span>
            </div>
            <p className="font-bold text-gray-900">Echt Environmental Service Limited</p>
            <p className="text-xs text-gray-500 mt-0.5">PAYSLIP — {MONTHS[(record.month || 1) - 1]} {record.year}</p>
          </div>
          {/* Employee Info */}
          <div className="grid grid-cols-2 gap-2 mb-4 text-sm">
            <div><span className="text-xs text-gray-400">Employee</span><p className="font-medium text-gray-800">{record.employee_name}</p></div>
            <div><span className="text-xs text-gray-400">ID</span><p className="font-medium text-gray-800">{record.employee_id}</p></div>
            <div><span className="text-xs text-gray-400">Department</span><p className="text-gray-700">{record.department}</p></div>
            <div><span className="text-xs text-gray-400">Period</span><p className="text-gray-700">{MONTHS[(record.month || 1) - 1]} {record.year}</p></div>
          </div>
          {/* Attendance */}
          <div className="bg-gray-50 rounded-lg p-3 mb-4 grid grid-cols-3 gap-2 text-center text-sm">
            <div><p className="text-xs text-gray-400">Present</p><p className="font-semibold text-emerald-700">{record.present_days}</p></div>
            <div><p className="text-xs text-gray-400">Absent</p><p className="font-semibold text-red-500">{record.absent_days}</p></div>
            <div><p className="text-xs text-gray-400">Late</p><p className="font-semibold text-amber-600">{record.late_count}</p></div>
          </div>
          {/* Earnings & Deductions */}
          <table className="w-full text-sm mb-4">
            <thead><tr className="border-b border-gray-100">
              <th className="text-left py-1.5 text-xs font-semibold text-gray-500 uppercase">Description</th>
              <th className="text-right py-1.5 text-xs font-semibold text-gray-500 uppercase">Amount (MYR)</th>
            </tr></thead>
            <tbody>
              <tr className="border-b border-gray-50"><td className="py-1.5 text-gray-700">Base Salary</td><td className="py-1.5 text-right text-gray-900 font-medium">{(record.base_salary || 0).toLocaleString()}</td></tr>
              {(record.bonus || 0) > 0 && <tr className="border-b border-gray-50"><td className="py-1.5 text-emerald-700">Bonus</td><td className="py-1.5 text-right text-emerald-700">+{(record.bonus).toLocaleString()}</td></tr>}
              {(record.late_deductions || 0) > 0 && <tr className="border-b border-gray-50"><td className="py-1.5 text-red-500">Late Deductions</td><td className="py-1.5 text-right text-red-500">-{(record.late_deductions).toFixed(2)}</td></tr>}
              {(record.absence_deductions || 0) > 0 && <tr className="border-b border-gray-50"><td className="py-1.5 text-red-500">Absence Deductions</td><td className="py-1.5 text-right text-red-500">-{(record.absence_deductions).toFixed(2)}</td></tr>}
            </tbody>
          </table>
          {/* Total */}
          <div className="bg-emerald-700 rounded-lg p-3 flex items-center justify-between text-white">
            <span className="font-semibold">Net Salary</span>
            <span className="text-xl font-bold">RM {(record.net_salary || 0).toLocaleString()}</span>
          </div>
          <p className="text-center text-xs text-gray-400 mt-3">This is a computer-generated payslip. No signature required.</p>
        </div>
      </div>
    </div>
  );
}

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
  const [viewPayslip, setViewPayslip] = useState(null);

  const canGenerate = ["super_admin", "hr_admin"].includes(user?.role);

  // CSV Export
  const exportCSV = () => {
    const headers = [
      "Employee ID", "Employee Name", "Department",
      "Base Salary (RM)", "Present Days", "Absent Days", "Late Count",
      "Late Deductions (RM)", "Absence Deductions (RM)", "Total Deductions (RM)",
      "Bonus (RM)", "Net Salary (RM)", "Status"
    ];
    const rows = payrolls.map(p => [
      p.employee_id, p.employee_name, p.department,
      p.base_salary, p.present_days, p.absent_days, p.late_count,
      (p.late_deductions || 0).toFixed(2),
      (p.absence_deductions || 0).toFixed(2),
      (p.total_deductions || 0).toFixed(2),
      p.bonus || 0, (p.net_salary || 0).toFixed(2), p.status
    ]);
    const csvContent = [headers, ...rows]
      .map(row => row.map(v => `"${v}"`).join(","))
      .join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `payroll_${months[month - 1]}_${year}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Print / PDF
  const handlePrintTable = () => window.print();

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
    <>
    <div className="space-y-5" data-testid="payroll-page">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Payroll</h1>
          <p className="text-gray-500 text-sm">{payrolls.length} records for {months[month - 1]} {year}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <select value={month} onChange={(e) => setMonth(Number(e.target.value))} data-testid="payroll-month-select"
            className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none">
            {months.map((m, i) => <option key={i} value={i + 1}>{m}</option>)}
          </select>
          <select value={year} onChange={(e) => setYear(Number(e.target.value))} data-testid="payroll-year-select"
            className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none">
            {years.map(y => <option key={y}>{y}</option>)}
          </select>
          {payrolls.length > 0 && (
            <>
              <button onClick={exportCSV} data-testid="export-csv-btn"
                className="flex items-center gap-1.5 border border-gray-300 text-gray-700 hover:bg-gray-50 px-3 py-2 rounded-lg text-sm font-medium transition-colors">
                <Download className="w-4 h-4" />CSV
              </button>
              <button onClick={handlePrintTable} data-testid="print-payroll-btn"
                className="flex items-center gap-1.5 border border-gray-300 text-gray-700 hover:bg-gray-50 px-3 py-2 rounded-lg text-sm font-medium transition-colors">
                <Printer className="w-4 h-4" />PDF
              </button>
            </>
          )}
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
                  {["Employee", "Department", "Base Salary", "Present", "Absent", "Late", "Deductions", "Net Salary", "Status", "Payslip"].map(h => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {payrolls.map((p) => (
                  <tr key={p.id} className="border-b border-gray-50 hover:bg-gray-50 cursor-pointer"
                    onClick={() => setViewPayslip(p)} data-testid={`payroll-row-${p.id}`}>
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
                    <td className="px-4 py-3">
                      <button onClick={(e) => { e.stopPropagation(); setViewPayslip(p); }}
                        data-testid={`view-payslip-${p.id}`}
                        className="text-xs text-emerald-600 hover:text-emerald-800 font-medium hover:underline">
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
    {viewPayslip && <PayslipModal record={viewPayslip} onClose={() => setViewPayslip(null)} />}
    </>
  );
}
