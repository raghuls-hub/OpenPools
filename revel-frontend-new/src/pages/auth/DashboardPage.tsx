import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { accountsApi, eventsApi, ticketsApi } from "../../api/client";
import { useAuthStore } from "../../stores/authStore";
import { User, Calendar, Ticket, Bell, Settings, Building2, ChevronRight } from "lucide-react";
import { format } from "date-fns";

export default function DashboardPage() {
  const { user } = useAuthStore();

  const { data: myTickets } = useQuery({
    queryKey: ["my-tickets"],
    queryFn: () => ticketsApi.getMyTickets(),
    select: (r) => r.data,
  });

  const stats = [
    { label: "Tickets", value: myTickets?.length ?? "—", icon: Ticket, color: "from-brand-500 to-indigo-600" },
    { label: "Verified", value: user?.emailVerified ? "Yes" : "No", icon: Bell, color: "from-emerald-500 to-teal-600" },
  ];

  return (
    <div className="section py-10 max-w-5xl mx-auto">
      {/* Welcome */}
      <div className="mb-10 animate-fade-in">
        <div className="flex items-center gap-4">
          {user?.profilePictureThumbnail
            ? <img src={user.profilePictureThumbnail} className="w-16 h-16 rounded-2xl object-cover ring-2 ring-brand-500/40" alt="avatar" />
            : <div className="w-16 h-16 rounded-2xl bg-brand-500/20 flex items-center justify-center"><User size={28} className="text-brand-400" /></div>
          }
          <div>
            <h1 className="text-2xl font-bold">Welcome back, {user?.preferredName || user?.username}!</h1>
            <p className="text-slate-400 text-sm mt-0.5">{user?.email}</p>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4 mb-8 animate-slide-up">
        {stats.map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="card text-center">
            <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${color} flex items-center justify-center mx-auto mb-3`}>
              <Icon size={18} className="text-white" />
            </div>
            <p className="text-2xl font-bold">{value}</p>
            <p className="text-slate-400 text-xs mt-0.5">{label}</p>
          </div>
        ))}
      </div>

      {/* Quick actions */}
      <div className="grid md:grid-cols-2 gap-4 mb-8 animate-slide-up">
        {[
          { to: "/account", icon: User, label: "Account Settings", desc: "Profile, privacy" },
          { to: "/events", icon: Calendar, label: "Browse Events", desc: "Discover events near you" },
          { to: "/account", icon: Bell, label: "Notifications", desc: "Email preferences" },
        ].map(({ to, icon: Icon, label, desc }) => (
          <Link key={to + label} to={to} className="card flex items-center gap-4 hover:border-brand-500/40 transition-all hover:-translate-y-0.5 group">
            <div className="w-10 h-10 rounded-xl bg-brand-500/15 flex items-center justify-center group-hover:bg-brand-500/25 transition-colors">
              <Icon size={18} className="text-brand-400" />
            </div>
            <div className="flex-1">
              <p className="font-medium">{label}</p>
              <p className="text-sm text-slate-400">{desc}</p>
            </div>
            <ChevronRight size={16} className="text-slate-600 group-hover:text-slate-400 transition-colors" />
          </Link>
        ))}
      </div>

      {/* Recent tickets */}
      {myTickets && myTickets.length > 0 && (
        <div className="animate-fade-in">
          <h2 className="text-lg font-semibold mb-4">Your Tickets</h2>
          <div className="space-y-3">
            {myTickets.slice(0, 5).map((ticket: any) => (
              <div key={ticket.id} className="card flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-brand-500/15 flex items-center justify-center">
                    <Ticket size={16} className="text-brand-400" />
                  </div>
                  <div>
                    <p className="font-medium text-sm">Event Ticket</p>
                    <p className="text-xs text-slate-500">{ticket.createdAt ? format(new Date(ticket.createdAt), "MMM d, yyyy") : ""}</p>
                  </div>
                </div>
                <span className={`badge ${ticket.status === "active" ? "badge-success" : ticket.status === "pending" ? "badge-warning" : "badge-slate"}`}>{ticket.status}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
