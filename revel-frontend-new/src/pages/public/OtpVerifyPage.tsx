import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { authApi } from "../../api/client";
import { useAuthStore } from "../../stores/authStore";
import { toast } from "react-toastify";
import { KeyRound, Check } from "lucide-react";

export default function OtpVerifyPage() {
  const [code, setCode] = useState("");
  const { isAuthenticated } = useAuthStore();
  const navigate = useNavigate();

  const verifyMut = useMutation({
    mutationFn: (token: string) => authApi.verifyOtp(token),
    onSuccess: () => { toast.success("Email verified!"); navigate("/dashboard"); },
    onError: (e: any) => toast.error(e.response?.data?.detail || "Invalid code"),
  });

  return (
    <div className="min-h-[80dvh] flex items-center justify-center px-4 py-16">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center mx-auto mb-4 shadow-[0_0_30px_rgba(16,185,129,0.4)]">
            <KeyRound size={24} className="text-white" />
          </div>
          <h1 className="text-2xl font-bold">Verify your email</h1>
          <p className="text-slate-400 text-sm mt-1">Enter the 6-digit code we sent you</p>
        </div>
        <div className="card space-y-5">
          <input value={code} onChange={(e) => setCode(e.target.value)} maxLength={6}
            className="input text-center text-2xl tracking-[0.8em] font-mono" placeholder="000000" />
          <button onClick={() => verifyMut.mutate(code)} disabled={code.length !== 6 || verifyMut.isPending} className="btn-primary w-full justify-center py-3">
            <Check size={17} /> {verifyMut.isPending ? "Verifying..." : "Verify email"}
          </button>
          {isAuthenticated && (
            <button onClick={() => authApi.requestOtp()} className="btn-ghost w-full justify-center text-sm text-slate-400">Resend code</button>
          )}
        </div>
      </div>
    </div>
  );
}
