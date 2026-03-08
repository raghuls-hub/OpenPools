import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { orgsApi } from "../../api/client";
import { toast } from "react-toastify";
import { Building2, ArrowRight } from "lucide-react";
import { useForm } from "react-hook-form";

interface CreateOrgForm { name: string; description: string; website: string; isPublic: boolean; }

export default function CreateOrgPage() {
  const navigate = useNavigate();
  const { register, handleSubmit, formState: { errors } } = useForm<CreateOrgForm>({ defaultValues: { isPublic: true } });

  const createMut = useMutation({
    mutationFn: (d: CreateOrgForm) => orgsApi.create(d),
    onSuccess: (r) => { toast.success("Organization created!"); navigate(`/org/${r.data.slug}/admin`); },
    onError: (e: any) => toast.error(e.response?.data?.detail || "Failed to create organization"),
  });

  return (
    <div className="section py-12 max-w-xl mx-auto">
      <div className="text-center mb-8">
        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center mx-auto mb-4 shadow-[0_0_30px_rgba(139,92,246,0.4)]">
          <Building2 size={24} className="text-white" />
        </div>
        <h1 className="text-2xl font-bold">Create Organization</h1>
        <p className="text-slate-400 text-sm mt-1">Set up your event space and start hosting</p>
      </div>

      <div className="card animate-slide-up">
        <form onSubmit={handleSubmit((d) => createMut.mutate(d))} className="space-y-5">
          <div>
            <label className="label">Organization Name <span className="text-red-400">*</span></label>
            <input {...register("name", { required: "Name is required", minLength: { value: 2, message: "Min 2 characters" } })} className="input" placeholder="My Awesome Events" />
            {errors.name && <p className="text-red-400 text-xs mt-1">{errors.name.message}</p>}
          </div>
          <div>
            <label className="label">Description</label>
            <textarea {...register("description")} className="input min-h-[100px] resize-none" placeholder="What kind of events will you host?" />
          </div>
          <div>
            <label className="label">Website</label>
            <input {...register("website")} className="input" placeholder="https://your-website.com" type="url" />
          </div>
          <div className="flex items-center gap-3">
            <input {...register("isPublic")} type="checkbox" id="isPublic" className="w-4 h-4 rounded border-slate-600 bg-slate-800 text-brand-500" />
            <label htmlFor="isPublic" className="text-sm text-slate-300 cursor-pointer">Make this organization publicly discoverable</label>
          </div>
          <button type="submit" disabled={createMut.isPending} className="btn-primary w-full justify-center py-3">
            {createMut.isPending ? "Creating..." : <><ArrowRight size={17} /> Create Organization</>}
          </button>
        </form>
      </div>
    </div>
  );
}
