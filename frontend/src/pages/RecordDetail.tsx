import { Link, useParams } from "react-router-dom";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { auditApi, medicalRecordsApi, visitsApi } from "../api";
import { useAuth } from "../hooks/useAuth";
import type { MedicalRecord, AuditLog, Visit, VerifyResult } from "../types";
import {
  ArrowLeft,
  ShieldCheck,
  Globe,
  AlertCircle,
  User,
  Link as LinkIcon,
  Loader2,
  FileText,
  CalendarDays,
  Upload,
  Activity,
  PencilLine,
  Save,
  X,
  PlusCircle,
} from "lucide-react";

function StatusBadge({ verifying, result }: { verifying: boolean; result: VerifyResult | null }) {
  const className = verifying
    ? "border-slate-200 bg-slate-100 text-slate-500"
    : result?.isValid
      ? "border-emerald-200 bg-emerald-100 text-emerald-700"
      : result
        ? "border-rose-200 bg-rose-100 text-rose-700"
        : "border-slate-200 bg-slate-100 text-slate-500";

  return (
    <div className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[10px] font-semibold uppercase tracking-[1.2px] ${className}`}>
      {verifying ? <Loader2 size={11} className="animate-spin" /> : result?.isValid ? <ShieldCheck size={11} /> : <AlertCircle size={11} />}
      {verifying ? "Đang đối soát" : result?.isValid ? "Toàn vẹn" : result ? "Bị thay đổi" : "Chưa xác minh"}
    </div>
  );
}

function VisitItem({ v }: { v: Visit }) {
  const [verifying, setVerifying] = useState(true);
  const [verifyResult, setVerifyResult] = useState<VerifyResult | null>(null);

  useEffect(() => {
    if (v.blockchainTxHash) {
      visitsApi
        .verifyIntegrity(v.id)
        .then(setVerifyResult)
        .catch(() => null)
        .finally(() => setVerifying(false));
    } else {
      setVerifying(false);
    }
  }, [v.id, v.blockchainTxHash]);

  const formatDate = (value: string) =>
    new Date(value).toLocaleDateString("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h4 className="font-semibold text-sm">{v.diagnosisDescription ?? v.chiefComplaint ?? "Lần khám"}</h4>
          <p className="mt-1 text-xs text-slate-500">{formatDate(v.visitDate)} • {v.doctor?.fullName ?? "-"}</p>
        </div>
        {v.blockchainTxHash && <StatusBadge verifying={verifying} result={verifyResult} />}
      </div>
      {v.treatmentPlan && <p className="mt-3 rounded-lg bg-slate-50 p-3 text-sm text-slate-700">{v.treatmentPlan}</p>}
    </article>
  );
}

export function MedicalRecordDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const [record, setRecord] = useState<MedicalRecord | null>(null);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [description, setDescription] = useState("");
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState(false);
  const [verifyResult, setVerifyResult] = useState<VerifyResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [creatingVisit, setCreatingVisit] = useState(false);
  const [editForm, setEditForm] = useState({
    title: "",
    diagnosisCode: "",
    diagnosisDescription: "",
    notes: "",
  });
  const [visitForm, setVisitForm] = useState({
    visitType: "OUTPATIENT" as "OUTPATIENT" | "INPATIENT" | "EMERGENCY",
    chiefComplaint: "",
    diagnosisCode: "",
    diagnosisDescription: "",
    treatmentPlan: "",
    notes: "",
  });

  const canUpload = user?.role === "DOCTOR" || user?.role === "ADMIN";
  const canEdit = user?.role === "DOCTOR";
  const canCreateVisit = user?.role === "DOCTOR";

  const load = async () => {
    if (!id) return;
    setLoading(true);
    setError(null);

    try {
      const data = await medicalRecordsApi.getById(id);
      setRecord(data);
      setEditForm({
        title: data.title ?? "",
        diagnosisCode: data.diagnosisCode ?? "",
        diagnosisDescription: data.diagnosisDescription ?? "",
        notes: data.notes ?? "",
      });
      const auditLogs = await auditApi.getByTarget("medical_records", id).catch(() => [] as AuditLog[]);
      setLogs(auditLogs);

      setVerifying(true);
      const result = await medicalRecordsApi.verifyIntegrity(id).catch(() => null);
      setVerifyResult(result);
      setVerifying(false);
    } catch (err: unknown) {
      const e = err as { response?: { status?: number; data?: { message?: string } } };
      if (e.response?.status === 403) setError(e.response.data?.message ?? "Bạn chưa được cấp quyền truy cập hồ sơ này.");
      else if (e.response?.status === 404) setError("Không tìm thấy bệnh án.");
      else setError("Đã xảy ra lỗi khi tải hồ sơ.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [id]);

  const upload = async (event: FormEvent) => {
    event.preventDefault();
    if (!file || !id) return;
    setUploading(true);
    setError(null);
    try {
      await medicalRecordsApi.uploadAttachment(id, file, description || undefined);
      setFile(null);
      setDescription("");
      await load();
    } catch (err: unknown) {
      const e = err as { response?: { status?: number; data?: { message?: string } } };
      if (e.response?.status === 403) setError(e.response?.data?.message ?? "Bạn chưa được cấp quyền đính kèm tài liệu.");
      else setError("Đã xảy ra lỗi khi tải lên tài liệu.");
    } finally {
      setUploading(false);
    }
  };

  const saveRecordEdit = async (event: FormEvent) => {
    event.preventDefault();
    if (!id || !record) return;

    setSaving(true);
    setError(null);
    try {
      await medicalRecordsApi.update(id, {
        title: editForm.title.trim() || undefined,
        diagnosisCode: editForm.diagnosisCode.trim() || undefined,
        diagnosisDescription: editForm.diagnosisDescription.trim() || undefined,
        notes: editForm.notes.trim() || undefined,
      });
      setIsEditing(false);
      await load();
    } catch (err: unknown) {
      const e = err as { response?: { status?: number; data?: { message?: string } } };
      if (e.response?.status === 403) {
        setError(e.response?.data?.message ?? "Bạn không có quyền sửa bệnh án này.");
      } else {
        setError("Không thể cập nhật bệnh án. Vui lòng thử lại.");
      }
    } finally {
      setSaving(false);
    }
  };

  const createVisit = async (event: FormEvent) => {
    event.preventDefault();
    if (!record) return;

    setCreatingVisit(true);
    setError(null);
    try {
      await visitsApi.create({
        patientId: record.patientId,
        recordId: record.id,
        visitType: visitForm.visitType,
        chiefComplaint: visitForm.chiefComplaint.trim() || undefined,
        diagnosisCode: visitForm.diagnosisCode.trim() || undefined,
        diagnosisDescription: visitForm.diagnosisDescription.trim() || undefined,
        treatmentPlan: visitForm.treatmentPlan.trim() || undefined,
        notes: visitForm.notes.trim() || undefined,
      });
      setVisitForm({
        visitType: "OUTPATIENT",
        chiefComplaint: "",
        diagnosisCode: "",
        diagnosisDescription: "",
        treatmentPlan: "",
        notes: "",
      });
      await load();
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      setError(e.response?.data?.message ?? "Không thể tạo lần khám. Vui lòng thử lại.");
    } finally {
      setCreatingVisit(false);
    }
  };

  const formatDate = (value: string) =>
    new Date(value).toLocaleDateString("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

  const stats = useMemo(() => ({
    visits: record?.visits?.length ?? 0,
    files: record?.attachments?.length ?? 0,
    logs: logs.length,
  }), [record, logs]);

  if (loading) {
    return (
      <div className="flex min-h-[40vh] flex-col items-center justify-center gap-4">
        <Loader2 className="h-8 w-8 animate-spin text-wf-blue" />
        <p className="text-sm text-slate-500">Đang truy xuất hồ sơ từ hệ thống...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-[40vh] flex-col items-center justify-center gap-4 text-center">
        <AlertCircle className="h-10 w-10 text-wf-red" />
        <h2 className="text-lg font-semibold">Không thể truy cập hồ sơ</h2>
        <p className="max-w-md text-sm text-slate-500">{error}</p>
        <Link to="/records" className="rounded-lg bg-wf-blue px-4 py-2 text-sm font-semibold text-white">Quay lại danh sách</Link>
      </div>
    );
  }

  if (!record) return <div className="py-10 text-sm text-slate-500">Không tìm thấy bệnh án.</div>;

  return (
    <div className="space-y-6 pb-12">
      <section className="card-gradient p-6">
        <div className="relative z-[1] flex flex-wrap items-start justify-between gap-4">
          <div>
            <Link to="/records" className="inline-flex items-center gap-1 text-sm font-medium text-wf-blue hover:underline"><ArrowLeft size={14} /> Quay lại danh sách</Link>
            <h2 className="mt-2 text-2xl font-semibold">{record.title ?? "Chi tiết bệnh án"}</h2>
            <p className="mt-2 flex items-center gap-2 text-sm text-slate-600"><User size={14} /> Tạo bởi {record.createdByDoctor?.fullName ?? "không rõ"} lúc {formatDate(record.createdAt)}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {record.blockchainTxHash && <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-100 px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-emerald-700"><LinkIcon size={10} /> Anchored</span>}
            {record.ipfsCid && <a href={`https://gateway.pinata.cloud/ipfs/${record.ipfsCid}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-100 px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-blue-700"><Globe size={10} /> IPFS</a>}
            <StatusBadge verifying={verifying} result={verifyResult} />
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <article className="card-base p-4"><p className="wf-label">Lượt khám</p><p className="mt-2 text-3xl font-semibold">{stats.visits}</p></article>
        <article className="card-base p-4"><p className="wf-label">Tệp đính kèm</p><p className="mt-2 text-3xl font-semibold">{stats.files}</p></article>
        <article className="card-base p-4"><p className="wf-label">Audit logs</p><p className="mt-2 text-3xl font-semibold">{stats.logs}</p></article>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <section className="card-base p-6">
            <h3 className="wf-label mb-4">Thông tin bệnh nhân</h3>
            <div className="grid grid-cols-1 gap-4 text-sm md:grid-cols-3">
              <div><p className="wf-label">Họ tên</p><p className="mt-1 font-semibold">{record.patient?.fullName ?? "-"}</p></div>
              <div><p className="wf-label">Giới tính</p><p className="mt-1 font-semibold">{record.patient?.gender ?? "-"}</p></div>
              <div><p className="wf-label">Nhóm máu</p><p className="mt-1 font-semibold text-rose-600">{record.patient?.bloodType ?? "-"}</p></div>
              <div className="md:col-span-3"><p className="wf-label">Địa chỉ DID</p><p className="mt-1 break-all rounded-lg bg-slate-50 p-2 font-mono text-xs text-slate-600">{record.patient?.user?.didAddress ?? "-"}</p></div>
            </div>
          </section>

          <section className="card-base p-6">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="wf-label">Chẩn đoán và ghi chú</h3>
              {canEdit && !isEditing && (
                <button
                  type="button"
                  onClick={() => setIsEditing(true)}
                  className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-wf-blue"
                >
                  <PencilLine size={13} /> Chỉnh sửa
                </button>
              )}
            </div>

            {isEditing ? (
              <form onSubmit={saveRecordEdit} className="space-y-3 text-sm">
                <label className="block">
                  <p className="wf-label mb-1">Tiêu đề bệnh án</p>
                  <input
                    value={editForm.title}
                    onChange={(e) => setEditForm((p) => ({ ...p, title: e.target.value }))}
                    className="w-full"
                    placeholder="Ví dụ: Tái khám định kỳ"
                  />
                </label>
                <label className="block">
                  <p className="wf-label mb-1">Mã ICD</p>
                  <input
                    value={editForm.diagnosisCode}
                    onChange={(e) => setEditForm((p) => ({ ...p, diagnosisCode: e.target.value }))}
                    className="w-full"
                    placeholder="Ví dụ: J06.9"
                  />
                </label>
                <label className="block">
                  <p className="wf-label mb-1">Mô tả bệnh lý</p>
                  <textarea
                    value={editForm.diagnosisDescription}
                    onChange={(e) =>
                      setEditForm((p) => ({ ...p, diagnosisDescription: e.target.value }))
                    }
                    className="w-full"
                    rows={3}
                    placeholder="Mô tả chẩn đoán"
                  />
                </label>
                <label className="block">
                  <p className="wf-label mb-1">Ghi chú bổ sung</p>
                  <textarea
                    value={editForm.notes}
                    onChange={(e) => setEditForm((p) => ({ ...p, notes: e.target.value }))}
                    className="w-full"
                    rows={4}
                    placeholder="Ghi chú lâm sàng"
                  />
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-1 rounded-lg bg-wf-blue px-3 py-2 text-xs font-semibold text-white disabled:opacity-60"
                  >
                    {saving ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
                    {saving ? "Đang lưu..." : "Lưu và đồng bộ IPFS"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsEditing(false);
                      setEditForm({
                        title: record.title ?? "",
                        diagnosisCode: record.diagnosisCode ?? "",
                        diagnosisDescription: record.diagnosisDescription ?? "",
                        notes: record.notes ?? "",
                      });
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-600"
                  >
                    <X size={13} /> Hủy
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-4 text-sm">
                <div className="rounded-lg border border-blue-100 bg-blue-50 p-3"><p className="wf-label">Mã ICD</p><p className="mt-1 font-mono font-semibold text-wf-blue">{record.diagnosisCode ?? "N/A"}</p></div>
                <div><p className="wf-label">Mô tả bệnh lý</p><p className="mt-1 text-slate-700">{record.diagnosisDescription ?? "-"}</p></div>
                <div><p className="wf-label">Ghi chú bổ sung</p><p className="mt-1 text-slate-700">{record.notes ?? "Không có ghi chú"}</p></div>
              </div>
            )}
          </section>

          <section className="card-base p-6">
            <div className="mb-4 flex items-center gap-2 text-sm font-semibold">
              <Activity size={16} className="text-wf-blue" />
              Lịch sử khám và điều trị
            </div>

            {canCreateVisit && (
              <form onSubmit={createVisit} className="mb-4 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <p className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <PlusCircle size={14} className="text-wf-blue" />
                  Tạo lần khám mới
                </p>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <label className="block">
                    <p className="wf-label mb-1">Loại khám</p>
                    <select
                      value={visitForm.visitType}
                      onChange={(e) =>
                        setVisitForm((p) => ({
                          ...p,
                          visitType: e.target.value as "OUTPATIENT" | "INPATIENT" | "EMERGENCY",
                        }))
                      }
                      className="w-full"
                    >
                      <option value="OUTPATIENT">Ngoại trú</option>
                      <option value="INPATIENT">Nội trú</option>
                      <option value="EMERGENCY">Cấp cứu</option>
                    </select>
                  </label>
                  <label className="block">
                    <p className="wf-label mb-1">Mã ICD</p>
                    <input
                      value={visitForm.diagnosisCode}
                      onChange={(e) => setVisitForm((p) => ({ ...p, diagnosisCode: e.target.value }))}
                      className="w-full"
                      placeholder="Ví dụ: J06.9"
                    />
                  </label>
                </div>
                <label className="block">
                  <p className="wf-label mb-1">Lý do khám</p>
                  <input
                    value={visitForm.chiefComplaint}
                    onChange={(e) => setVisitForm((p) => ({ ...p, chiefComplaint: e.target.value }))}
                    className="w-full"
                    placeholder="Triệu chứng chính"
                  />
                </label>
                <label className="block">
                  <p className="wf-label mb-1">Chẩn đoán</p>
                  <textarea
                    value={visitForm.diagnosisDescription}
                    onChange={(e) => setVisitForm((p) => ({ ...p, diagnosisDescription: e.target.value }))}
                    className="w-full"
                    rows={2}
                    placeholder="Mô tả chẩn đoán"
                  />
                </label>
                <label className="block">
                  <p className="wf-label mb-1">Phác đồ điều trị</p>
                  <textarea
                    value={visitForm.treatmentPlan}
                    onChange={(e) => setVisitForm((p) => ({ ...p, treatmentPlan: e.target.value }))}
                    className="w-full"
                    rows={2}
                    placeholder="Kế hoạch điều trị"
                  />
                </label>
                <label className="block">
                  <p className="wf-label mb-1">Ghi chú</p>
                  <textarea
                    value={visitForm.notes}
                    onChange={(e) => setVisitForm((p) => ({ ...p, notes: e.target.value }))}
                    className="w-full"
                    rows={2}
                    placeholder="Ghi chú bổ sung"
                  />
                </label>
                <button
                  type="submit"
                  disabled={creatingVisit}
                  className="inline-flex items-center gap-1 rounded-lg bg-wf-blue px-3 py-2 text-xs font-semibold text-white disabled:opacity-60"
                >
                  {creatingVisit ? <Loader2 size={13} className="animate-spin" /> : <PlusCircle size={13} />}
                  {creatingVisit ? "Đang tạo..." : "Tạo lần khám"}
                </button>
              </form>
            )}

            <div className="space-y-3">
              {record.visits?.map((visit) => <VisitItem key={visit.id} v={visit} />)}
              {(record.visits?.length ?? 0) === 0 && <div className="rounded-lg bg-slate-50 p-4 text-center text-sm text-slate-500">Chưa có lịch sử khám</div>}
            </div>
          </section>
        </div>

        <div className="space-y-6">
          <section className="card-base p-6">
            <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold"><Upload size={16} className="text-wf-blue" />Tệp đính kèm (IPFS)</h3>
            {canUpload && (
              <form onSubmit={upload} className="mb-5 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
                <input type="file" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="w-full text-xs" />
                <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Mô tả file..." className="w-full text-sm" />
                <button disabled={!file || uploading} className="w-full rounded-lg bg-wf-blue px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">{uploading ? "Đang tải lên..." : "Tải lên IPFS"}</button>
              </form>
            )}
            <div className="space-y-3">
              {record.attachments?.map((attachment) => (
                <article key={attachment.id} className="rounded-xl border border-slate-200 p-3">
                  <a href={attachment.ipfsUrl} target="_blank" rel="noreferrer" className="line-clamp-1 text-sm font-semibold text-wf-blue hover:underline">{attachment.fileName}</a>
                  <p className="mt-1 flex items-center gap-1 text-xs text-slate-500"><CalendarDays size={12} /> {formatDate(attachment.createdAt)}</p>
                  <p className="mt-1 truncate font-mono text-[11px] text-slate-500">CID: {attachment.ipfsCid}</p>
                </article>
              ))}
              {(record.attachments?.length ?? 0) === 0 && <div className="rounded-lg bg-slate-50 p-4 text-center text-sm text-slate-500">Chưa có file đính kèm</div>}
            </div>
          </section>

          <section className="card-base p-6">
            <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold"><FileText size={16} className="text-wf-blue" />Nhật ký hệ thống</h3>
            <div className="max-h-[320px] space-y-3 overflow-y-auto pr-1">
              {logs.map((log) => (
                <article key={log.id} className="border-b border-slate-100 pb-3 last:border-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold uppercase tracking-wide">{log.action}</p>
                    <p className="text-[11px] text-slate-500">{formatDate(log.timestamp)}</p>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">Bởi: {log.user?.displayName ?? log.user?.email ?? log.userId ?? "System"}</p>
                </article>
              ))}
              {logs.length === 0 && <p className="text-sm text-slate-500">Chưa có hoạt động nào.</p>}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
