import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { Users, Clock, Calendar, Ticket, DollarSign, AlertCircle, TrendingUp, CheckCircle } from "lucide-react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";

function StatCard({ label, value, icon: Icon, color, sub, testId }) {
  return (
    <div
      data-testid={testId}
      className="bg-white rounded-lg border border-gray-200 p-5 hover:border-emerald-200 hover:shadow-md transition-all duration-200"
    >
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-1">{label}</p>
          <p className="text-2xl font-bold text-gray-900">{value ?? "—"}</p>
          {sub && <p className="text-xs text-gray-400 mt-1">{sub}</p>}
        </div>
        <div className={`p-2.5 rounded-lg ${color}`}>
          <Icon className="w-5 h-5 text-white" />
        </div>
      </div>
    </div>
  );
}

const LEAVE_BADGE = {
  approved: "bg-emerald-100 text-emerald-700",
  pending: "bg-amber-100 text-amber-700",
  rejected: "bg-red-100 text-red-700",
};

const PRIORITY_BADGE = {
  high: "bg-red-100 text-red-700",
  medium: "bg-amber-100 text-amber-700",
  low: "bg-green-100 text-green-700",
};

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [summary, setSummary] = useState(null);
  const [recentLeave, setRecentLeave] = useState([]);
  const [recentTickets, setRecentTickets] = useState([]);
  const [attendanceChart, setAttendanceChart] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDashboard();
  }, []);

  const loadDashboard = async () => {
    try {
      const [summRes, leaveRes, ticketRes, attRes] = await Promise.all([
        api.get("/reports/summary"),
        api.get("/leave?status=pending"),
        api.get("/tickets?status=open"),
        api.get("/reports/attendance"),
      ]);
      setSummary(summRes.data);
      setRecentLeave(leaveRes.data.slice(0, 5));
      setRecentTickets(ticketRes.data.slice(0, 5));
      setAttendanceChart(attRes.data.slice(-7));
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="dashboard-page">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">
          Good morning, {user?.name?.split(" ")[0]} 👋
        </h1>
        <p className="text-gray-500 text-sm mt-1">Here's what's happening at Echt today.</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="Total Employees" value={summary?.total_employees} icon={Users}
          color="bg-blue-500" testId="stat-total-employees" />
        <StatCard label="Present Today" value={summary?.present_today} icon={CheckCircle}
          color="bg-emerald-600" sub={`${summary?.attendance_rate}% attendance`} testId="stat-present-today" />
        <StatCard label="On Leave" value={summary?.on_leave_today} icon={Calendar}
          color="bg-amber-500" testId="stat-on-leave" />
        <StatCard label="Open Tickets" value={summary?.open_tickets} icon={Ticket}
          color="bg-red-500" testId="stat-open-tickets" />
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="Late Today" value={summary?.late_today} icon={Clock}
          color="bg-orange-500" testId="stat-late-today" />
        <StatCard label="Pending Leave" value={summary?.pending_leave} icon={AlertCircle}
          color="bg-purple-500" testId="stat-pending-leave" />
        <StatCard label="Pending Finance" value={summary?.pending_finance} icon={DollarSign}
          color="bg-indigo-500" testId="stat-pending-finance" />
        <StatCard label="Pipeline Value"
          value={`RM ${(summary?.total_pipeline_value || 0).toLocaleString()}`}
          icon={TrendingUp} color="bg-teal-500" testId="stat-pipeline-value" />
      </div>

      {/* Charts & Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Attendance Chart */}
        <div className="bg-white rounded-lg border border-gray-200 p-5">
          <h2 className="text-sm font-semibold text-gray-900 mb-4">Attendance Trend (Last 7 days)</h2>
          {attendanceChart.length > 0 ? (
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={attendanceChart} margin={{ top: 0, right: 10, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} tickFormatter={(v) => v.slice(5)} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v, name) => [v, name === "present" ? "Present" : "Late"]} />
                <Bar dataKey="present" fill="#059669" radius={[3, 3, 0, 0]} name="present" />
                <Bar dataKey="late" fill="#f59e0b" radius={[3, 3, 0, 0]} name="late" />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex items-center justify-center h-48 text-gray-400 text-sm">
              No attendance data yet
            </div>
          )}
        </div>

        {/* Pending Leave */}
        <div className="bg-white rounded-lg border border-gray-200 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-gray-900">Pending Leave Requests</h2>
            <button onClick={() => navigate("/hr/leave")}
              className="text-xs text-emerald-600 hover:text-emerald-800 font-medium"
              data-testid="view-all-leave-btn">
              View all →
            </button>
          </div>
          {recentLeave.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-8">No pending leave requests</p>
          ) : (
            <div className="space-y-2">
              {recentLeave.map((l) => (
                <div key={l.id} className="flex items-center justify-between p-2.5 bg-gray-50 rounded-lg">
                  <div>
                    <p className="text-sm font-medium text-gray-800">{l.employee_name}</p>
                    <p className="text-xs text-gray-500 capitalize">{l.leave_type} · {l.days} day(s)</p>
                  </div>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${LEAVE_BADGE[l.status] || "bg-gray-100 text-gray-700"}`}>
                    {l.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Tickets */}
      <div className="bg-white rounded-lg border border-gray-200 p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-gray-900">Open IT Tickets</h2>
          <button onClick={() => navigate("/it/tickets")}
            className="text-xs text-emerald-600 hover:text-emerald-800 font-medium"
            data-testid="view-all-tickets-btn">
            View all →
          </button>
        </div>
        {recentTickets.length === 0 ? (
          <p className="text-sm text-gray-400 text-center py-6">No open tickets</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm" data-testid="tickets-table">
              <thead>
                <tr className="border-b border-gray-100">
                  <th className="text-left py-2 text-xs font-semibold uppercase tracking-wider text-gray-500">Ticket</th>
                  <th className="text-left py-2 text-xs font-semibold uppercase tracking-wider text-gray-500">Category</th>
                  <th className="text-left py-2 text-xs font-semibold uppercase tracking-wider text-gray-500">Priority</th>
                  <th className="text-left py-2 text-xs font-semibold uppercase tracking-wider text-gray-500">Created by</th>
                </tr>
              </thead>
              <tbody>
                {recentTickets.map((t) => (
                  <tr key={t.id} className="border-b border-gray-50 hover:bg-gray-50">
                    <td className="py-2.5">
                      <p className="font-medium text-gray-800">{t.ticket_number}</p>
                      <p className="text-xs text-gray-500 truncate max-w-xs">{t.title}</p>
                    </td>
                    <td className="py-2.5 text-gray-600">{t.category}</td>
                    <td className="py-2.5">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${PRIORITY_BADGE[t.priority] || ""}`}>
                        {t.priority}
                      </span>
                    </td>
                    <td className="py-2.5 text-gray-600">{t.created_by_name}</td>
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
