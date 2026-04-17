import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import {
  LayoutDashboard, Clock, Users, Calendar, DollarSign, GitBranch, Award,
  Building2, MessageSquare, TrendingUp, Ticket, FileText, Bell, BarChart3,
  Settings, LogOut, X, Leaf
} from "lucide-react";

const LOGO_URL = "https://static.prod-images.emergentagent.com/jobs/72e437af-cda5-4458-8af4-6825629226a8/images/6901339633feb82747070b867c5ae1153dd9e828a682e359c586ae874249cb03.png";

const nav = [
  { label: "Dashboard", path: "/", icon: LayoutDashboard, exact: true },
  {
    section: "HR",
    items: [
      { label: "Attendance", path: "/hr/attendance", icon: Clock },
      { label: "Employees", path: "/hr/employees", icon: Users },
      { label: "Leave", path: "/hr/leave", icon: Calendar },
      { label: "Payroll", path: "/hr/payroll", icon: DollarSign },
      { label: "Shifts", path: "/hr/shifts", icon: GitBranch },
      { label: "Appraisal", path: "/hr/appraisal", icon: Award },
    ]
  },
  {
    section: "Operations",
    items: [
      { label: "Clients", path: "/operations/clients", icon: Building2 },
      { label: "Conversations", path: "/operations/conversations", icon: MessageSquare },
      { label: "Pipeline", path: "/operations/pipeline", icon: TrendingUp },
    ]
  },
  {
    section: "IT",
    items: [
      { label: "Tickets", path: "/it/tickets", icon: Ticket },
    ]
  },
  {
    section: "Finance",
    items: [
      { label: "Requests", path: "/finance/requests", icon: FileText },
    ]
  },
  { label: "Reports", path: "/reports", icon: BarChart3 },
  { label: "Notifications", path: "/notifications", icon: Bell },
];

const adminNav = { label: "Settings", path: "/admin/settings", icon: Settings };

export default function Sidebar({ onClose }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  const isAdmin = user?.role === "super_admin" || user?.role === "hr_admin";

  return (
    <div className="h-full flex flex-col bg-white border-r border-gray-200 w-64">
      {/* Logo */}
      <div className="flex items-center justify-between px-4 py-4 border-b border-gray-100">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-emerald-700 rounded-lg flex items-center justify-center">
            <Leaf className="w-4 h-4 text-white" />
          </div>
          <div>
            <p className="text-sm font-bold text-gray-900 leading-tight">Echt</p>
            <p className="text-xs text-emerald-700 leading-tight">HR System</p>
          </div>
        </div>
        <button onClick={onClose} className="lg:hidden p-1 rounded text-gray-400 hover:text-gray-600" data-testid="sidebar-close-btn">
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-0.5">
        {nav.map((item, i) => {
          if (item.section) {
            return (
              <div key={i} className="mt-3">
                <p className="text-xs font-semibold uppercase tracking-widest text-gray-400 px-3 mb-1.5">
                  {item.section}
                </p>
                {item.items.map((sub) => (
                  <NavLink
                    key={sub.path}
                    to={sub.path}
                    onClick={onClose}
                    data-testid={`nav-${sub.label.toLowerCase().replace(/\s+/g, "-")}`}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 px-3 py-2 rounded-md text-sm transition-colors duration-150
                      ${isActive
                        ? "bg-emerald-50 text-emerald-700 font-medium border-l-2 border-emerald-600"
                        : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
                      }`
                    }
                  >
                    <sub.icon className="w-4 h-4 flex-shrink-0" />
                    {sub.label}
                  </NavLink>
                ))}
              </div>
            );
          }
          return (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.exact}
              onClick={onClose}
              data-testid={`nav-${item.label.toLowerCase()}`}
              className={({ isActive }) =>
                `flex items-center gap-2.5 px-3 py-2 rounded-md text-sm transition-colors duration-150
                ${isActive
                  ? "bg-emerald-50 text-emerald-700 font-medium border-l-2 border-emerald-600"
                  : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
                }`
              }
            >
              <item.icon className="w-4 h-4 flex-shrink-0" />
              {item.label}
            </NavLink>
          );
        })}

        {isAdmin && (
          <NavLink
            to={adminNav.path}
            onClick={onClose}
            data-testid="nav-settings"
            className={({ isActive }) =>
              `flex items-center gap-2.5 px-3 py-2 rounded-md text-sm transition-colors duration-150 mt-3
              ${isActive
                ? "bg-emerald-50 text-emerald-700 font-medium border-l-2 border-emerald-600"
                : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
              }`
            }
          >
            <adminNav.icon className="w-4 h-4 flex-shrink-0" />
            {adminNav.label}
          </NavLink>
        )}
      </nav>

      {/* User footer */}
      <div className="border-t border-gray-100 p-3">
        <div className="flex items-center gap-2 mb-2">
          <div className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center flex-shrink-0">
            <span className="text-xs font-semibold text-emerald-700">
              {user?.name?.charAt(0)?.toUpperCase() || "U"}
            </span>
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium text-gray-900 truncate">{user?.name}</p>
            <p className="text-xs text-gray-500 capitalize truncate">
              {user?.role?.replace(/_/g, " ")}
            </p>
          </div>
        </div>
        <button
          onClick={handleLogout}
          data-testid="logout-btn"
          className="flex items-center gap-2 w-full px-2 py-1.5 text-sm text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
        >
          <LogOut className="w-4 h-4" />
          Sign out
        </button>
      </div>
    </div>
  );
}
