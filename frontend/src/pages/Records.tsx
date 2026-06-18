import { Link } from "react-router-dom";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  Search,
  Filter,
  FileText,
  UserRound,
  CalendarDays,
  PlusCircle,
} from "lucide-react";
import { medicalRecordsApi, patientsApi } from "../api";
import { useAuth } from "../hooks/useAuth";
import type { MedicalRecord, Patient } from "../types";

type FilterState = {
  q: string;
  patientId: string;
  dateFrom: string;
  dateTo: string;
};

type FormState = {
  patientId: string;
  title: string;
  diagnosisCode: string;
  diagnosisDescription: string;
  notes: string;
};

export function MedicalRecordsPage() {
  const { user } = useAuth();
  const [records, setRecords] = useState<MedicalRecord[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [filters, setFilters] = useState<FilterState>({
    q: "",
    patientId: "",
    dateFrom: "",
    dateTo: "",
  });
  const [form, setForm] = useState<FormState>({
    patientId: "",
    title: "",
    diagnosisCode: "",
    diagnosisDescription: "",
    notes: "",
  });
  const [error, setError] = useState<string | null>(null);

  const canCreate = user?.role === "DOCTOR";

  const params = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(filters).filter(([, value]) => value),
      ) as Record<string, string>,
    [filters],
  );

  const load = async () => {
    setLoading(true);
    try {
      const response = await medicalRecordsApi.getAll(params);
      setRecords(response.data ?? []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [params]);

  useEffect(() => {
    if (!canCreate) return;
    patientsApi
      .getAll(1, 100)
      .then((r) => setPatients(r.data ?? []))
      .catch(() => setPatients([]));
  }, [canCreate]);

  const handleCreate = async (event: FormEvent) => {
    event.preventDefault();
    if (!form.patientId) return;

    setCreating(true);
    setError(null);

    try {
      await medicalRecordsApi.create({
        patientId: form.patientId,
        title: form.title || undefined,
        diagnosisCode: form.diagnosisCode || undefined,
        diagnosisDescription: form.diagnosisDescription || undefined,
        notes: form.notes || undefined,
      });

      setForm({
        patientId: "",
        title: "",
        diagnosisCode: "",
        diagnosisDescription: "",
        notes: "",
      });

      await load();
    } catch (err: unknown) {
      const e = err as {
        response?: { status?: number; data?: { message?: string } };
      };

      if (e.response?.status === 403) {
        setError(
          e.response?.data?.message ??
            "Bạn chưa được cấp quyền để tạo bệnh án cho bệnh nhân này.",
        );
      } else {
        setError("Đã xảy ra lỗi khi tạo bệnh án. Vui lòng thử lại.");
      }
    } finally {
      setCreating(false);
    }
  };

  const clearFilters = () => {
    setFilters({ q: "", patientId: "", dateFrom: "", dateTo: "" });
  };

  const formatDate = (value: string) =>
    new Date(value).toLocaleDateString("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

  const totalAttachments = records.reduce(
    (sum, record) => sum + (record.attachments?.length ?? 0),
    0,
  );

  return (
    <div className="space-y-6">
      <section className="card-gradient p-6 md:p-7">
        <div className="relative z-1 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="wf-label">Medical Records</p>
            <h2 className="mt-2 text-2xl font-semibold md:text-3xl">Bệnh án</h2>
            <p className="mt-2 text-sm text-slate-600">
              Quản lý hồ sơ khám, chẩn đoán và tệp đính kèm theo từng bệnh nhân.
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700">
            <Filter size={14} />
            {Object.values(filters).some(Boolean)
              ? "Đang lọc dữ liệu"
              : "Hiển thị toàn bộ dữ liệu"}
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <article className="card-base p-4">
          <p className="wf-label">Tổng bệnh án</p>
          <p className="mt-2 text-3xl font-semibold">{records.length}</p>
        </article>
        <article className="card-base p-4">
          <p className="wf-label">Tổng tệp đính kèm</p>
          <p className="mt-2 text-3xl font-semibold">{totalAttachments}</p>
        </article>
        <article className="card-base p-4">
          <p className="wf-label">Vai trò hiện tại</p>
          <p className="mt-2 text-lg font-semibold">{user?.role ?? "N/A"}</p>
        </article>
      </section>

      <section className="card-base p-4 md:p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold">Bộ lọc tìm kiếm</h3>
          <button
            type="button"
            onClick={clearFilters}
            className="text-xs font-semibold text-slate-500 hover:text-wf-blue"
          >
            Xóa bộ lọc
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-5">
          <label className="md:col-span-2">
            <span className="wf-label mb-1 block">Từ khóa</span>
            <div className="relative">
              <Search
                size={16}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                value={filters.q}
                onChange={(e) =>
                  setFilters((p) => ({ ...p, q: e.target.value }))
                }
                placeholder="Tên bệnh nhân, mã ICD, chẩn đoán..."
                className="w-full pl-9 text-sm"
              />
            </div>
          </label>

          <label>
            <span className="wf-label mb-1 block">Patient ID</span>
            <input
              value={filters.patientId}
              onChange={(e) =>
                setFilters((p) => ({ ...p, patientId: e.target.value }))
              }
              placeholder="Nhập ID"
              className="w-full text-sm"
            />
          </label>

          <label>
            <span className="wf-label mb-1 block">Từ ngày</span>
            <input
              type="date"
              value={filters.dateFrom}
              onChange={(e) =>
                setFilters((p) => ({ ...p, dateFrom: e.target.value }))
              }
              className="w-full text-sm"
            />
          </label>

          <label>
            <span className="wf-label mb-1 block">Đến ngày</span>
            <input
              type="date"
              value={filters.dateTo}
              onChange={(e) =>
                setFilters((p) => ({ ...p, dateTo: e.target.value }))
              }
              className="w-full text-sm"
            />
          </label>
        </div>
      </section>

      {canCreate && (
        <form
          onSubmit={handleCreate}
          className="card-base space-y-4 p-5 md:p-6"
        >
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-base font-semibold">
              <PlusCircle size={18} className="text-wf-blue" />
              Tạo bệnh án mới
            </h3>
            <span className="wf-label">Doctor</span>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <label>
              <span className="wf-label mb-1 block">Bệnh nhân</span>
              <select
                value={form.patientId}
                onChange={(e) =>
                  setForm((p) => ({ ...p, patientId: e.target.value }))
                }
                className="w-full text-sm"
                required
              >
                <option value="">Chọn bệnh nhân</option>
                {patients.map((patient) => (
                  <option key={patient.id} value={patient.id}>
                    {patient.fullName}
                  </option>
                ))}
              </select>
            </label>

            <label>
              <span className="wf-label mb-1 block">Tiêu đề</span>
              <input
                value={form.title}
                onChange={(e) =>
                  setForm((p) => ({ ...p, title: e.target.value }))
                }
                placeholder="Ví dụ: Khám định kỳ tháng 05"
                className="w-full text-sm"
              />
            </label>

            <label>
              <span className="wf-label mb-1 block">Mã ICD-10</span>
              <input
                value={form.diagnosisCode}
                onChange={(e) =>
                  setForm((p) => ({ ...p, diagnosisCode: e.target.value }))
                }
                placeholder="Ví dụ: J06.9"
                className="w-full text-sm"
              />
            </label>

            <label>
              <span className="wf-label mb-1 block">Chẩn đoán</span>
              <input
                value={form.diagnosisDescription}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    diagnosisDescription: e.target.value,
                  }))
                }
                placeholder="Mô tả chẩn đoán chính"
                className="w-full text-sm"
              />
            </label>
          </div>

          <label className="block">
            <span className="wf-label mb-1 block">Ghi chú lâm sàng</span>
            <textarea
              value={form.notes}
              onChange={(e) =>
                setForm((p) => ({ ...p, notes: e.target.value }))
              }
              placeholder="Thông tin theo dõi, chỉ định bổ sung..."
              rows={4}
              className="w-full text-sm"
            />
          </label>

          {error && (
            <div className="rounded-lg border border-wf-red/20 bg-wf-red/10 px-3 py-2 text-sm text-wf-red">
              {error}
            </div>
          )}

          <button
            disabled={creating}
            className="rounded-lg bg-wf-blue px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0f4fcc] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {creating ? "Đang tạo..." : "Tạo bệnh án"}
          </button>
        </form>
      )}

      <section className="card-base overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] text-sm">
            <thead>
              <tr className="border-b border-wf-border bg-slate-50">
                <th className="px-5 py-3 text-left text-[10px] font-semibold uppercase tracking-[1.5px] text-wf-gray-300">
                  Bệnh nhân
                </th>
                <th className="px-5 py-3 text-left text-[10px] font-semibold uppercase tracking-[1.5px] text-wf-gray-300">
                  Chẩn đoán
                </th>
                <th className="px-5 py-3 text-left text-[10px] font-semibold uppercase tracking-[1.5px] text-wf-gray-300">
                  Bác sĩ
                </th>
                <th className="px-5 py-3 text-left text-[10px] font-semibold uppercase tracking-[1.5px] text-wf-gray-300">
                  Ngày tạo
                </th>
                <th className="px-5 py-3 text-right text-[10px] font-semibold uppercase tracking-[1.5px] text-wf-gray-300">
                  Tệp
                </th>
              </tr>
            </thead>
            <tbody>
              {records.map((record) => (
                <tr
                  key={record.id}
                  className="border-b border-wf-border/90 last:border-0 hover:bg-slate-50/70"
                >
                  <td className="px-5 py-4">
                    <Link
                      to={`/records/${record.id}`}
                      className="font-semibold text-wf-blue hover:underline"
                    >
                      {record.patient?.fullName ?? "Không rõ"}
                    </Link>
                    <div className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                      <FileText size={12} />
                      <span>
                        {record.title ?? `Record #${record.id.slice(0, 8)}`}
                      </span>
                    </div>
                  </td>

                  <td className="px-5 py-4">
                    <p>{record.diagnosisDescription ?? "Chưa có chẩn đoán"}</p>
                    {record.diagnosisCode && (
                      <span className="mt-1 inline-block rounded-full bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-600">
                        {record.diagnosisCode}
                      </span>
                    )}
                  </td>

                  <td className="px-5 py-4 text-slate-700">
                    <div className="flex items-center gap-2">
                      <UserRound size={14} className="text-slate-400" />
                      {record.createdByDoctor?.fullName ?? "-"}
                    </div>
                  </td>

                  <td className="px-5 py-4 text-slate-700">
                    <div className="flex items-center gap-2">
                      <CalendarDays size={14} className="text-slate-400" />
                      {formatDate(record.createdAt)}
                    </div>
                  </td>

                  <td className="px-5 py-4 text-right">
                    <span className="inline-flex min-w-7 items-center justify-center rounded-full bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-700">
                      {record.attachments?.length ?? 0}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {loading && (
          <div className="py-10 text-center text-sm text-slate-500">
            Đang tải dữ liệu bệnh án...
          </div>
        )}

        {!loading && records.length === 0 && (
          <div className="py-10 text-center text-sm text-slate-500">
            Không có bệnh án phù hợp với bộ lọc hiện tại.
          </div>
        )}
      </section>
    </div>
  );
}
