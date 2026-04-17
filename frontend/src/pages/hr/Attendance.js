import { useEffect, useState, useCallback } from "react";
import {
  MapPin, CheckCircle, XCircle, Clock, AlertTriangle,
  Navigation, LogIn, LogOut, Wifi, WifiOff,
} from "lucide-react";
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
        setLocation({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        });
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

  const fmtTime = (iso) =>
    iso
      ? new Date(iso).toLocaleTimeString("en-MY", { hour: "2-digit", minute: "2-digit" })
      : "--:--";

  const dateLabel = new Date().toLocaleDateString("en-MY", {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
  });

  return (
    <div className="space-y-4 max-w-2xl" data-testid="attendance-page">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">GPS Attendance</h1>
        <p className="text-gray-500 text-sm mt-0.5">{dateLabel}</p>
      </div>

      {/* Today's status — stacks on mobile */}
      <div className="bg-white rounded-xl border border-gray-200 p-4 sm:p-5" data-testid="today-status-card">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-3">
          Today's Attendance
        </h2>
        <div className="grid grid-cols-3 gap-2 sm:gap-4">
          <div className="rounded-lg bg-gray-50 p-3 text-center">
            <p className="text-xs text-gray-400 mb-1">Check In</p>
            <p className="text-base sm:text-lg font-bold text-gray-900">{fmtTime(today?.check_in_time)}</p>
            {today?.is_late && (
              <span className="text-xs text-amber-600 font-medium leading-tight">Late</span>
            )}
          </div>
          <div className="rounded-lg bg-gray-50 p-3 text-center">
            <p className="text-xs text-gray-400 mb-1">Check Out</p>
            <p className="text-base sm:text-lg font-bold text-gray-900">{fmtTime(today?.check_out_time)}</p>
          </div>
          <div className="rounded-lg bg-gray-50 p-3 text-center">
            <p className="text-xs text-gray-400 mb-1">Hours</p>
            <p className="text-base sm:text-lg font-bold text-gray-900">
              {today?.working_hours != null ? `${today.working_hours.toFixed(1)}h` : "--"}
            </p>
          </div>
        </div>

        {today?.is_late && (
          <div className="mt-3 flex items-center gap-2 text-amber-700 bg-amber-50 rounded-lg p-2.5 text-xs">
            <AlertTriangle className="w-4 h-4 flex-shrink-0" />
            Late by {today.minutes_late} minute(s) past threshold
          </div>
        )}
        {today?.geofence_status === "outside" && (
          <div className="mt-2 flex items-center gap-2 text-red-700 bg-red-50 rounded-lg p-2.5 text-xs">
            <XCircle className="w-4 h-4 flex-shrink-0" />
            Outside geofence ({today.distance_from_branch?.toFixed(0)}m from branch)
          </div>
        )}
        {isCheckedIn && !isCheckedOut && (
          <div className="mt-2 flex items-center gap-2 text-emerald-700 bg-emerald-50 rounded-lg p-2.5 text-xs">
            <CheckCircle className="w-4 h-4 flex-shrink-0" />
            You are checked in. Remember to check out before leaving.
          </div>
        )}
        {isCheckedOut && (
          <div className="mt-2 flex items-center gap-2 text-blue-700 bg-blue-50 rounded-lg p-2.5 text-xs">
            <Clock className="w-4 h-4 flex-shrink-0" />
            Work day complete — {today.working_hours?.toFixed(1)}h recorded
          </div>
        )}
      </div>

      {/* GPS & Check-in panel */}
      <div className="bg-white rounded-xl border border-gray-200 p-4 sm:p-5">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-4">
          Location & Actions
        </h2>

        {/* GPS status — full width, prominent */}
        <div className="mb-4">
          {location ? (
            <div
              className="flex items-start gap-3 text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl p-3.5"
              data-testid="gps-status-success"
            >
              <div className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                <Wifi className="w-4 h-4 text-emerald-600" />
              </div>
              <div>
                <p className="text-sm font-semibold">Location acquired</p>
                <p className="text-xs text-emerald-600 mt-0.5">
                  {location.lat.toFixed(5)}, {location.lng.toFixed(5)}
                  {location.accuracy && ` · ±${Math.round(location.accuracy)}m`}
                </p>
              </div>
            </div>
          ) : (
            <div
              className="flex items-start gap-3 text-gray-500 bg-gray-50 border border-gray-200 rounded-xl p-3.5"
              data-testid="gps-status-idle"
            >
              <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                <WifiOff className="w-4 h-4 text-gray-400" />
              </div>
              <div>
                <p className="text-sm font-medium">Location not acquired</p>
                <p className="text-xs text-gray-400 mt-0.5">
                  Tap "Get Location" to capture your GPS coordinates
                </p>
              </div>
            </div>
          )}

          {locationError && (
            <div className="mt-2 text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg p-3" data-testid="gps-error">
              <p className="font-medium mb-0.5">Location Error</p>
              {locationError}
            </div>
          )}

          {/* Full-width GPS button — large on mobile */}
          <button
            onClick={getGPS}
            disabled={gpsLoading}
            data-testid="get-location-btn"
            className="mt-3 w-full flex items-center justify-center gap-2 py-3 sm:py-2.5 bg-gray-100 hover:bg-gray-200 active:bg-gray-300 text-gray-700 rounded-xl text-sm font-medium transition-colors disabled:opacity-50"
          >
            <MapPin className="w-4 h-4" />
            {gpsLoading ? "Acquiring location..." : location ? "Refresh Location" : "Get Current Location"}
          </button>
        </div>

        {/* Branch selector */}
        <div className="mb-5">
          <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">
            Branch (for geofence check)
          </label>
          <select
            value={selectedBranch}
            onChange={(e) => setSelectedBranch(e.target.value)}
            data-testid="branch-select"
            className="w-full border border-gray-300 rounded-xl px-3 py-3 sm:py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
          >
            <option value="">-- No branch selected --</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name} (±{b.geofence_radius}m)
              </option>
            ))}
          </select>
        </div>

        {/* Feedback message */}
        {message && (
          <div
            className={`mb-4 p-3.5 rounded-xl text-sm flex items-start gap-2.5
            ${message.type === "success"
              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
              : message.type === "warning"
              ? "bg-amber-50 text-amber-700 border border-amber-200"
              : "bg-red-50 text-red-700 border border-red-200"
            }`}
            data-testid="checkin-message"
          >
            {message.type === "success" ? (
              <CheckCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
            ) : message.type === "warning" ? (
              <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
            ) : (
              <XCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
            )}
            <span>{message.text}</span>
          </div>
        )}

        {/* Check In / Check Out — BIG buttons for mobile */}
        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={handleCheckIn}
            disabled={actionLoading || isCheckedIn || gpsLoading}
            data-testid="check-in-btn"
            className="flex flex-col items-center justify-center gap-1 py-4 sm:py-3 bg-emerald-700 hover:bg-emerald-800 active:bg-emerald-900 disabled:bg-gray-200 disabled:text-gray-400 text-white font-semibold rounded-xl text-sm transition-colors"
          >
            <LogIn className="w-5 h-5" />
            <span>{!isCheckedIn ? (actionLoading ? "Checking in..." : "Check In") : "Checked In ✓"}</span>
          </button>

          <button
            onClick={handleCheckOut}
            disabled={actionLoading || !isCheckedIn || isCheckedOut || gpsLoading}
            data-testid="check-out-btn"
            className="flex flex-col items-center justify-center gap-1 py-4 sm:py-3 bg-amber-500 hover:bg-amber-600 active:bg-amber-700 disabled:bg-gray-200 disabled:text-gray-400 text-white font-semibold rounded-xl text-sm transition-colors"
          >
            <LogOut className="w-5 h-5" />
            <span>{isCheckedOut ? "Checked Out ✓" : actionLoading ? "Checking out..." : "Check Out"}</span>
          </button>
        </div>

        {!location && !gpsLoading && (
          <p className="text-xs text-gray-400 text-center mt-2">
            Get your location first, then use the buttons above
          </p>
        )}
      </div>

      {/* Attendance History */}
      <div className="bg-white rounded-xl border border-gray-200 p-4 sm:p-5">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-4">
          Recent History
        </h2>
        {loadingHistory ? (
          <div className="flex items-center justify-center py-8">
            <div className="w-6 h-6 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : history.length === 0 ? (
          <p className="text-gray-400 text-sm text-center py-8">No attendance records yet</p>
        ) : (
          <div className="overflow-x-auto -mx-4 sm:mx-0">
            <table className="w-full text-sm min-w-[480px] sm:min-w-0" data-testid="attendance-history-table">
              <thead>
                <tr className="border-b border-gray-100 text-xs font-semibold uppercase tracking-wider text-gray-400">
                  <th className="text-left px-4 sm:px-0 py-2">Date</th>
                  <th className="text-left px-2 py-2">In</th>
                  <th className="text-left px-2 py-2">Out</th>
                  <th className="text-left px-2 py-2">Hours</th>
                  <th className="text-left px-2 py-2 pr-4 sm:pr-0">Status</th>
                </tr>
              </thead>
              <tbody>
                {history.map((r) => (
                  <tr key={r.id} className="border-b border-gray-50 hover:bg-gray-50">
                    <td className="px-4 sm:px-0 py-3 font-medium text-gray-800">{r.date}</td>
                    <td className="px-2 py-3 text-gray-600">{fmtTime(r.check_in_time)}</td>
                    <td className="px-2 py-3 text-gray-600">{fmtTime(r.check_out_time)}</td>
                    <td className="px-2 py-3 text-gray-600">
                      {r.working_hours != null ? `${r.working_hours.toFixed(1)}h` : "--"}
                    </td>
                    <td className="px-2 py-3 pr-4 sm:pr-0">
                      {r.is_late ? (
                        <span className="text-xs bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full whitespace-nowrap">
                          Late
                        </span>
                      ) : r.check_in_time ? (
                        <span className="text-xs bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full whitespace-nowrap">
                          On time
                        </span>
                      ) : (
                        <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full whitespace-nowrap">
                          Absent
                        </span>
                      )}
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
