import { useNavigate, useSearchParams } from "react-router-dom";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { ShieldCheck, AlertCircle, Loader2 } from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import { prescriptionsApi, visitsApi } from "../api";
import type { VerifyResult, Visit } from "../types";

type DrugItem = {
  drugName: string;
  dosage: string;
  frequency: string;
  durationDays: number;
  quantity: number;
  instructions: string;
};

type VisitWithRecord = Visit & {
  record?: { patientId?: string; patient?: { fullName?: string } };
};

const EMPTY_ITEM: DrugItem = {
  drugName: "",
  dosage: "",
  frequency: "",
  durationDays: 7,
  quantity: 1,
  instructions: "",
};

export function CreatePrescriptionPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialVisitId = searchParams.get("visitId") ?? "";

  const [loading, setLoading] = useState(false);
  const [loadingVisits, setLoadingVisits] = useState(true);
  const [visitId, setVisitId] = useState(initialVisitId);
  const [patientId, setPatientId] = useState("");
  const [visit, setVisit] = useState<VisitWithRecord | null>(null);
  const [doctorVisits, setDoctorVisits] = useState<VisitWithRecord[]>([]);
  const [items, setItems] = useState<DrugItem[]>([EMPTY_ITEM]);

  const [verifyingVisit, setVerifyingVisit] = useState(false);
  const [visitVerify, setVisitVerify] = useState<VerifyResult | null>(null);

  useEffect(() => {
    const loadDoctorVisits = async () => {
      setLoadingVisits(true);
      try {
        const data = (await visitsApi.getMyVisits()) as VisitWithRecord[];
        setDoctorVisits(data);
      } catch {
        setDoctorVisits([]);
      } finally {
        setLoadingVisits(false);
      }
    };

    if (user?.role === "DOCTOR") {
      void loadDoctorVisits();
    }
  }, [user?.role]);

  useEffect(() => {
    if (!visitId) {
      setVisit(null);
      setPatientId("");
      setVisitVerify(null);
      return;
    }

    const selected = doctorVisits.find((v) => v.id === visitId) ?? null;
    if (selected) {
      setVisit(selected);
      setPatientId(selected.record?.patientId ?? "");
    }

    const verifyVisit = async () => {
      setVerifyingVisit(true);
      try {
        const result = await visitsApi.verifyIntegrity(visitId);
        setVisitVerify(result);
      } catch {
        setVisitVerify({
          isValid: false,
          message: "Không thể xác minh lần khám trên blockchain",
        });
      } finally {
        setVerifyingVisit(false);
      }
    };

    void verifyVisit();
  }, [visitId, doctorVisits]);

  const addItem = () => setItems([...items, { ...EMPTY_ITEM }]);
  const removeItem = (index: number) =>
    setItems(items.filter((_, i) => i !== index));
  const updateItem = (
    index: number,
    field: keyof DrugItem,
    value: string | number,
  ) => {
    setItems(
      items.map((item, i) =>
        i === index ? { ...item, [field]: value } : item,
      ),
    );
  };

  const canSubmit = useMemo(() => {
    if (!visitId || !patientId) return false;
    if (verifyingVisit) return false;
    if (!visitVerify?.isValid) return false;
    if (items.some((it) => !it.drugName.trim())) return false;
    return true;
  }, [visitId, patientId, verifyingVisit, visitVerify, items]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    if (!visitId || !patientId) {
      alert("Vui lòng chọn lần khám hợp lệ");
      return;
    }
    if (!visitVerify?.isValid) {
      alert("Lần khám chưa xác minh blockchain hoặc dữ liệu không toàn vẹn");
      return;
    }
    if (items.some((it) => !it.drugName.trim())) {
      alert("Tên thuốc không được để trống");
      return;
    }

    setLoading(true);
    try {
      await prescriptionsApi.create({ visitId, patientId, items } as Parameters<
        typeof prescriptionsApi.create
      >[0]);
      alert("Đã tạo đơn thuốc và ghi hash lên blockchain thành công!");
      await navigate("/prescriptions");
    } catch {
      alert("Lỗi khi tạo đơn thuốc");
    } finally {
      setLoading(false);
    }
  };

  if (user?.role !== "DOCTOR") {
    return (
      <div className="p-10 text-center text-wf-gray-300">
        Chỉ bác sĩ mới có quyền kê đơn thuốc.
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div>
        <h2 className="text-2xl font-semibold">Kê đơn thuốc mới</h2>
        <p className="text-sm text-wf-gray-300 mt-1">
          Đơn thuốc sẽ được mã hóa và lưu trữ minh bạch trên hệ thống.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="bg-white border border-wf-border rounded-[8px] p-6 space-y-4">
          <h3 className="text-[10px] uppercase tracking-wider font-bold text-wf-gray-300">
            Thông tin lần khám
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-wf-gray-700 mb-1.5">
                Chọn lần khám *
              </label>
              <select
                value={visitId}
                onChange={(e) => setVisitId(e.target.value)}
                className="w-full border border-wf-border rounded px-3 py-2 text-sm outline-none focus:border-wf-blue"
                required
                disabled={loadingVisits}
              >
                <option value="">
                  {loadingVisits ? "Đang tải lần khám..." : "Chọn lần khám"}
                </option>
                {doctorVisits.map((v) => (
                  <option key={v.id} value={v.id}>
                    {new Date(v.visitDate).toLocaleDateString("vi-VN")} - {v.record?.patient?.fullName ?? "Bệnh nhân"} - {v.diagnosisCode ?? "N/A"}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-wf-gray-700 mb-1.5">
                Bệnh nhân
              </label>
              <div className="w-full bg-[#f9f9f9] border border-wf-border rounded px-3 py-2 text-sm text-wf-gray-700">
                {visit?.record?.patient?.fullName ?? "Chưa xác định"}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="font-semibold text-wf-gray-700">Kiểm tra blockchain:</span>
            {verifyingVisit ? (
              <span className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-1 text-slate-500">
                <Loader2 size={12} className="animate-spin" /> Đang xác minh
              </span>
            ) : visitVerify?.isValid ? (
              <span className="inline-flex items-center gap-1 rounded border border-wf-green/20 bg-wf-green/10 px-2 py-1 text-wf-green">
                <ShieldCheck size={12} /> Toàn vẹn
              </span>
            ) : visitId ? (
              <span className="inline-flex items-center gap-1 rounded border border-wf-red/20 bg-wf-red/10 px-2 py-1 text-wf-red">
                <AlertCircle size={12} /> Không hợp lệ
              </span>
            ) : null}
          </div>

          {visit && (
            <div className="text-xs p-3 bg-wf-blue/5 border border-wf-blue/10 rounded text-wf-blue">
              <strong>Chẩn đoán:</strong> {visit.diagnosisDescription ?? "-"}
            </div>
          )}
          {visitId && visitVerify && !visitVerify.isValid && (
            <div className="text-xs p-3 bg-wf-red/10 border border-wf-red/20 rounded text-wf-red">
              {visitVerify.message}
            </div>
          )}
        </div>

        <div className="bg-white border border-wf-border rounded-[8px] p-6 space-y-6">
          <div className="flex justify-between items-center">
            <h3 className="text-[10px] uppercase tracking-wider font-bold text-wf-gray-300">
              Danh mục thuốc
            </h3>
            <button
              type="button"
              onClick={addItem}
              className="text-xs text-wf-blue font-semibold hover:underline"
            >
              + Thêm thuốc
            </button>
          </div>
          <div className="space-y-4">
            {items.map((item, index) => (
              <div
                key={index}
                className="relative p-4 border border-[#f0f0f0] rounded-[6px] bg-[#fafafa]"
              >
                {items.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeItem(index)}
                    className="absolute top-2 right-2 text-wf-red hover:text-red-700"
                  >
                    x
                  </button>
                )}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="lg:col-span-2">
                    <label className="block text-[10px] uppercase font-bold text-wf-gray-300 mb-1">
                      Tên thuốc *
                    </label>
                    <input
                      type="text"
                      value={item.drugName}
                      onChange={(e) =>
                        updateItem(index, "drugName", e.target.value)
                      }
                      className="w-full border border-wf-border rounded px-2 py-1.5 text-sm"
                      placeholder="VD: Paracetamol 500mg"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase font-bold text-wf-gray-300 mb-1">
                      Liều lượng
                    </label>
                    <input
                      type="text"
                      value={item.dosage}
                      onChange={(e) =>
                        updateItem(index, "dosage", e.target.value)
                      }
                      className="w-full border border-wf-border rounded px-2 py-1.5 text-sm"
                      placeholder="1 viên"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase font-bold text-wf-gray-300 mb-1">
                      Tần suất
                    </label>
                    <input
                      type="text"
                      value={item.frequency}
                      onChange={(e) =>
                        updateItem(index, "frequency", e.target.value)
                      }
                      className="w-full border border-wf-border rounded px-2 py-1.5 text-sm"
                      placeholder="2 lần/ngày"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase font-bold text-wf-gray-300 mb-1">
                      Số ngày
                    </label>
                    <input
                      type="number"
                      value={item.durationDays}
                      onChange={(e) =>
                        updateItem(
                          index,
                          "durationDays",
                          parseInt(e.target.value, 10),
                        )
                      }
                      className="w-full border border-wf-border rounded px-2 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase font-bold text-wf-gray-300 mb-1">
                      Số lượng
                    </label>
                    <input
                      type="number"
                      value={item.quantity}
                      onChange={(e) =>
                        updateItem(index, "quantity", parseInt(e.target.value, 10))
                      }
                      className="w-full border border-wf-border rounded px-2 py-1.5 text-sm"
                    />
                  </div>
                  <div className="lg:col-span-2">
                    <label className="block text-[10px] uppercase font-bold text-wf-gray-300 mb-1">
                      Hướng dẫn
                    </label>
                    <input
                      type="text"
                      value={item.instructions}
                      onChange={(e) =>
                        updateItem(index, "instructions", e.target.value)
                      }
                      className="w-full border border-wf-border rounded px-2 py-1.5 text-sm"
                      placeholder="Uống sau khi ăn"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex gap-4">
          <button
            type="submit"
            disabled={loading || !canSubmit}
            className="flex-1 bg-wf-near-black text-white py-4 rounded-[4px] font-bold hover:bg-[#1a1a1a] disabled:opacity-50"
          >
            {loading ? "Đang xác thực & Ghi Blockchain..." : "Hoàn tất kê đơn"}
          </button>
          <button
            type="button"
            onClick={() => window.history.back()}
            className="px-8 border border-wf-border rounded-[4px] font-semibold hover:bg-[#f5f5f5]"
          >
            Hủy
          </button>
        </div>
      </form>
    </div>
  );
}
