import { useEffect, useState } from "react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell, Legend
} from "recharts";
import { BarChart3, Calendar, DollarSign } from "lucide-react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";

const TABS = [
  { key: "attendance", label: "Attendance", icon: BarChart3 },
  { key: "leave", label: "Leave", icon: Calendar },
  { key: "payroll", label: "Payroll", icon: DollarSign },
];

const PIE_COLORS = ["#059669", "#3b82f6", "#f59e0b", "#ef4444", "#8b5cf6", "#6b7280"];

const LEAVE_TYPE_LABELS = {
  annual: "Annual Leave",
  sick: "Sick Leave",
  emergency: "Emergency",
  personal: "Personal",
  wfh: "WFH",
  unpaid: "Unpaid",
};

export default function Reports() {
  const { user } = useAuth();
  const [tab, setTab] = useState("attendance");
  const [attendanceData, setAttendanceData] = useState([]);
  const [leaveData, setLeaveData] = useState({ records: [], stats: [], total: 0 });
  const [payrollData, setPayrollData] = useState({ records: [], monthly_summary: [], total: 0 });
  const [loading, setLoading] = useState(false);

  const now = new Date();
  const defaultStart = new Date();
  defaultStart.setDate(defaultStart.getDate() - 30);

  const [attStart, setAttStart] = useState(defaultStart.toISOString().slice(0, 10));
  const [attEnd, setAttEnd] = useState(now.toISOString().slice(0, 10));
  const [leaveYear, setLeaveYear] = useState(now.getFullYear());
  const [payYear, setPayYear] = useState(now.getFullYear());

  const canViewPayroll = ["super_admin", "hr_admin"].includes(user?.role);

  useEffect(() => {
    loadData();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, attStart, attEnd, leaveYear, payYear]);

  const loadData = async () => {
    setLoading(true);
    try {
      if (tab === "attendance") {
        const { data } = await api.get(
          `/reports/attendance?start_date=${attStart}&end_date=${attEnd}`
        );
        setAttendanceData(data);
      } else if (tab === "leave") {
        const { data } = await api.get(`/reports/leave?year=${leaveYear}`);
        setLeaveData(data);
      } else if (tab === "payroll" && canViewPayroll) {
        const { data } = await api.get(`/reports/payroll?year=${payYear}`);
        setPayrollData(data);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const totalPresent = attendanceData.reduce((s, d) => s + (d.present || 0), 0);
  const totalLate = attendanceData.reduce((s, d) => s + (d.late || 0), 0);
  const totalDays = attendanceData.length;

  return (
    <div className="space-y-6" data-testid="reports-page">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Reports & Analytics</h1>
        <p className="text-gray-500 text-sm mt-1">Insights across HR and operations data</p>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-gray-200">
        {TABS.map(({ key, label, icon: Icon }) => {
          if (key === "payroll" && !canViewPayroll) return null;
          return (
            <button
              key={key}
              onClick={() => setTab(key)}
              data-testid={`report-tab-${key}`}
              className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors
                ${tab === key
                  ? "border-emerald-600 text-emerald-700"
                  : "border-transparent text-gray-500 hover:text-gray-700"
                }`}
            >
              <Icon className="w-4 h-4" />
              {label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="w-7 h-7 border-3 border-emerald-600 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <>
          {/* ---- ATTENDANCE ---- */}
          {tab === "attendance" && (
            <div className="space-y-5">
              {/* Date Range Filter */}
              <div className="flex flex-wrap gap-3 items-center bg-white rounded-lg border border-gray-200 p-4">
                <div className="flex items-center gap-2">
                  <label className="text-sm font-medium text-gray-600">From</label>
                  <input
                    type="date"
                    value={attStart}
                    onChange={(e) => setAttStart(e.target.value)}
                    data-testid="att-start-date"
                    className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <label className="text-sm font-medium text-gray-600">To</label>
                  <input
                    type="date"
                    value={attEnd}
                    onChange={(e) => setAttEnd(e.target.value)}
                    data-testid="att-end-date"
                    className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Summary Cards */}
              <div className="grid grid-cols-3 gap-4">
                {[
                  { label: "Days Tracked", value: totalDays, color: "text-gray-900" },
                  { label: "Check-ins", value: totalPresent, color: "text-emerald-700" },
                  { label: "Late Arrivals", value: totalLate, color: "text-amber-600" },
                ].map(({ label, value, color }) => (
                  <div key={label} className="bg-white rounded-lg border border-gray-200 p-4">
                    <p className="text-xs text-gray-500 uppercase font-semibold mb-1">{label}</p>
                    <p className={`text-2xl font-bold ${color}`}>{value}</p>
                  </div>
                ))}
              </div>

              {/* Bar Chart */}
              <div className="bg-white rounded-lg border border-gray-200 p-5">
                <h2 className="text-sm font-semibold text-gray-900 mb-4">Daily Attendance</h2>
                {attendanceData.length > 0 ? (
                  <ResponsiveContainer width="100%" height={280}>
                    <BarChart data={attendanceData} margin={{ top: 0, right: 10, left: -10, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                      <XAxis
                        dataKey="date"
                        tick={{ fontSize: 10 }}
                        tickFormatter={(v) => v.slice(5)}
                      />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip
                        formatter={(v, name) => [
                          v,
                          name === "present" ? "Present" : name === "late" ? "Late" : "Total",
                        ]}
                      />
                      <Bar dataKey="present" fill="#059669" radius={[3, 3, 0, 0]} name="present" />
                      <Bar dataKey="late" fill="#f59e0b" radius={[3, 3, 0, 0]} name="late" />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex items-center justify-center h-56 text-gray-400 text-sm">
                    No attendance data for the selected period
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ---- LEAVE ---- */}
          {tab === "leave" && (
            <div className="space-y-5">
              {/* Year Filter */}
              <div className="flex items-center gap-3 bg-white rounded-lg border border-gray-200 p-4">
                <label className="text-sm font-medium text-gray-600">Year</label>
                <select
                  value={leaveYear}
                  onChange={(e) => setLeaveYear(Number(e.target.value))}
                  data-testid="leave-year-select"
                  className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                >
                  {[now.getFullYear() - 1, now.getFullYear()].map((y) => (
                    <option key={y}>{y}</option>
                  ))}
                </select>
              </div>

              {/* Summary Cards */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[
                  { label: "Total Requests", value: leaveData.total, color: "text-gray-900" },
                  {
                    label: "Approved",
                    value: (leaveData.records || []).filter((r) => r.status === "approved").length,
                    color: "text-emerald-700",
                  },
                  {
                    label: "Pending",
                    value: (leaveData.records || []).filter((r) => r.status === "pending").length,
                    color: "text-amber-600",
                  },
                  {
                    label: "Rejected",
                    value: (leaveData.records || []).filter((r) => r.status === "rejected").length,
                    color: "text-red-600",
                  },
                ].map(({ label, value, color }) => (
                  <div key={label} className="bg-white rounded-lg border border-gray-200 p-4">
                    <p className="text-xs text-gray-500 uppercase font-semibold mb-1">{label}</p>
                    <p className={`text-2xl font-bold ${color}`}>{value}</p>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {/* Pie Chart */}
                <div className="bg-white rounded-lg border border-gray-200 p-5">
                  <h2 className="text-sm font-semibold text-gray-900 mb-4">Leave by Type</h2>
                  {leaveData.stats && leaveData.stats.length > 0 ? (
                    <ResponsiveContainer width="100%" height={260}>
                      <PieChart>
                        <Pie
                          data={leaveData.stats.map((s) => ({
                            ...s,
                            label: LEAVE_TYPE_LABELS[s.type] || s.type,
                          }))}
                          dataKey="count"
                          nameKey="label"
                          cx="50%"
                          cy="50%"
                          outerRadius={85}
                          label={({ label, count }) => `${label}: ${count}`}
                        >
                          {leaveData.stats.map((_, i) => (
                            <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(v, name) => [v, name]} />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="flex items-center justify-center h-56 text-gray-400 text-sm">
                      No leave data for {leaveYear}
                    </div>
                  )}
                </div>

                {/* Recent Records */}
                <div className="bg-white rounded-lg border border-gray-200 p-5">
                  <h2 className="text-sm font-semibold text-gray-900 mb-4">Recent Leave Requests</h2>
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {(leaveData.records || []).slice(0, 12).map((l) => (
                      <div
                        key={l.id}
                        className="flex items-center justify-between py-2 border-b border-gray-50 last:border-0"
                      >
                        <div>
                          <p className="text-sm font-medium text-gray-800">{l.employee_name}</p>
                          <p className="text-xs text-gray-400 capitalize">
                            {LEAVE_TYPE_LABELS[l.leave_type] || l.leave_type} &middot; {l.days} day(s)
                          </p>
                        </div>
                        <span
                          className={`text-xs px-2 py-0.5 rounded-full font-medium capitalize
                          ${l.status === "approved"
                            ? "bg-emerald-100 text-emerald-700"
                            : l.status === "pending"
                            ? "bg-amber-100 text-amber-700"
                            : "bg-red-100 text-red-700"
                          }`}
                        >
                          {l.status}
                        </span>
                      </div>
                    ))}
                    {(!leaveData.records || leaveData.records.length === 0) && (
                      <p className="text-gray-400 text-sm text-center py-8">No records for {leaveYear}</p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ---- PAYROLL ---- */}
          {tab === "payroll" && canViewPayroll && (
            <div className="space-y-5">
              <div className="flex items-center gap-3 bg-white rounded-lg border border-gray-200 p-4">
                <label className="text-sm font-medium text-gray-600">Year</label>
                <select
                  value={payYear}
                  onChange={(e) => setPayYear(Number(e.target.value))}
                  data-testid="payroll-year-report-select"
                  className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                >
                  {[now.getFullYear() - 1, now.getFullYear()].map((y) => (
                    <option key={y}>{y}</option>
                  ))}
                </select>
              </div>

              {payrollData.monthly_summary && payrollData.monthly_summary.length > 0 ? (
                <>
                  {/* Chart */}
                  <div className="bg-white rounded-lg border border-gray-200 p-5">
                    <h2 className="text-sm font-semibold text-gray-900 mb-4">
                      Monthly Payroll — {payYear}
                    </h2>
                    <ResponsiveContainer width="100%" height={280}>
                      <BarChart
                        data={payrollData.monthly_summary}
                        margin={{ top: 0, right: 10, left: 10, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                        <XAxis dataKey="period" tick={{ fontSize: 11 }} />
                        <YAxis
                          tick={{ fontSize: 11 }}
                          tickFormatter={(v) => `RM${(v / 1000).toFixed(0)}k`}
                        />
                        <Tooltip
                          formatter={(v) => [`RM ${(v || 0).toLocaleString()}`, ""]}
                        />
                        <Legend />
                        <Bar
                          dataKey="total_gross"
                          fill="#3b82f6"
                          radius={[3, 3, 0, 0]}
                          name="Gross"
                        />
                        <Bar
                          dataKey="total_net"
                          fill="#059669"
                          radius={[3, 3, 0, 0]}
                          name="Net"
                        />
                        <Bar
                          dataKey="total_deductions"
                          fill="#ef4444"
                          radius={[3, 3, 0, 0]}
                          name="Deductions"
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  {/* Monthly Summary Table */}
                  <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
                    <table className="w-full text-sm" data-testid="payroll-summary-table">
                      <thead className="border-b border-gray-100 bg-gray-50">
                        <tr>
                          {["Period", "Employees", "Total Gross", "Total Deductions", "Total Net"].map(
                            (h) => (
                              <th
                                key={h}
                                className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500"
                              >
                                {h}
                              </th>
                            )
                          )}
                        </tr>
                      </thead>
                      <tbody>
                        {payrollData.monthly_summary.map((m) => (
                          <tr key={m.period} className="border-b border-gray-50 hover:bg-gray-50">
                            <td className="px-4 py-3 font-medium text-gray-800">{m.period}</td>
                            <td className="px-4 py-3 text-gray-600">{m.count}</td>
                            <td className="px-4 py-3 text-gray-700">
                              RM {(m.total_gross || 0).toLocaleString()}
                            </td>
                            <td className="px-4 py-3 text-red-600">
                              RM {(m.total_deductions || 0).toFixed(2)}
                            </td>
                            <td className="px-4 py-3 font-semibold text-emerald-700">
                              RM {(m.total_net || 0).toLocaleString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              ) : (
                <div className="bg-white rounded-lg border border-gray-200 p-12 text-center text-gray-400">
                  <DollarSign className="w-10 h-10 mx-auto mb-3 opacity-30" />
                  <p className="text-sm font-medium">No payroll data for {payYear}</p>
                  <p className="text-xs mt-1">
                    Generate payroll from the Payroll page first.
                  </p>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
