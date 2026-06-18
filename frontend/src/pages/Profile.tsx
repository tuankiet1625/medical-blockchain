import { useEffect, useState } from "react";
import { patientsApi } from "../api";
import { useAuth } from "../hooks/useAuth";
import type { Patient } from "../types";
import { Save, User, Loader2, CheckCircle2 } from "lucide-react";
import React from "react";

type ProfileForm = {
  fullName: string;
  dateOfBirth: string;
  gender: string;
  nationalId: string;
  bloodType: string;
  phone: string;
  address: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
};

export function ProfilePage() {
  const { user } = useAuth();
  const [profile, setProfile] = useState<Patient | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  const [form, setForm] = useState<ProfileForm>({
    fullName: "",
    dateOfBirth: "",
    gender: "",
    nationalId: "",
    bloodType: "",
    phone: "",
    address: "",
    emergencyContactName: "",
    emergencyContactPhone: "",
  });

  const loadProfile = async () => {
    setLoading(true);
    try {
      const data = await patientsApi.getMyProfile();
      setProfile(data);
      setForm({
        fullName: data.fullName ?? "",
        dateOfBirth: data.dateOfBirth ? data.dateOfBirth.split("T")[0] : "",
        gender: data.gender ?? "",
        nationalId: data.nationalId ?? "",
        bloodType: data.bloodType ?? "",
        phone: data.phone ?? "",
        address: data.address ?? "",
        emergencyContactName: data.emergencyContactName ?? "",
        emergencyContactPhone: data.emergencyContactPhone ?? "",
      });
    } catch (err: unknown) {
      console.error("Failed to load profile", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.role === "PATIENT") loadProfile();
  }, [user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setSaving(true);
    setSuccess(false);
    try {
      await patientsApi.update(profile.id, {
        ...form,
        dateOfBirth: form.dateOfBirth
          ? new Date(form.dateOfBirth).toISOString()
          : undefined,
        gender: form.gender
          ? (form.gender as "MALE" | "FEMALE" | "OTHER")
          : undefined,
      });
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
      await loadProfile();
    } catch {
      alert("Đã xảy ra lỗi khi lưu thông tin.");
    } finally {
      setSaving(false);
    }
  };

  if (user?.role !== "PATIENT")
    return (
      <div className="py-20 text-center text-wf-gray-300">
        Trang này chỉ dành cho Bệnh nhân
      </div>
    );
  if (loading)
    return (
      <div className="flex justify-center items-center py-20">
        <Loader2 className="animate-spin text-wf-blue" size={32} />
      </div>
    );

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center gap-3 mb-8">
        <div className="w-12 h-12 rounded-full bg-wf-blue/10 text-wf-blue flex items-center justify-center">
          <User size={24} />
        </div>
        <div>
          <h2 className="text-2xl font-semibold">Hồ Sơ Cá Nhân</h2>
          <p className="text-wf-gray-300 text-sm mt-1">
            Cập nhật thông tin định danh và liên hệ y tế của bạn.
          </p>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-wf-border rounded-[8px] overflow-hidden"
      >
        <div className="p-6 space-y-8">
          <section>
            <h3 className="text-sm font-bold text-wf-gray-700 uppercase tracking-wider mb-4 border-b border-[#f0f0f0] pb-2">
              Thông tin cơ bản
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-semibold text-wf-gray-300 mb-1.5">
                  Họ và Tên
                </label>
                <input
                  type="text"
                  value={form.fullName}
                  onChange={(e) =>
                    setForm({ ...form, fullName: e.target.value })
                  }
                  className="w-full border border-wf-border rounded px-3 py-2 text-sm outline-none focus:border-wf-blue"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-wf-gray-300 mb-1.5">
                  Số CCCD / CMND
                </label>
                <input
                  type="text"
                  value={form.nationalId}
                  onChange={(e) =>
                    setForm({ ...form, nationalId: e.target.value })
                  }
                  className="w-full border border-wf-border rounded px-3 py-2 text-sm outline-none focus:border-wf-blue"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-wf-gray-300 mb-1.5">
                  Ngày sinh
                </label>
                <input
                  type="date"
                  value={form.dateOfBirth}
                  onChange={(e) =>
                    setForm({ ...form, dateOfBirth: e.target.value })
                  }
                  className="w-full border border-wf-border rounded px-3 py-2 text-sm outline-none focus:border-wf-blue"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-wf-gray-300 mb-1.5">
                  Giới tính
                </label>
                <select
                  value={form.gender}
                  onChange={(e) => setForm({ ...form, gender: e.target.value })}
                  className="w-full border border-wf-border rounded px-3 py-2 text-sm outline-none focus:border-wf-blue bg-white"
                >
                  <option value="">-- Chọn giới tính --</option>
                  <option value="MALE">Nam</option>
                  <option value="FEMALE">Nữ</option>
                  <option value="OTHER">Khác</option>
                </select>
              </div>
            </div>
          </section>

          <section>
            <h3 className="text-sm font-bold text-wf-gray-700 uppercase tracking-wider mb-4 border-b border-[#f0f0f0] pb-2">
              Thông số Y tế Cơ bản
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-semibold text-wf-gray-300 mb-1.5">
                  Nhóm máu
                </label>
                <select
                  value={form.bloodType}
                  onChange={(e) =>
                    setForm({ ...form, bloodType: e.target.value })
                  }
                  className="w-full border border-wf-border rounded px-3 py-2 text-sm outline-none focus:border-wf-blue bg-white"
                >
                  <option value="">-- Chọn nhóm máu --</option>
                  {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map(
                    (bt) => (
                      <option key={bt} value={bt}>
                        {bt}
                      </option>
                    ),
                  )}
                </select>
              </div>
            </div>
          </section>

          <section>
            <h3 className="text-sm font-bold text-wf-gray-700 uppercase tracking-wider mb-4 border-b border-[#f0f0f0] pb-2">
              Liên hệ & Liên hệ khẩn cấp
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-semibold text-wf-gray-300 mb-1.5">
                  Số điện thoại cá nhân
                </label>
                <input
                  type="text"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="w-full border border-wf-border rounded px-3 py-2 text-sm outline-none focus:border-wf-blue"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-wf-gray-300 mb-1.5">
                  Địa chỉ hiện tại
                </label>
                <input
                  type="text"
                  value={form.address}
                  onChange={(e) =>
                    setForm({ ...form, address: e.target.value })
                  }
                  className="w-full border border-wf-border rounded px-3 py-2 text-sm outline-none focus:border-wf-blue"
                />
              </div>
              <div className="p-4 bg-[#fff9f9] border border-[#ffeded] rounded md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <label className="block text-xs font-semibold text-wf-red mb-1.5">
                    Người liên hệ khẩn cấp
                  </label>
                  <input
                    type="text"
                    value={form.emergencyContactName}
                    onChange={(e) =>
                      setForm({ ...form, emergencyContactName: e.target.value })
                    }
                    placeholder="Tên người thân"
                    className="w-full border border-[#ffcdcd] rounded px-3 py-2 text-sm outline-none focus:border-wf-red"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-wf-red mb-1.5">
                    Số điện thoại khẩn cấp
                  </label>
                  <input
                    type="text"
                    value={form.emergencyContactPhone}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        emergencyContactPhone: e.target.value,
                      })
                    }
                    placeholder="SĐT người thân"
                    className="w-full border border-[#ffcdcd] rounded px-3 py-2 text-sm outline-none focus:border-wf-red"
                  />
                </div>
              </div>
            </div>
          </section>
        </div>

        <div className="bg-[#fafafa] border-t border-wf-border p-4 flex items-center justify-between">
          <div>
            {success && (
              <span className="text-[#00a63e] text-sm font-medium flex items-center gap-1.5">
                <CheckCircle2 size={16} /> Đã lưu thông tin thành công
              </span>
            )}
          </div>
          <button
            type="submit"
            disabled={saving}
            className="bg-wf-blue text-white px-6 py-2.5 rounded text-sm font-semibold hover:bg-[#0055d4] transition-colors flex items-center gap-2 disabled:opacity-50"
          >
            {saving ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <Save size={16} />
            )}
            {saving ? "Đang lưu..." : "Lưu Hồ sơ"}
          </button>
        </div>
      </form>
    </div>
  );
}
