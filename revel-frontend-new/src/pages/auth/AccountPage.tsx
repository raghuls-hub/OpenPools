import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { accountsApi, authApi } from "../../api/client";
import { useAuthStore } from "../../stores/authStore";
import { toast } from "react-toastify";
import { User, Shield, Bell, Download, QrCode, Camera, Trash2, Check, X } from "lucide-react";
import { useForm } from "react-hook-form";

type Tab = "profile" | "security" | "notifications" | "dietary";

export default function AccountPage() {
  const [tab, setTab] = useState<Tab>("profile");
  const [otpCode, setOtpCode] = useState("");
  const { user, setUser } = useAuthStore();
  const qc = useQueryClient();

  const { data: profileData, isLoading } = useQuery({
    queryKey: ["me"],
    queryFn: async () => (await accountsApi.getMe()).data,
    initialData: user || undefined,
  });



  const { register, handleSubmit, reset } = useForm({ defaultValues: user || {} });

  const updateProfileMut = useMutation({
    mutationFn: (d: any) => accountsApi.updateMe(d),
    onSuccess: (r) => { setUser(r.data); toast.success("Profile updated!"); },
    onError: () => toast.error("Failed to update profile"),
  });

  const requestOtpMut = useMutation({
    mutationFn: () => authApi.requestOtp(),
    onSuccess: () => toast.success("Verification code sent to your email"),
    onError: () => toast.error("Failed to send code"),
  });

  const verifyOtpMut = useMutation({
    mutationFn: (token: string) => authApi.verifyOtp(token),
    onSuccess: () => { toast.success("Email verified!"); qc.invalidateQueries({ queryKey: ["me"] }); },
    onError: () => toast.error("Invalid code"),
  });



  const exportMut = useMutation({
    mutationFn: () => accountsApi.requestExport(),
    onSuccess: () => toast.success("Export requested. You'll receive it by email."),
    onError: () => toast.error("Failed to request export"),
  });

  const TABS = [
    { id: "profile" as Tab, label: "Profile", icon: User },
    { id: "notifications" as Tab, label: "Notifications", icon: Bell },
  ];

  return (
    <div className="section py-10 max-w-3xl mx-auto">
      <h1 className="text-2xl font-bold mb-8">Account Settings</h1>

      {/* Tabs */}
      <div className="flex gap-1 mb-8 border-b border-slate-800 pb-0">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button key={id} onClick={() => setTab(id)}
            className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors ${tab === id ? "border-brand-500 text-brand-300" : "border-transparent text-slate-400 hover:text-slate-200"}`}>
            <Icon size={15} /> {label}
          </button>
        ))}
      </div>

      {/* Profile Tab */}
      {tab === "profile" && (
        <form onSubmit={handleSubmit((d) => updateProfileMut.mutate(d))} className="space-y-6 animate-fade-in">
          {/* Avatar */}
          <div className="card flex items-center gap-5">
            <div className="relative">
              {profileData?.profilePictureThumbnail
                ? <img src={profileData.profilePictureThumbnail} className="w-20 h-20 rounded-2xl object-cover ring-2 ring-brand-500/40" alt="avatar" />
                : <div className="w-20 h-20 rounded-2xl bg-brand-500/20 flex items-center justify-center"><User size={32} className="text-brand-400" /></div>
              }
            </div>
            <div>
              <p className="font-semibold mb-1">{profileData?.username}</p>
              <p className="text-sm text-slate-400 mb-3">{profileData?.email}</p>
              <div className="flex gap-2">
                <label className="btn-secondary text-xs py-1.5 cursor-pointer">
                  <Camera size={13} /> Upload photo
                  <input type="file" accept="image/*" className="hidden" onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (file) { await accountsApi.uploadProfilePicture(file); qc.invalidateQueries({ queryKey: ["me"] }); toast.success("Photo updated!"); }
                  }} />
                </label>
                {profileData?.profilePictureThumbnail && (
                  <button type="button" onClick={async () => { await accountsApi.uploadProfilePicture(new File([], "")); qc.invalidateQueries({ queryKey: ["me"] }); }} className="btn-ghost text-red-400 text-xs py-1.5">
                    <Trash2 size={13} /> Remove
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="card space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div><label className="label">First Name</label><input {...register("firstName")} className="input" placeholder="First name" /></div>
              <div><label className="label">Last Name</label><input {...register("lastName")} className="input" placeholder="Last name" /></div>
            </div>
            <div><label className="label">Preferred Name</label><input {...register("preferredName")} className="input" placeholder="What should we call you?" /></div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div><label className="label">Current Location</label><input {...register("currentLocation")} className="input" placeholder="e.g. Mumbai, Berlin..." /></div>
              <div><label className="label">Native Language</label><input {...register("nativeLanguage")} className="input" placeholder="e.g. Hindi, French..." /></div>
            </div>
            <div><label className="label">Interested Language to Learn</label><input {...register("interestedLanguage")} className="input" placeholder="e.g. Spanish, Mandarin..." /></div>
            <div><label className="label">Bio</label><textarea {...register("bio")} className="input min-h-[80px] resize-none" placeholder="Tell the community about yourself..." /></div>
          </div>

          {!profileData?.emailVerified && (
            <div className="card border-amber-500/30 bg-amber-500/5">
              <p className="text-amber-300 text-sm mb-3">⚠️ Your email is not verified.</p>
              <div className="flex flex-col sm:flex-row gap-3">
                <button type="button" onClick={() => requestOtpMut.mutate()} className="btn-secondary text-sm py-2 px-4 whitespace-nowrap">Send verification code</button>
                <div className="flex gap-2 w-full">
                  <input 
                    value={otpCode} 
                    onChange={(e) => setOtpCode(e.target.value)} 
                    placeholder="Enter 6-digit code" 
                    className="input text-sm py-2"
                    maxLength={6}
                  />
                  <button 
                    type="button" 
                    onClick={() => verifyOtpMut.mutate(otpCode)} 
                    disabled={otpCode.length !== 6 || verifyOtpMut.isPending}
                    className="btn-primary text-sm py-2 px-6"
                  >
                    {verifyOtpMut.isPending ? "Verifying..." : "Verify"}
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => reset()} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={updateProfileMut.isPending} className="btn-primary">
              {updateProfileMut.isPending ? "Saving..." : <><Check size={15} /> Save changes</>}
            </button>
          </div>
        </form>
      )}



      {/* Notifications Tab */}
      {tab === "notifications" && (
        <div className="card animate-fade-in">
          <p className="text-slate-400 text-sm">Notification preferences will appear here.</p>
        </div>
      )}
    </div>
  );
}
