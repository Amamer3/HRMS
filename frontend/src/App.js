import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import Layout from "./components/Layout/Layout";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Attendance from "./pages/hr/Attendance";
import Employees from "./pages/hr/Employees";
import Leave from "./pages/hr/Leave";
import Payroll from "./pages/hr/Payroll";
import Shifts from "./pages/hr/Shifts";
import Appraisal from "./pages/hr/Appraisal";
import Clients from "./pages/operations/Clients";
import Conversations from "./pages/operations/Conversations";
import Pipeline from "./pages/operations/Pipeline";
import Tickets from "./pages/it/Tickets";
import Requests from "./pages/finance/Requests";
import Notifications from "./pages/Notifications";
import Reports from "./pages/Reports";
import Settings from "./pages/admin/Settings";
import "./App.css";

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-50">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-gray-500 text-sm">Loading...</p>
        </div>
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/" element={<ProtectedRoute><Layout /></ProtectedRoute>}>
            <Route index element={<Dashboard />} />
            <Route path="hr/attendance" element={<Attendance />} />
            <Route path="hr/employees" element={<Employees />} />
            <Route path="hr/leave" element={<Leave />} />
            <Route path="hr/payroll" element={<Payroll />} />
            <Route path="hr/shifts" element={<Shifts />} />
            <Route path="hr/appraisal" element={<Appraisal />} />
            <Route path="operations/clients" element={<Clients />} />
            <Route path="operations/conversations" element={<Conversations />} />
            <Route path="operations/pipeline" element={<Pipeline />} />
            <Route path="it/tickets" element={<Tickets />} />
            <Route path="finance/requests" element={<Requests />} />
            <Route path="notifications" element={<Notifications />} />
            <Route path="reports" element={<Reports />} />
            <Route path="admin/settings" element={<Settings />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
