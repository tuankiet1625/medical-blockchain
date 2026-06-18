import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, Loader2, Save, Stethoscope } from "lucide-react";
import { patientsApi, medicalRecordsApi, visitsApi } from "../api";
import type { Patient, MedicalRecord } from "../types";

export function CreateVisitPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const patientIdParam = searchParams.get("patientId");
  const recordIdParam = searchParams.get("recordId");

  const [loading, setLoading] = useState(false);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [records, setRecords] = useState<MedicalRecord[]>([]);
  
  const [selectedPatientId, setSelectedPatientId] = useState(patientIdParam ?? "");
  const [selectedRecordId, setSelectedRecordId] = useState(recordIdParam ?? "");

  const [form, setForm] = useState({
    visitType: "OUTPATIENT" as "OUTPATIENT" | "INPATIENT" | "EMERGENCY",
    chiefComplaint: "",
    diagnosisCode: "",
    diagnosisDescription: "",
    treatmentPlan: "",
    notes: "",
  });

  useEffect(() => {
    // Load patients if not provided
    if (!patientIdParam) {
      patientsApi.getAll().then(res => setPatients(res.data)).catch(console.error);
    } else {
      patientsApi.getById(patientIdParam).then(p => setPatients([p])).catch(console.error);
    }
  }, [patientIdParam]);

  useEffect(() => {
    if (selectedPatientId) {
      medicalRecordsApi.getAll({ patientId: selectedPatientId })
        .then(res => {
          setRecords(res.data);
          if (res.data.length > 0 && !selectedRecordId) {
            setSelectedRecordId(res.data[0].id);
          }
        })
        .catch(console.error);
    }
  }, [selectedPatientId, selectedRecordId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatientId || !selectedRecordId) return;

    setLoading(true);
    try {
      await visitsApi.create({
        patientId: selectedPatientId,
        recordId: selectedRecordId,
        ...form
      });
      navigate(`/records/${selectedRecordId}`);
    } catch (error) {
      console.error(error);
      alert("Không thể tạo lần khám. Vui lòng kiểm tra lại thông tin.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-20">
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-2 text-sm text-wf-gray-300 hover:text-wf-blue transition-colors"
      >
        <ArrowLeft size={16} /> Quay lại
      </button>

      <div className="flex items-center gap-3">
        <div className="w-12 h-12 rounded-xl bg-wf-blue/10 text-wf-blue flex items-center justify-center">
          <Stethoscope size={24} />
        </div>
        <div>
          <h2 className="text-2xl font-semibold">Tạo lần khám mới</h2>
          <p className="text-sm text-wf-gray-300">Ghi nhận thông tin thăm khám lâm sàng</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <section className="bg-white border border-wf-border rounded-[14px] p-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold uppercase tracking-wider text-wf-gray-300">Bệnh nhân</label>
              <select
                className="w-full"
                value={selectedPatientId}
                onChange={(e) => setSelectedPatientId(e.target.value)}
                disabled={!!patientIdParam}
                required
              >
                <option value="">Chọn bệnh nhân...</option>
                {patients.map(p => (
                  <option key={p.id} value={p.id}>{p.fullName} ({p.nationalId})</option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-bold uppercase tracking-wider text-wf-gray-300">Hồ sơ bệnh án</label>
              <select
                className="w-full"
                value={selectedRecordId}
                onChange={(e) => setSelectedRecordId(e.target.value)}
                disabled={!!recordIdParam}
                required
              >
                <option value="">Chọn bệnh án...</option>
                {records.map(r => (
                  <option key={r.id} value={r.id}>{r.title || `Bệnh án #${r.id.slice(0,8)}`}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold uppercase tracking-wider text-wf-gray-300">Loại hình</label>
              <select
                className="w-full"
                value={form.visitType}
                onChange={(e) => setForm({ ...form, visitType: e.target.value as any })}
              >
                <option value="OUTPATIENT">Ngoại trú</option>
                <option value="INPATIENT">Nội trú</option>
                <option value="EMERGENCY">Cấp cứu</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold uppercase tracking-wider text-wf-gray-300">Mã chẩn đoán (ICD)</label>
              <input
                className="w-full"
                placeholder="Ví dụ: J06.9"
                value={form.diagnosisCode}
                onChange={(e) => setForm({ ...form, diagnosisCode: e.target.value })}
              />
            </div>
          </div>
        </section>

        <section className="bg-white border border-wf-border rounded-[14px] p-6 space-y-4">
          <div className="space-y-1.5">
            <label className="text-[10px] font-bold uppercase tracking-wider text-wf-gray-300">Lý do thăm khám</label>
            <textarea
              className="w-full"
              rows={2}
              placeholder="Triệu chứng chính hoặc lý do khám..."
              value={form.chiefComplaint}
              onChange={(e) => setForm({ ...form, chiefComplaint: e.target.value })}
              required
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-[10px] font-bold uppercase tracking-wider text-wf-gray-300">Chẩn đoán chi tiết</label>
            <textarea
              className="w-full"
              rows={3}
              placeholder="Kết luận chẩn đoán của bác sĩ..."
              value={form.diagnosisDescription}
              onChange={(e) => setForm({ ...form, diagnosisDescription: e.target.value })}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-[10px] font-bold uppercase tracking-wider text-wf-gray-300">Kế hoạch điều trị</label>
            <textarea
              className="w-full"
              rows={3}
              placeholder="Hướng điều trị, phác đồ..."
              value={form.treatmentPlan}
              onChange={(e) => setForm({ ...form, treatmentPlan: e.target.value })}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-[10px] font-bold uppercase tracking-wider text-wf-gray-300">Ghi chú thêm</label>
            <textarea
              className="w-full"
              rows={2}
              placeholder="Các lưu ý khác..."
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </div>
        </section>

        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="px-6 py-2.5 rounded-lg text-sm font-semibold text-wf-gray-300 hover:bg-gray-100 transition-colors"
          >
            Hủy bỏ
          </button>
          <button
            type="submit"
            disabled={loading}
            className="bg-wf-blue text-white px-8 py-2.5 rounded-lg text-sm font-semibold hover:bg-[#0055d4] transition-colors flex items-center gap-2"
          >
            {loading ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}
            Lưu lần khám
          </button>
        </div>
      </form>
    </div>
  );
}
