import { Menu, Bell } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useLocation } from "react-router-dom";

const breadcrumbMap = {
  "/": "Dashboard",
  "/hr/attendance": "HR / Attendance",
  "/hr/employees": "HR / Employees",
  "/hr/leave": "HR / Leave Management",
  "/hr/payroll": "HR / Payroll",
  "/hr/shifts": "HR / Shift Scheduling",
  "/hr/appraisal": "HR / Appraisal",
  "/operations/clients": "Operations / Clients",
  "/operations/conversations": "Operations / Conversations",
  "/operations/pipeline": "Operations / Pipeline",
  "/it/tickets": "IT / Tickets",
  "/finance/requests": "Finance / Requests",
  "/notifications": "Notifications",
  "/reports": "Reports & Analytics",
  "/admin/settings": "Admin / Settings",
};

export default function Header({ onMenuClick }) {
  const { user } = useAuth();
  const location = useLocation();
  const title = breadcrumbMap[location.pathname] || "Dashboard";

  return (
    <header className="bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between flex-shrink-0">
      <div className="flex items-center gap-3">
        <button
          onClick={onMenuClick}
          className="lg:hidden p-1.5 rounded-md text-gray-500 hover:bg-gray-100 transition-colors"
          data-testid="menu-toggle-btn"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-sm font-semibold text-gray-900">{title}</h1>
          <p className="text-xs text-gray-400 hidden md:block">
            Echt Environmental Service Limited
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <span className="hidden sm:inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800 capitalize">
          {user?.role?.replace(/_/g, " ")}
        </span>
        <div className="w-8 h-8 rounded-full bg-emerald-700 flex items-center justify-center">
          <span className="text-xs font-semibold text-white">
            {user?.name?.charAt(0)?.toUpperCase() || "U"}
          </span>
        </div>
      </div>
    </header>
  );
}
