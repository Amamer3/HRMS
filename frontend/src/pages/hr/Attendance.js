import { useEffect, useState, useCallback } from "react";
import { MapPin, CheckCircle, XCircle, Clock, AlertTriangle, Navigation, LogIn, LogOut } from "lucide-react";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";

export default function Attendance() {
  const { user } = useAuth();
  const [today, setToday] = useState(null);
  const [branches, setBranches] = useState([]);
  const [selectedBranch, setSelectedBranch] = useState("");
  const [location, setLocation] = useState(null);
  const [locationError, setLocationError] = useState("");
  const [gpsLoading, setGpsLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [message, setMessage] = useState(null);
  const [history, setHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [todayRes, branchRes, histRes] = await Promise.all([
        api.get("/attendance/today"),
        api.get("/branches"),
        api.get("/attendance"),
      ]);
      setToday(todayRes.data);
      setBranches(branchRes.data);
      setHistory(histRes.data.slice(0, 15));
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingHistory(false);
    }
  };

  const getGPS = useCallback(() => {
    setGpsLoading(true);
    setLocationError("");
    if (!navigator.geolocation) {
      setLocationError("Geolocation is not supported by your browser.");
      setGpsLoading(false);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy });
        setGpsLoading(false);
      },
      (err) => {
        setLocationError(`GPS error: ${err.message}. Please enable location access.`);
        setGpsLoading(false);
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  }, []);

  const handleCheckIn = async () => {
    if (!location) { getGPS(); return; }
    setActionLoading(true);
    setMessage(null);
    try {
      const res = await api.post("/attendance/checkin", {
        latitude: location.lat,
        longitude: location.lng,
        branch_id: selectedBranch || null,
      });
      setMessage({ type: res.data.is_late ? "warning" : "success", text: res.data.message });
      await loadData();
    } catch (e) {
      setMessage({ type: "error", text: e.response?.data?.detail || "Check-in failed" });
    } finally {
      setActionLoading(false);
    }
  };

  const handleCheckOut = async () => {
    if (!location) { getGPS(); return; }
    setActionLoading(true);
    setMessage(null);
    try {
      const res = await api.post("/attendance/checkout", {
        latitude: location.lat,
        longitude: location.lng,
      });
      setMessage({ type: "success", text: res.data.message });
      await loadData();
    } catch (e) {
      setMessage({ type: "error", text: e.response?.data?.detail || "Check-out failed" });
    } finally {
      setActionLoading(false);
    }
  };

  const isCheckedIn = today?.check_in_time != null;
  const isCheckedOut = today?.check_out_time != null;

  const fmtTime = (iso) => iso ? new Date(iso).toLocaleTimeString("en-MY", { hour: "2-digit", minute: "2-digit" }) : "--:--";

  return (
    <div className="space-y-6 max-w-3xl" data-testid="attendance-page">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">GPS Attendance</h1>
        <p className="text-gray-500 text-sm mt-1">
          {new Date().toLocaleDateString("en-MY", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
        </p>
      </div>

      {/* Today's status */}
      <div className="bg-white rounded-lg border border-gray-200 p-5" data-testid="today-status-card">
        <h2 className="text-sm font-semibold text-gray-700 mb-4">Today's Attendance</h2>
        <div className="grid grid-cols-3 gap-4 text-center">
          <div className="p-3 bg-gray-50 rounded-lg">
            <p className="text-xs text-gray-500 mb-1">Check In</p>
            <p className="text-lg font-bold text-gray-900">{fmtTime(today?.check_in_time)}</p>
            {today?.is_late && <span className="text-xs text-amber-600 font-medium">Late</span>}
          </div>
          <div className="p-3 bg-gray-50 rounded-lg">
            <p className="text-xs text-gray-500 mb-1">Check Out</p>
            <p className="text-lg font-bold text-gray-900">{fmtTime(today?.check_out_time)}</p>
          </div>
          <div className="p-3 bg-gray-50 rounded-lg">
            <p className="text-xs text-gray-500 mb-1">Hours Worked</p>
            <p className="text-lg font-bold text-gray-900">
              {today?.working_hours != null ? `${today.working_hours.toFixed(1)}h` : "--"}
            </p>
          </div>
        </div>
        {today?.is_late && (
          <div className="mt-3 flex items-center gap-2 text-amber-700 bg-amber-50 rounded-lg p-2.5 text-xs">
            <AlertTriangle className="w-4 h-4 flex-shrink-0" />
            Late arrival: {today.minutes_late} minute(s) past threshold
          </div>
        )}
        {today?.geofence_status === "outside" && (
          <div className="mt-2 flex items-center gap-2 text-red-700 bg-red-50 rounded-lg p-2.5 text-xs">
            <XCircle className="w-4 h-4 flex-shrink-0" />
            Checked in outside geofence ({today.distance_from_branch?.toFixed(0)}m from branch)
          </div>
        )}
      </div>

      {/* GPS & Check-in/out */}
      <div className="bg-white rounded-lg border border-gray-200 p-5">
        <h2 className="text-sm font-semibold text-gray-700 mb-4">Location & Actions</h2>

        {/* GPS Status */}
        <div className="mb-4">
          {location ? (
            <div className="flex items-center gap-2 text-emerald-700 bg-emerald-50 rounded-lg p-3 text-sm" data-testid="gps-status-success">
              <CheckCircle className="w-4 h-4 flex-shrink-0" />
              <span>GPS acquired — Lat: {location.lat.toFixed(4)}, Lng: {location.lng.toFixed(4)}
                {location.accuracy && ` (±${Math.round(location.accuracy)}m)`}
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-gray-500 bg-gray-50 rounded-lg p-3 text-sm" data-testid="gps-status-idle">
              <Navigation className="w-4 h-4 flex-shrink-0" />
              <span>Location not acquired yet</span>
            </div>
          )}
          {locationError && (
            <div className="mt-2 text-xs text-red-600 bg-red-50 rounded p-2" data-testid="gps-error">
              {locationError}
            </div>
          )}
          <button
            onClick={getGPS}
            disabled={gpsLoading}
            data-testid="get-location-btn"
            className="mt-3 flex items-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
          >
            <MapPin className="w-4 h-4" />
            {gpsLoading ? "Getting location..." : "Get Current Location"}
          </button>
        </div>

        {/* Branch selector */}
        <div className="mb-5">
          <label className="block text-sm font-medium text-gray-700 mb-1.5">Select Branch (for geofence check)</label>
          <select
            value={selectedBranch}
            onChange={(e) => setSelectedBranch(e.target.value)}
            data-testid="branch-select"
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            <option value="">-- No branch selected --</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>{b.name} (±{b.geofence_radius}m)</option>
            ))}
          </select>
        </div>

        {/* Action buttons */}
        {message && (
          <div className={`mb-4 p-3 rounded-lg text-sm flex items-center gap-2
            ${message.type === "success" ? "bg-emerald-50 text-emerald-700" :
              message.type === "warning" ? "bg-amber-50 text-amber-700" : "bg-red-50 text-red-700"}`}
            data-testid="checkin-message">
            {message.type === "success" ? <CheckCircle className="w-4 h-4" /> :
              message.type === "warning" ? <AlertTriangle className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
            {message.text}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={handleCheckIn}
            disabled={actionLoading || isCheckedIn || gpsLoading}
            data-testid="check-in-btn"
            className="flex items-center justify-center gap-2 py-3 bg-emerald-700 hover:bg-emerald-800 disabled:bg-gray-200 disabled:text-gray-400 text-white font-semibold rounded-xl text-sm transition-colors"
          >
            <LogIn className="w-5 h-5" />
            {!isCheckedIn ? (actionLoading ? "Checking in..." : "Check In") : "Checked In ✓"}
          </button>

          <button
            onClick={handleCheckOut}
            disabled={actionLoading || !isCheckedIn || isCheckedOut || gpsLoading}
            data-testid="check-out-btn"
            className="flex items-center justify-center gap-2 py-3 bg-amber-500 hover:bg-amber-600 disabled:bg-gray-200 disabled:text-gray-400 text-white font-semibold rounded-xl text-sm transition-colors"
          >
            <LogOut className="w-5 h-5" />
            {isCheckedOut ? "Checked Out ✓" : (actionLoading ? "Checking out..." : "Check Out")}
          </button>
        </div>
      </div>

      {/* History */}
      <div className="bg-white rounded-lg border border-gray-200 p-5">
        <h2 className="text-sm font-semibold text-gray-700 mb-4">Recent Attendance History</h2>
        {loadingHistory ? (
          <div className="flex items-center justify-center py-8">
            <div className="w-6 h-6 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : history.length === 0 ? (
          <p className="text-gray-400 text-sm text-center py-8">No attendance records yet</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm" data-testid="attendance-history-table">
              <thead>
                <tr className="border-b border-gray-100 text-xs font-semibold uppercase tracking-wider text-gray-500">
                  <th className="text-left py-2">Date</th>
                  <th className="text-left py-2">Check In</th>
                  <th className="text-left py-2">Check Out</th>
                  <th className="text-left py-2">Hours</th>
                  <th className="text-left py-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {history.map((r) => (
                  <tr key={r.id} className="border-b border-gray-50 hover:bg-gray-50">
                    <td className="py-2.5 font-medium text-gray-800">{r.date}</td>
                    <td className="py-2.5 text-gray-600">{fmtTime(r.check_in_time)}</td>
                    <td className="py-2.5 text-gray-600">{fmtTime(r.check_out_time)}</td>
                    <td className="py-2.5 text-gray-600">{r.working_hours != null ? `${r.working_hours.toFixed(1)}h` : "--"}</td>
                    <td className="py-2.5">
                      {r.is_late
                        ? <span className="text-xs bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full">Late</span>
                        : r.check_in_time
                          ? <span className="text-xs bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full">On time</span>
                          : <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">Absent</span>
                      }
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
