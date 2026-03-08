import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { toast } from "react-toastify";
import { Eye, EyeOff, LogIn, Shield } from "lucide-react";
import { authApi } from "../../api/client";
import { useAuthStore } from "../../stores/authStore";

interface LoginForm { username: string; password: string; totpCode?: string; }

export default function LoginPage() {
  const [showPass, setShowPass] = useState(false);
  const [needTotp, setNeedTotp] = useState(false);
  const [loading, setLoading] = useState(false);
  const { setTokens, setUser } = useAuthStore();
  const navigate = useNavigate();
  const { register, handleSubmit, formState: { errors } } = useForm<LoginForm>();

  const onSubmit = async (data: LoginForm) => {
    setLoading(true);
    try {
      const res = await authApi.login({ username: data.username, password: data.password, totpCode: data.totpCode });
      if ((res.data as any).requireTotp) { setNeedTotp(true); setLoading(false); return; }
      setTokens(res.data.access_token, res.data.refresh_token);
      setUser(res.data.user);
      toast.success("Welcome back!");
      navigate("/dashboard");
    } catch (err: any) {
      toast.error(err.response?.data?.detail || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[80dvh] flex items-center justify-center px-4 py-16">
      <div className="w-full max-w-md">
        <div className="text-center mb-8 animate-fade-in">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-brand-500 to-purple-600 flex items-center justify-center mx-auto mb-4 shadow-[0_0_30px_rgba(99,102,241,0.5)]">
            <LogIn size={24} className="text-white" />
          </div>
          <h1 className="text-2xl font-bold">Welcome back</h1>
          <p className="text-slate-400 text-sm mt-1">Sign in to your Revel account</p>
        </div>

        <div className="card animate-slide-up">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            <div>
              <label className="label">Username</label>
              <input {...register("username", { required: "Username is required" })}
                className="input" placeholder="your_username" autoComplete="username" />
              {errors.username && <p className="text-red-400 text-xs mt-1">{errors.username.message}</p>}
            </div>

            <div>
              <label className="label">Password</label>
              <div className="relative">
                <input {...register("password", { required: "Password is required" })}
                  type={showPass ? "text" : "password"}
                  className="input pr-11" placeholder="••••••••" autoComplete="current-password" />
                <button type="button" onClick={() => setShowPass(!showPass)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 transition-colors">
                  {showPass ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
              {errors.password && <p className="text-red-400 text-xs mt-1">{errors.password.message}</p>}
            </div>

            {needTotp && (
              <div className="animate-slide-up">
                <label className="label flex items-center gap-1.5"><Shield size={12} /> Authenticator Code</label>
                <input {...register("totpCode", { required: "TOTP code required", minLength: 6, maxLength: 6 })}
                  className="input text-center text-xl tracking-[0.5em] font-mono" placeholder="000000" maxLength={6} />
              </div>
            )}

            <button type="submit" disabled={loading} className="btn-primary w-full justify-center py-3">
              {loading ? <span className="animate-spin rounded-full border-2 border-white border-t-transparent h-4 w-4" /> : <LogIn size={17} />}
              {loading ? "Signing in..." : "Sign in"}
            </button>
          </form>

          <div className="mt-5 pt-5 border-t border-slate-800 flex flex-col gap-2 text-center text-sm text-slate-400">
            <Link to="/password-reset" className="hover:text-brand-400 transition-colors">Forgot password?</Link>
            <span>Don't have an account? <Link to="/register" className="text-brand-400 hover:text-brand-300 font-medium">Sign up</Link></span>
          </div>
        </div>
      </div>
    </div>
  );
}
