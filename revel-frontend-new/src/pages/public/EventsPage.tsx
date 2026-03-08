import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { eventsApi } from "../../api/client";
import { Calendar, MapPin, Users, Search, Sparkles } from "lucide-react";
import { useState, useEffect } from "react";
import { format } from "date-fns";
import { useAuthStore } from "../../stores/authStore";

export default function EventsPage() {
  const [q, setQ] = useState("");
  const [language, setLanguage] = useState("");
  const [cost, setCost] = useState("");
  const [region, setRegion] = useState("");
  const [organizerId, setOrganizerId] = useState("");
  const { user } = useAuthStore();
  
  const { data: filters } = useQuery({
    queryKey: ["events-filters"],
    queryFn: () => eventsApi.getFilters(),
    select: (r) => r.data,
  });

  const { data, isLoading } = useQuery({
    queryKey: ["events", q, language, cost, region, organizerId],
    queryFn: () => eventsApi.list({ 
      ...(q && { q }),
      ...(language && { language }),
      ...(cost && { cost }),
      ...(region && { region }),
      ...(organizerId && { organizerId }),
    }),
    select: (r) => r.data.results ?? r.data,
  });

  const { data: recommendations, isLoading: recommendationsLoading } = useQuery({
    queryKey: ["events", "recommendations"],
    queryFn: () => eventsApi.getRecommendations(),
    select: (r) => r.data.results ?? r.data,
    enabled: !!user,
  });

  useEffect(() => {
    if (!q || !user) return;
    const timeoutId = setTimeout(() => {
      eventsApi.trackSearch(q).catch(console.error);
    }, 1000);
    return () => clearTimeout(timeoutId);
  }, [q, user]);

  return (
    <div className="section py-12">
      {/* Header */}
      <div className="mb-10">
        <h1 className="text-4xl font-bold mb-2">Discover Events</h1>
        <p className="text-slate-400">Find events happening in your community</p>
      </div>

      {/* Search & Filters */}
      <div className="flex flex-col gap-3 mb-8">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search events..."
            className="input pl-11"
          />
        </div>
        
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <select value={language} onChange={(e) => setLanguage(e.target.value)} className="input text-sm">
            <option value="">All Languages</option>
            {filters?.languages?.map((l: string) => <option key={l} value={l}>{l}</option>)}
          </select>
          <select value={cost} onChange={(e) => setCost(e.target.value)} className="input text-sm">
            <option value="">All Costs</option>
            <option value="free">Free</option>
            <option value="paid">Paid</option>
          </select>
          <select value={region} onChange={(e) => setRegion(e.target.value)} className="input text-sm">
            <option value="">All Regions</option>
            {filters?.regions?.map((r: string) => <option key={r} value={r}>{r}</option>)}
          </select>
          <select value={organizerId} onChange={(e) => setOrganizerId(e.target.value)} className="input text-sm">
            <option value="">All Organizers</option>
            {filters?.organizers?.map((o: any) => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
        </div>
      </div>

      {/* Recommended Events */}
      {user && recommendations && recommendations.length > 0 && (
        <div className="mb-12">
          <div className="flex items-center gap-2 mb-6">
            <Sparkles className="text-brand-400" size={24} />
            <h2 className="text-3xl font-semibold">Recommended for You</h2>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {recommendations.map((row: any) => {
              const event = row.event ?? row;
              const org = row.org;
              return (
                <Link
                  key={event.id}
                  to={`/events/${org?.slug || "org"}/${event.slug}?source=recommendation`}
                  className="card group border-brand-500/20 bg-brand-900/10 hover:border-brand-500/50 hover:bg-brand-900/20 transition-all duration-300 hover:-translate-y-1 cursor-pointer block"
                >
                  <div className="h-36 rounded-xl bg-gradient-to-br from-brand-600/40 via-purple-600/30 to-slate-800 mb-5 flex items-center justify-center relative overflow-hidden">
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-900/60 to-transparent" />
                    <Sparkles size={36} className="text-brand-300/80 relative z-10" />
                  </div>
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-semibold text-brand-100 group-hover:text-brand-300 transition-colors line-clamp-2">{event.name}</h3>
                      <span className={`badge shrink-0 ${event.status === "open" ? "badge-success" : "badge-slate"}`}>{event.status}</span>
                    </div>
                    {org && <p className="text-xs text-slate-400">{org.name}</p>}
                    {event.startAt && (
                      <div className="flex items-center gap-1.5 text-sm text-brand-200/70">
                        <Calendar size={13} />
                        {format(new Date(event.startAt), "MMM d, yyyy · HH:mm")}
                      </div>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      )}

      {/* All Events Header */}
      <h2 className="text-2xl font-semibold mb-6">All Events</h2>

      {/* Events Grid */}
      {isLoading ? (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {Array(6).fill(null).map((_, i) => (
            <div key={i} className="card">
              <div className="skeleton h-40 mb-4" />
              <div className="skeleton h-5 mb-2" />
              <div className="skeleton h-4 w-2/3" />
            </div>
          ))}
        </div>
      ) : data?.length === 0 ? (
        <div className="text-center py-24 text-slate-500">
          <Calendar size={48} className="mx-auto mb-4 opacity-30" />
          <p className="text-lg">No events found</p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {data?.map((row: any) => {
            const event = row.event ?? row;
            const org = row.org;
            return (
              <Link
                key={event.id}
                to={`/events/${org?.slug || "org"}/${event.slug}`}
                className="card group hover:border-brand-500/40 transition-all duration-300 hover:-translate-y-1 cursor-pointer block"
              >
                {/* Colored header */}
                <div className="h-36 rounded-xl bg-gradient-to-br from-brand-600/30 via-purple-600/20 to-slate-800 mb-5 flex items-center justify-center relative overflow-hidden">
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-900/60 to-transparent" />
                  <Calendar size={36} className="text-brand-400/70 relative z-10" />
                </div>

                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold group-hover:text-brand-300 transition-colors line-clamp-2">{event.name}</h3>
                    <span className={`badge shrink-0 ${event.status === "open" ? "badge-success" : "badge-slate"}`}>{event.status}</span>
                  </div>

                  {org && <p className="text-xs text-slate-500">{org.name}</p>}

                  {event.startAt && (
                    <div className="flex items-center gap-1.5 text-sm text-slate-400">
                      <Calendar size={13} />
                      {format(new Date(event.startAt), "MMM d, yyyy · HH:mm")}
                    </div>
                  )}
                  {event.address && (
                    <div className="flex items-center gap-1.5 text-sm text-slate-400">
                      <MapPin size={13} />
                      <span className="truncate">{event.address}</span>
                    </div>
                  )}
                  {event.maxAttendees > 0 && (
                    <div className="flex items-center gap-1.5 text-sm text-slate-400">
                      <Users size={13} />
                      {event.attendeeCount}/{event.maxAttendees} attending
                    </div>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
