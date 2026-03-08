import { Link } from "react-router-dom";
import { Calendar, Shield, Users, Zap, ArrowRight, Star } from "lucide-react";

export default function HomePage() {
  return (
    <div className="relative overflow-hidden">
      {/* Background glow */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-[600px] h-[600px] rounded-full bg-brand-600/10 blur-[100px]" />
        <div className="absolute -bottom-40 -left-40 w-[400px] h-[400px] rounded-full bg-purple-600/8 blur-[80px]" />
      </div>

      {/* Hero */}
      <section className="section relative py-32 text-center">
        <div className="inline-flex items-center gap-2 bg-brand-500/10 border border-brand-500/30 rounded-full px-4 py-1.5 text-sm text-brand-300 mb-8 animate-fade-in">
          <Zap size={14} className="fill-brand-400 text-brand-400" />
          Community-first event management
        </div>
        <h1 className="text-5xl sm:text-7xl font-extrabold tracking-tight mb-6 animate-slide-up">
          Events that bring<br />
          <span className="gradient-text">people together</span>
        </h1>
        <p className="text-xl text-slate-400 max-w-2xl mx-auto mb-10 animate-fade-in">
          Create, manage, and attend events with privacy-focused tools built for real communities.
          Ticketing, RSVPs, waitlists, and more — all in one place.
        </p>
        <div className="flex flex-col sm:flex-row items-center gap-4 justify-center animate-slide-up">
          <Link to="/register" className="btn-primary text-base px-8 py-3.5">
            Get started free <ArrowRight size={18} />
          </Link>
          <Link to="/events" className="btn-secondary text-base px-8 py-3.5">
            Browse events
          </Link>
        </div>
      </section>

      {/* Features */}
      <section className="section pt-0 pb-24">
        <div className="grid md:grid-cols-3 gap-6">
          {[
            { icon: Calendar, title: "Smart Ticketing", desc: "Stripe-powered ticketing with discount codes, waitlists, and automatic capacity management.", color: "from-brand-500 to-indigo-600" },
            { icon: Shield, title: "Privacy First", desc: "Control event visibility per-member. GDPR data export, ban management, and verified RSVP flows.", color: "from-purple-500 to-pink-600" },
            { icon: Users, title: "Community Tools", desc: "Organizations, memberships, custom questionnaires, dietary restrictions, and Telegram integration.", color: "from-emerald-500 to-teal-600" },
          ].map(({ icon: Icon, title, desc, color }) => (
            <div key={title} className="card group hover:border-slate-700 transition-all duration-300 hover:-translate-y-1">
              <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${color} flex items-center justify-center mb-5 shadow-[0_0_20px_rgba(99,102,241,0.3)] group-hover:shadow-[0_0_30px_rgba(99,102,241,0.45)] transition-all`}>
                <Icon size={22} className="text-white" />
              </div>
              <h3 className="text-lg font-semibold mb-2">{title}</h3>
              <p className="text-slate-400 text-sm leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="section pt-0 pb-32 text-center">
        <div className="glass p-12">
          <div className="flex items-center justify-center gap-1 mb-4">
            {Array(5).fill(null).map((_, i) => <Star key={i} size={18} className="fill-amber-400 text-amber-400" />)}
          </div>
          <h2 className="text-3xl font-bold mb-4">Ready to build your community?</h2>
          <p className="text-slate-400 mb-8 max-w-lg mx-auto">Join event organizers who trust Revel to run their gatherings.</p>
          <Link to="/register" className="btn-primary text-base px-10 py-3.5">
            Start for free <ArrowRight size={18} />
          </Link>
        </div>
      </section>
    </div>
  );
}
