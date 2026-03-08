import { useParams, useSearchParams, Link } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { eventsApi, ticketsApi } from "../../api/client";
import { Calendar, MapPin, Users, Clock, Ticket, CheckCircle, Bell } from "lucide-react";
import { format } from "date-fns";
import { toast } from "react-toastify";
import { useAuthStore as useAuth } from "../../stores/authStore";

export default function EventDetailPage() {
  const { orgSlug, eventSlug } = useParams<{ orgSlug: string; eventSlug: string }>();
  const [searchParams] = useSearchParams();
  const source = searchParams.get("source") || "direct";
  const { isAuthenticated } = useAuth();
  const qc = useQueryClient();

  const { data, isLoading, error } = useQuery({
    queryKey: ["event", orgSlug, eventSlug],
    queryFn: () => eventsApi.get(orgSlug!, eventSlug!),
    select: (r) => r.data,
  });

  const { data: ticketTypes } = useQuery({
    queryKey: ["ticketTypes", data?.id],
    queryFn: () => ticketsApi.getTypes(data!.id),
    enabled: !!data?.id,
    select: (r) => r.data,
  });

  const rsvpMut = useMutation({
    mutationFn: () => eventsApi.rsvp(data!.id, source),
    onSuccess: () => { toast.success("You're going! 🎉"); qc.invalidateQueries({ queryKey: ["event"] }); },
    onError: (e: any) => toast.error(e.response?.data?.detail || "RSVP failed"),
  });

  const waitlistMut = useMutation({
    mutationFn: () => eventsApi.joinWaitlist(data!.id),
    onSuccess: () => toast.success("You're on the waitlist!"),
    onError: (e: any) => toast.error(e.response?.data?.detail || "Failed to join waitlist"),
  });

  if (isLoading) return (
    <div className="section py-12">
      <div className="skeleton h-10 w-2/3 mb-4" />
      <div className="skeleton h-4 w-1/3 mb-8" />
      <div className="skeleton h-64" />
    </div>
  );

  if (error || !data) return (
    <div className="section py-24 text-center text-slate-400">
      <Calendar size={48} className="mx-auto mb-4 opacity-30" />
      <p>Event not found</p>
    </div>
  );

  const event = data;
  const isPaid = parseFloat(ticketTypes?.[0]?.price || "0") > 0;

  return (
    <div className="section py-12 max-w-4xl mx-auto">
      {/* Header */}
      <div className="h-56 rounded-2xl bg-gradient-to-br from-brand-600/40 via-purple-600/20 to-slate-800 mb-8 flex items-end p-8 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 to-transparent" />
        <div className="relative z-10">
          <span className={`badge ${event.status === "open" ? "badge-success" : "badge-slate"} mb-3`}>{event.status}</span>
          <h1 className="text-4xl font-bold text-white">{event.name}</h1>
          {event.organization && <p className="text-slate-300 mt-1">{event.organization.name}</p>}
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-8">
        {/* Main */}
        <div className="lg:col-span-2 space-y-6">
          {event.description && (
            <div className="card">
              <h2 className="text-lg font-semibold mb-3">About</h2>
              <p className="text-slate-400 leading-relaxed whitespace-pre-line">{event.description}</p>
            </div>
          )}

          {/* Details */}
          <div className="card space-y-4">
            <h2 className="text-lg font-semibold">Details</h2>
            {event.startAt && (
              <div className="flex items-start gap-3 text-slate-300">
                <Calendar size={18} className="text-brand-400 mt-0.5 shrink-0" />
                <div>
                  <p>{format(new Date(event.startAt), "EEEE, MMMM d, yyyy")}</p>
                  <p className="text-slate-400 text-sm">{format(new Date(event.startAt), "HH:mm")} — {event.endAt ? format(new Date(event.endAt), "HH:mm") : ""}</p>
                </div>
              </div>
            )}
            {event.address && (
              <div className="flex items-start gap-3 text-slate-300">
                <MapPin size={18} className="text-brand-400 mt-0.5 shrink-0" />
                <p>{event.address}</p>
              </div>
            )}
            {event.maxAttendees > 0 && (
              <div className="flex items-center gap-3 text-slate-300">
                <Users size={18} className="text-brand-400 shrink-0" />
                <p>{event.attendeeCount} / {event.maxAttendees} attending</p>
              </div>
            )}
          </div>

          {/* Ticket types */}
          {ticketTypes && ticketTypes.length > 0 && (
            <div className="card">
              <h2 className="text-lg font-semibold mb-4">Tickets</h2>
              <div className="space-y-3">
                {ticketTypes.map((tt: any) => (
                  <div key={tt.id} className="flex items-center justify-between p-4 rounded-xl border border-slate-800 hover:border-slate-700 transition-colors">
                    <div>
                      <p className="font-medium">{tt.name}</p>
                      {tt.description && <p className="text-sm text-slate-400 mt-0.5">{tt.description}</p>}
                    </div>
                    <div className="text-right">
                      <p className="font-semibold text-brand-300">{parseFloat(tt.price) === 0 ? "Free" : `€${parseFloat(tt.price).toFixed(2)}`}</p>
                      {tt.quantity > 0 && <p className="text-xs text-slate-500">{tt.quantity - tt.soldCount} left</p>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-4">
          <div className="card">
            {!isAuthenticated ? (
              <div className="text-center">
                <p className="text-slate-400 text-sm mb-4">Sign in to RSVP or get tickets</p>
                <a href="/login" className="btn-primary w-full justify-center">Sign in</a>
              </div>
            ) : event.requiresTicket && ticketTypes?.length > 0 ? (
              <div>
                <h3 className="font-semibold mb-3 flex items-center gap-2"><Ticket size={16} className="text-brand-400" /> Get Tickets</h3>
                <Link to={`/events/${orgSlug}/${eventSlug}/book`} className="btn-primary w-full justify-center">
                  Purchase Ticket
                </Link>
              </div>
            ) : event.waitlistOpen ? (
              <div>
                <p className="text-slate-400 text-sm mb-3">This event is full. Join the waitlist to be notified if spots open up.</p>
                <button className="btn-secondary w-full justify-center" onClick={() => waitlistMut.mutate()} disabled={waitlistMut.isPending}>
                  <Bell size={16} /> Join Waitlist
                </button>
              </div>
            ) : (
              <div>
                <h3 className="font-semibold mb-3 flex items-center gap-2"><CheckCircle size={16} className="text-emerald-400" /> RSVP</h3>
                <Link to={`/events/${orgSlug}/${eventSlug}/book`} className="btn-primary w-full justify-center">
                  I'm going!
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
