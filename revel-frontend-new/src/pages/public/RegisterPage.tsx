import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { toast } from "react-toastify";
import { Eye, EyeOff, UserPlus } from "lucide-react";
import { authApi } from "../../api/client";

interface RegisterForm { username: string; email: string; password: string; confirm: string; }

export default function RegisterPage() {
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { register, handleSubmit, watch, formState: { errors } } = useForm<RegisterForm>();
  const pass = watch("password");

  const onSubmit = async (data: RegisterForm) => {
    setLoading(true);
    try {
      await authApi.register({ username: data.username, email: data.email, password: data.password });
      toast.success("Account created! Please log in and verify your email.");
      navigate("/login");
    } catch (err: any) {
      toast.error(err.response?.data?.detail || "Registration failed");
    } finally { setLoading(false); }
  };

  return (
    <div className="min-h-[80dvh] flex items-center justify-center px-4 py-16">
      <div className="w-full max-w-md">
        <div className="text-center mb-8 animate-fade-in">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center mx-auto mb-4 shadow-[0_0_30px_rgba(16,185,129,0.4)]">
            <UserPlus size={24} className="text-white" />
          </div>
          <h1 className="text-2xl font-bold">Create your account</h1>
          <p className="text-slate-400 text-sm mt-1">Join the Revel community</p>
        </div>

        <div className="card animate-slide-up">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label className="label">Username</label>
              <input {...register("username", { required: "Username required", minLength: { value: 3, message: "Min 3 characters" }, pattern: { value: /^[\w.@+-]+$/, message: "Letters, numbers, . @ + - only" } })}
                className="input" placeholder="your_username" autoComplete="username" />
              {errors.username && <p className="text-red-400 text-xs mt-1">{errors.username.message}</p>}
            </div>
            <div>
              <label className="label">Email</label>
              <input {...register("email", { required: "Email required", pattern: { value: /^\S+@\S+\.\S+$/, message: "Enter a valid email" } })}
                className="input" type="email" placeholder="you@example.com" autoComplete="email" />
              {errors.email && <p className="text-red-400 text-xs mt-1">{errors.email.message}</p>}
            </div>
            <div>
              <label className="label">Password</label>
              <div className="relative">
                <input {...register("password", { required: "Password required", minLength: { value: 8, message: "Min 8 characters" } })}
                  type={showPass ? "text" : "password"} className="input pr-11" placeholder="••••••••" autoComplete="new-password" />
                <button type="button" onClick={() => setShowPass(!showPass)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 transition-colors">
                  {showPass ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
              {errors.password && <p className="text-red-400 text-xs mt-1">{errors.password.message}</p>}
            </div>
            <div>
              <label className="label">Confirm Password</label>
              <input {...register("confirm", { validate: (v) => v === pass || "Passwords don't match" })}
                type="password" className="input" placeholder="••••••••" autoComplete="new-password" />
              {errors.confirm && <p className="text-red-400 text-xs mt-1">{errors.confirm.message}</p>}
            </div>

            <button type="submit" disabled={loading} className="btn-primary w-full justify-center py-3 mt-2">
              {loading ? <span className="animate-spin rounded-full border-2 border-white border-t-transparent h-4 w-4" /> : <UserPlus size={17} />}
              {loading ? "Creating account..." : "Create account"}
            </button>
          </form>
          <p className="text-center text-sm text-slate-400 mt-5 pt-5 border-t border-slate-800">
            Already have an account? <Link to="/login" className="text-brand-400 hover:text-brand-300 font-medium">Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
