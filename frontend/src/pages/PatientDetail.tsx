import { Link, useParams } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import { patientsApi } from "../api";
import type { MedicalRecord, Patient } from "../types";
import {
  User,
  Loader2,
  AlertCircle,
  ArrowLeft,
  Shield,
  Phone,
  Mail,
  FileText,
  CalendarDays,
} from "lucide-react";

export function PatientDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [patient, setPatient] = useState<Patient | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      if (!id) return;
      setLoading(true);
      setError(null);

      try {
        const data = await patientsApi.getById(id);
        setPatient(data);
      } catch (err: unknown) {
        const e = err as {
          response?: { status?: number; data?: { message?: string } };
        };

        if (e.response?.status === 403) {
          setError(
            e.response?.data?.message ??
              "Bạn chưa được cấp quyền để xem thông tin bệnh nhân này.",
          );
        } else if (e.response?.status === 404) {
          setError("Không tìm thấy bệnh nhân.");
        } else {
          setError("Đã xảy ra lỗi khi tải hồ sơ bệnh nhân.");
        }
      } finally {
        setLoading(false);
      }
    };

    void load();
  }, [id]);

  const recentRecords = useMemo(
    () => (patient?.medicalRecords ?? []).slice(0, 5),
    [patient],
  );

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-wf-blue" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-[40vh] flex-col items-center justify-center gap-4 text-center">
        <AlertCircle className="h-10 w-10 text-wf-red" />
        <h2 className="text-lg font-semibold text-slate-800">Không thể truy cập hồ sơ</h2>
        <p className="max-w-md text-sm text-slate-500">{error}</p>
        <Link
          to="/patients"
          className="inline-flex items-center gap-2 rounded-lg bg-wf-blue px-4 py-2 text-sm font-semibold text-white"
        >
          <ArrowLeft size={16} />
          Quay lại danh sách bệnh nhân
        </Link>
      </div>
    );
  }

  if (!patient) return null;

  return (
    <div className="space-y-6">
      <section className="card-gradient p-6">
        <div className="relative z-[1] flex flex-wrap items-start justify-between gap-4">
          <div>
            <Link
              to="/patients"
              className="inline-flex items-center gap-1 text-sm font-medium text-wf-blue hover:underline"
            >
              <ArrowLeft size={14} /> Quay lại danh sách
            </Link>
            <h1 className="mt-2 text-2xl font-semibold">Hồ sơ bệnh nhân</h1>
            <p className="mt-1 text-sm text-slate-600">
              Theo dõi thông tin định danh, liên hệ và bệnh án gần đây.
            </p>
          </div>
          <div className="rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700">
            ID: {patient.id}
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <article className="card-base p-4">
          <p className="wf-label">Tổng bệnh án</p>
          <p className="mt-2 text-3xl font-semibold">{patient.medicalRecords?.length ?? 0}</p>
        </article>
        <article className="card-base p-4">
          <p className="wf-label">Nhóm máu</p>
          <p className="mt-2 text-3xl font-semibold text-rose-600">{patient.bloodType ?? "-"}</p>
        </article>
        <article className="card-base p-4">
          <p className="wf-label">Ngày tạo hồ sơ</p>
          <p className="mt-2 text-lg font-semibold">
            {new Date(patient.createdAt).toLocaleDateString("vi-VN")}
          </p>
        </article>
      </section>

      <section className="card-base p-6">
        <div className="mb-5 flex items-start gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-wf-blue/10">
            <User className="text-wf-blue" size={28} />
          </div>
          <div>
            <h2 className="text-xl font-semibold">{patient.fullName}</h2>
            <p className="mt-1 break-all text-sm text-slate-500">
              DID: {patient.user?.didAddress ?? "N/A"}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 text-sm md:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="wf-label mb-2">Thông tin cá nhân</p>
            <div className="space-y-2 text-slate-700">
              <p><strong>Họ tên:</strong> {patient.fullName}</p>
              <p><strong>CMND/CCCD:</strong> {patient.nationalId ?? "-"}</p>
              <p><strong>Địa chỉ:</strong> {patient.address ?? "-"}</p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="wf-label mb-2">Thông tin liên hệ</p>
            <div className="space-y-2 text-slate-700">
              <p className="flex items-center gap-2"><Mail size={14} className="text-slate-400" />{patient.user?.email ?? "-"}</p>
              <p className="flex items-center gap-2"><Phone size={14} className="text-slate-400" />{patient.phone ?? "-"}</p>
              <p className="flex items-center gap-2"><Shield size={14} className="text-slate-400" />Bảo hiểm: {patient.insuranceNumber ?? "-"}</p>
            </div>
          </div>
        </div>
      </section>

      <section className="card-base p-6">
        <h3 className="mb-4 flex items-center gap-2 text-base font-semibold">
          <FileText size={18} className="text-wf-blue" />
          Bệnh án gần đây
        </h3>

        {recentRecords.length > 0 ? (
          <div className="space-y-3">
            {recentRecords.map((record: MedicalRecord) => (
              <article
                key={record.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4"
              >
                <div>
                  <p className="font-semibold text-slate-800">
                    {record.diagnosisDescription ?? record.title ?? "Bệnh án"}
                  </p>
                  <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                    <CalendarDays size={12} />
                    {record.diagnosisCode ?? "N/A"} • {new Date(record.createdAt).toLocaleDateString("vi-VN")}
                  </p>
                </div>
                <Link
                  to={`/records/${record.id}`}
                  className="text-sm font-semibold text-wf-blue hover:underline"
                >
                  Xem chi tiết
                </Link>
              </article>
            ))}

            {(patient.medicalRecords?.length ?? 0) > 5 && (
              <p className="text-center text-xs text-slate-500">
                Và {(patient.medicalRecords?.length ?? 0) - 5} bệnh án khác.
              </p>
            )}
          </div>
        ) : (
          <div className="rounded-xl bg-slate-50 py-8 text-center text-sm text-slate-500">
            Chưa có bệnh án nào.
          </div>
        )}
      </section>
    </div>
  );
}
