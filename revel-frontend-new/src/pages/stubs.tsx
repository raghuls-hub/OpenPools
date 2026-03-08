// Stub pages for routes referenced in App.tsx router
import { Link } from "react-router-dom";
import { Wrench } from "lucide-react";

function Placeholder({ title }: { title: string }) {
  return (
    <div className="section py-24 max-w-lg mx-auto text-center">
      <div className="w-14 h-14 rounded-2xl bg-brand-500/20 flex items-center justify-center mx-auto mb-4">
        <Wrench size={24} className="text-brand-400" />
      </div>
      <h1 className="text-2xl font-bold mb-2">{title}</h1>
      <p className="text-slate-400 mb-6">This page is under construction.</p>
      <Link to="/dashboard" className="btn-primary">← Back to Dashboard</Link>
    </div>
  );
}

export function OrgDashboardPage() { return <Placeholder title="Organization Dashboard" />; }
export function OrgMembersPage() { return <Placeholder title="Organization Members" />; }
export function EventAdminPage() { return <Placeholder title="Event Admin" />; }
export function OrgProfilePage() { return <Placeholder title="Organization Profile" />; }
