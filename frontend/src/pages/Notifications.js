import { useEffect, useState } from "react";
import { Bell, Check, CheckCheck, Info } from "lucide-react";
import api from "../services/api";

export default function Notifications() {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadNotifications();
  }, []);

  const loadNotifications = async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/notifications");
      setNotifications(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const markRead = async (id) => {
    try {
      await api.put(`/notifications/${id}/read`);
      setNotifications((ns) => ns.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    } catch (e) {
      console.error(e);
    }
  };

  const markAllRead = async () => {
    try {
      await api.put("/notifications/read-all");
      setNotifications((ns) => ns.map((n) => ({ ...n, is_read: true })));
    } catch (e) {
      console.error(e);
    }
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const formatTime = (iso) => {
    if (!iso) return "";
    return new Date(iso).toLocaleDateString("en-MY", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <div className="space-y-5 max-w-2xl" data-testid="notifications-page">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Notifications</h1>
          <p className="text-gray-500 text-sm mt-1">
            {unreadCount > 0 ? `${unreadCount} unread` : "All caught up"}
          </p>
        </div>
        {unreadCount > 0 && (
          <button
            onClick={markAllRead}
            data-testid="mark-all-read-btn"
            className="flex items-center gap-2 text-sm text-emerald-700 hover:text-emerald-900 font-medium transition-colors"
          >
            <CheckCheck className="w-4 h-4" />
            Mark all as read
          </button>
        )}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <div className="w-6 h-6 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : notifications.length === 0 ? (
        <div className="bg-white rounded-lg border border-gray-200 p-12 text-center text-gray-400">
          <Bell className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="text-sm font-medium">No notifications yet</p>
          <p className="text-xs mt-1">
            System notifications will appear here when there is activity.
          </p>
        </div>
      ) : (
        <div className="space-y-2" data-testid="notifications-list">
          {notifications.map((n) => (
            <div
              key={n.id}
              className={`bg-white rounded-lg border p-4 flex items-start justify-between gap-3 transition-colors
                ${n.is_read ? "border-gray-200" : "border-emerald-200 bg-emerald-50/40"}`}
              data-testid={`notification-item-${n.id}`}
            >
              <div className="flex items-start gap-3 min-w-0">
                <div
                  className={`w-2 h-2 rounded-full mt-1.5 flex-shrink-0 ${
                    n.is_read ? "bg-gray-300" : "bg-emerald-500"
                  }`}
                />
                <div className="min-w-0">
                  <p
                    className={`text-sm leading-relaxed ${
                      n.is_read ? "text-gray-600" : "text-gray-900 font-medium"
                    }`}
                  >
                    {n.message || n.title || "System notification"}
                  </p>
                  {n.created_at && (
                    <p className="text-xs text-gray-400 mt-0.5">{formatTime(n.created_at)}</p>
                  )}
                </div>
              </div>
              {!n.is_read && (
                <button
                  onClick={() => markRead(n.id)}
                  data-testid={`mark-read-btn-${n.id}`}
                  className="flex-shrink-0 p-1 rounded hover:bg-emerald-100 text-emerald-600 transition-colors"
                  title="Mark as read"
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {notifications.length > 0 && (
        <div className="flex items-center gap-2 text-xs text-gray-400 pt-2">
          <Info className="w-3.5 h-3.5" />
          Showing the last {notifications.length} notifications
        </div>
      )}
    </div>
  );
}
