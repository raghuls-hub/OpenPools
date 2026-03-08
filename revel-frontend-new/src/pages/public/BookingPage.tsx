import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation } from "@tanstack/react-query";
import { eventsApi, ticketsApi, accountsApi } from "../../api/client";
import { useAuthStore } from "../../stores/authStore";
import { Calendar, MapPin, Ticket, CreditCard, ChevronRight, CheckCircle, ArrowLeft, Loader2 } from "lucide-react";
import { format } from "date-fns";
import { toast } from "react-toastify";
import { useForm } from "react-hook-form";

export default function BookingPage() {
  const { orgSlug, eventSlug } = useParams<{ orgSlug: string; eventSlug: string }>();
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [step, setStep] = useState<"form" | "payment" | "success">("form");
  const [selectedTicket, setSelectedTicket] = useState<any>(null);

  const { data: event, isLoading: eventLoading } = useQuery({
    queryKey: ["event", orgSlug, eventSlug],
    queryFn: () => eventsApi.get(orgSlug!, eventSlug!),
    select: (r) => r.data,
  });

  const { data: ticketTypes } = useQuery({
    queryKey: ["ticketTypes", event?.id],
    queryFn: () => ticketsApi.getTypes(event!.id),
    enabled: !!event?.id,
    select: (r) => r.data,
  });

  const { register, handleSubmit, setValue } = useForm({
    defaultValues: {
      firstName: user?.firstName || "",
      lastName: user?.lastName || "",
      email: user?.email || "",
    }
  });

  useEffect(() => {
    if (user) {
      setValue("firstName", user.firstName || "");
      setValue("lastName", user.lastName || "");
      setValue("email", user.email || "");
    }
  }, [user, setValue]);

  // Set default ticket if only one exists
  useEffect(() => {
    if (ticketTypes?.length === 1 && !selectedTicket) {
      setSelectedTicket(ticketTypes[0]);
    }
  }, [ticketTypes, selectedTicket]);

  const bookingMut = useMutation({
    mutationFn: async (data: any) => {
      if (event?.requiresTicket) {
        return ticketsApi.purchase({
          eventTicketTypeId: selectedTicket.id,
          quantity: 1,
        });
      } else {
        return eventsApi.rsvp(event!.id);
      }
    },
    onSuccess: () => {
      setStep("success");
      toast.success("Booking confirmed!");
    },
    onError: (e: any) => {
      toast.error(e.response?.data?.detail || "Booking failed");
    }
  });

  const onSubmit = (data: any) => {
    if (event?.requiresTicket && !selectedTicket) {
      toast.warn("Please select a ticket type");
      return;
    }

    if (event?.requiresTicket && parseFloat(selectedTicket?.price) > 0) {
      setStep("payment");
    } else {
      bookingMut.mutate(data);
    }
  };

  if (eventLoading) return (
    <div className="section py-24 flex flex-col items-center justify-center text-slate-400">
      <Loader2 className="animate-spin mb-4" size={32} />
      <p>Loading event details...</p>
    </div>
  );

  if (!event) return (
    <div className="section py-24 text-center text-slate-400">
      <p>Event not found</p>
      <button onClick={() => navigate("/events")} className="btn-secondary mt-4">Back to Events</button>
    </div>
  );

  if (step === "success") {
    return (
      <div className="section py-24 max-w-xl mx-auto text-center">
        <div className="w-20 h-20 rounded-full bg-emerald-500/20 flex items-center justify-center mx-auto mb-6">
          <CheckCircle size={40} className="text-emerald-500" />
        </div>
        <h1 className="text-3xl font-bold mb-4">Booking Confirmed!</h1>
        <p className="text-slate-400 mb-8">
          You're all set! We've sent the details for <strong>{event.name}</strong> to your email.
        </p>
        <div className="card text-left bg-slate-900/50 mb-8">
          <div className="flex gap-4 items-center">
            <div className="w-12 h-12 rounded-xl bg-brand-500/20 flex items-center justify-center shrink-0">
              <Calendar size={20} className="text-brand-400" />
            </div>
            <div>
              <p className="font-semibold">{event.name}</p>
              <p className="text-sm text-slate-500">{format(new Date(event.startAt), "MMMM d, yyyy · HH:mm")}</p>
            </div>
          </div>
        </div>
        <div className="flex flex-col sm:flex-row gap-3">
          <button onClick={() => navigate("/dashboard")} className="btn-primary flex-1 justify-center">Go to Dashboard</button>
          <button onClick={() => navigate("/events")} className="btn-secondary flex-1 justify-center">Browse more events</button>
        </div>
      </div>
    );
  }

  return (
    <div className="section py-10 max-w-4xl mx-auto">
      <button onClick={() => step === "payment" ? setStep("form") : navigate(-1)} className="btn-ghost mb-6 -ml-2">
        <ArrowLeft size={16} /> Back
      </button>

      <div className="grid lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          {step === "form" ? (
            <div className="card">
              <h2 className="text-xl font-bold mb-6">Registration Details</h2>
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="label">First Name</label>
                    <input {...register("firstName", { required: true })} className="input" placeholder="First name" />
                  </div>
                  <div>
                    <label className="label">Last Name</label>
                    <input {...register("lastName", { required: true })} className="input" placeholder="Last name" />
                  </div>
                </div>
                <div>
                  <label className="label">Email Address</label>
                  <input {...register("email", { required: true })} className="input" placeholder="email@example.com" type="email" />
                </div>

                {event.requiresTicket && (
                  <div className="pt-4 border-t border-slate-800">
                    <h3 className="font-semibold mb-4">Select Ticket</h3>
                    <div className="space-y-3">
                      {ticketTypes?.map((tt: any) => (
                        <div 
                          key={tt.id} 
                          onClick={() => setSelectedTicket(tt)}
                          className={`flex items-center justify-between p-4 rounded-xl border cursor-pointer transition-all ${selectedTicket?.id === tt.id ? "border-brand-500 bg-brand-500/5 ring-1 ring-brand-500" : "border-slate-800 hover:border-slate-700"}`}
                        >
                          <div className="flex items-center gap-3">
                            <div className={`w-5 h-5 rounded-full border flex items-center justify-center ${selectedTicket?.id === tt.id ? "border-brand-500" : "border-slate-600"}`}>
                              {selectedTicket?.id === tt.id && <div className="w-2.5 h-2.5 rounded-full bg-brand-500" />}
                            </div>
                            <div>
                              <p className="font-medium">{tt.name}</p>
                              {tt.description && <p className="text-xs text-slate-500">{tt.description}</p>}
                            </div>
                          </div>
                          <p className="font-semibold text-brand-300">
                            {parseFloat(tt.price) === 0 ? "Free" : `€${parseFloat(tt.price).toFixed(2)}`}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <button type="submit" className="btn-primary w-full justify-center py-3 mt-4">
                  {event.requiresTicket && parseFloat(selectedTicket?.price) > 0 ? "Continue to Payment" : "Confirm Booking"} <ChevronRight size={18} />
                </button>
              </form>
            </div>
          ) : (
            <div className="card space-y-6 animate-slide-up">
              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-10 rounded-xl bg-amber-500/20 flex items-center justify-center">
                  <CreditCard size={20} className="text-amber-500" />
                </div>
                <div>
                  <h2 className="text-xl font-bold">Payment Details</h2>
                  <p className="text-sm text-slate-400">Development Mode — Simple Dummy Payment</p>
                </div>
              </div>

              <div className="bg-slate-900/50 p-6 rounded-2xl border border-slate-800 space-y-4">
                <div className="flex justify-between items-center text-sm">
                  <span className="text-slate-400">Ticket Type</span>
                  <span className="font-medium">{selectedTicket?.name}</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-slate-400">Quantity</span>
                  <span className="font-medium">1</span>
                </div>
                <div className="pt-4 border-t border-slate-800 flex justify-between items-center">
                  <span className="font-semibold">Total Amount</span>
                  <span className="text-xl font-bold text-brand-300">€{parseFloat(selectedTicket?.price).toFixed(2)}</span>
                </div>
              </div>

              <div className="space-y-4">
                <p className="text-sm text-slate-400 italic text-center">
                   Clicking "Complete Payment" will use dummy processing for development.
                </p>
                <div className="flex gap-3">
                  <button onClick={() => setStep("form")} className="btn-secondary flex-1 justify-center">Cancel</button>
                  <button 
                    onClick={() => bookingMut.mutate({})} 
                    disabled={bookingMut.isPending}
                    className="btn-primary flex-[2] justify-center"
                  >
                    {bookingMut.isPending ? "Processing..." : "Complete Payment"}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="space-y-6">
          <div className="card sticky top-24">
            <h3 className="font-semibold mb-4">Event Summary</h3>
            <div className="space-y-4">
              <div className="flex gap-3">
                <div className="w-10 h-10 rounded-xl bg-brand-500/15 flex items-center justify-center shrink-0">
                  <Calendar size={18} className="text-brand-400" />
                </div>
                <div className="min-w-0">
                  <p className="font-medium text-sm truncate">{event.name}</p>
                  <p className="text-xs text-slate-500">{format(new Date(event.startAt), "MMM d, HH:mm")}</p>
                </div>
              </div>
              <div className="flex gap-3">
                <div className="w-10 h-10 rounded-xl bg-brand-500/15 flex items-center justify-center shrink-0">
                  <MapPin size={18} className="text-brand-400" />
                </div>
                <div className="min-w-0">
                  <p className="font-medium text-sm truncate">{event.address || "Online Event"}</p>
                </div>
              </div>
            </div>
            
            <div className="mt-6 pt-6 border-t border-slate-800">
               <div className="flex items-center gap-2 mb-2">
                 <Ticket size={16} className="text-slate-500" />
                 <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Ticket Info</span>
               </div>
               <p className="text-sm text-slate-300">
                 {event.requiresTicket ? "Requires ticket purchase" : "Free RSVP event"}
               </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
