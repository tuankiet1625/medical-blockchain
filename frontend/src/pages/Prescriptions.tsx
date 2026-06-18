import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { useAuth } from "../hooks/useAuth";
import { prescriptionsApi, patientsApi } from "../api";
import type { Prescription } from "../types";
import {
  Pill,
  ArrowRight,
  Search,
  CheckCircle2,
  ShieldCheck,
  Loader2,
  AlertCircle,
} from "lucide-react";


export function PrescriptionItem({
  p,
  role,
  onDispense,
}: {
  p: Prescription;
  role: string | undefined;
  onDispense: (id: string) => void;
}) {
  const [verifying, setVerifying] = useState(true);
  const [verifyResult, setVerifyResult] = useState<{
    isValid: boolean;
    message: string;
  } | null>(null);

  useEffect(() => {
    if (p.blockchainTxHash) {
      prescriptionsApi
        .verifyIntegrity(p.id)
        .then(setVerifyResult)
        .catch((err: unknown) => console.error("Verification failed", err))
        .finally(() => setVerifying(false));
    } else {
      setVerifying(false);
    }
  }, [p.id, p.blockchainTxHash]);

  const formatDate = (d: string) =>
    new Date(d).toLocaleDateString("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });

  return (
    <div className="bg-white border border-wf-border rounded-[8px] p-6 hover:shadow-sm transition-shadow">
      <div className="flex justify-between items-start mb-4">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <span
              className={`text-[10px] uppercase tracking-wider font-bold px-2 py-0.5 rounded ${p.status === "ACTIVE" ? "bg-wf-green/10 text-wf-green" : p.status === "DISPENSED" ? "bg-wf-blue/10 text-wf-blue" : "bg-wf-gray-300/10 text-wf-gray-300"}`}
            >
              {p.status === "ACTIVE"
                ? "Đang hiệu lực"
                : p.status === "DISPENSED"
                  ? "Đã phát thuốc"
                  : p.status}
            </span>
            <span className="text-xs text-wf-gray-300">
              ID: {p.id.slice(0, 8)}...
            </span>
          </div>
          <p className="text-sm">
            Bệnh nhân:{" "}
            <span className="font-semibold text-wf-near-black">
              {p.patient?.fullName}
            </span>
          </p>
          <p className="text-xs text-wf-gray-300 mt-1">
            Bác sĩ: {p.doctor?.fullName} ({p.doctor?.specialty})
          </p>
          <p className="text-xs text-wf-gray-300">
            Ngày kê: {formatDate(p.prescribedDate)}
          </p>
        </div>
        <div className="flex flex-col items-end gap-2">
          {p.blockchainTxHash && (
            <div
              className={`text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded border flex items-center gap-1.5 ${
                verifying
                  ? "bg-gray-50 text-gray-400 border-gray-100"
                  : verifyResult?.isValid
                    ? "bg-wf-green/10 text-[#00a63e] border-wf-green/10"
                    : verifyResult
                      ? "bg-wf-red/10 text-wf-red border-wf-red/20"
                      : "bg-wf-green/10 text-wf-green border-wf-green/10"
              }`}
            >
              {verifying ? (
                <>
                  <Loader2 size={10} className="animate-spin" /> Verifying...
                </>
              ) : verifyResult?.isValid ? (
                <>
                  <ShieldCheck size={12} /> Verified
                </>
              ) : verifyResult ? (
                <>
                  <AlertCircle size={12} /> Tampered!
                </>
              ) : (
                <>
                  <ShieldCheck size={12} /> Anchored
                </>
              )}
            </div>
          )}
          {role === "PHARMACIST" && p.status === "ACTIVE" && (
            <button
              onClick={() => onDispense(p.id)}
              className="bg-wf-near-black text-white px-4 py-2 rounded text-xs font-semibold hover:bg-[#1a1a1a] transition-colors"
            >
              Phát thuốc
            </button>
          )}
        </div>
      </div>
      <div className="border-t border-wf-border pt-4">
        <h4 className="text-[10px] uppercase tracking-wider font-bold text-wf-gray-300 mb-3">
          Danh mục thuốc
        </h4>
        <div className="space-y-3">
          {p.items?.map((item, i) => (
            <div
              key={i}
              className="flex justify-between items-center text-sm border-b border-[#fafafa] pb-2 last:border-0"
            >
              <div>
                <p className="font-medium flex items-center gap-2">
                  <Pill size={14} className="text-wf-blue" />
                  {item.drugName}
                </p>
                <p className="text-xs text-wf-gray-300 ml-5">
                  {item.instructions}
                </p>
              </div>
              <div className="text-right">
                <p className="font-semibold">{item.dosage}</p>
                <p className="text-[10px] text-wf-gray-300 uppercase">
                  {item.frequency}, {item.durationDays} ngày
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function PrescriptionsPage() {
  const { user } = useAuth();
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [loading, setLoading] = useState(true);
  const [dispensingId, setDispensingId] = useState<string | null>(null);
  const [pharmacyData, setPharmacyData] = useState({
    pharmacyId: "",
    batchNumber: "",
  });

  useEffect(() => {
    loadPrescriptions();
  }, [user]);

  const loadPrescriptions = async () => {
    setLoading(true);
    try {
      let data: Prescription[] = [];
      if (user?.role === "DOCTOR")
        data = await prescriptionsApi.getMyPrescriptions();
      else if (user?.role === "PATIENT") {
        const profile = await patientsApi.getMyProfile();
        data = await prescriptionsApi.getByPatient(profile.id);
      }
      setPrescriptions(data);
    } catch (err: unknown) {
      console.error("Failed to load prescriptions", err);
    } finally {
      setLoading(false);
    }
  };

  const handleDispense = async (id: string) => {
    try {
      await prescriptionsApi.dispense(id, pharmacyData);
      setDispensingId(null);
      await loadPrescriptions();
      alert("Đã phát thuốc thành công và ghi nhận lên blockchain!");
    } catch {
      alert("Phát thuốc thất bại");
    }
  };

  const handlePharmacistSearch = async (val: string) => {
    if (!val) return;
    try {
      const data = await prescriptionsApi.getByPatient(val);
      setPrescriptions(data);
    } catch {
      try {
        const p = await prescriptionsApi.getById(val);
        setPrescriptions([p]);
      } catch {
        alert("Không tìm thấy đơn thuốc");
      }
    }
  };

  if (loading)
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="w-8 h-8 text-wf-blue animate-spin" />
      </div>
    );

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-semibold">Đơn thuốc</h2>
          <p className="text-sm text-wf-gray-300 mt-1">
            Quản lý và kê đơn thuốc bảo mật bằng Blockchain.
          </p>
        </div>
        {user?.role === "DOCTOR" && (
          <Link
            to="/visits"
            className="text-sm text-wf-blue font-semibold hover:underline flex items-center gap-1"
          >
            Tạo đơn thuốc từ lần khám <ArrowRight size={14} />
          </Link>
        )}
      </div>

      {user?.role === "PHARMACIST" && prescriptions.length === 0 && (
        <div className="bg-white border border-wf-border rounded-[8px] p-8 text-center max-w-2xl mx-auto shadow-sm">
          <div className="w-16 h-16 bg-wf-blue/10 text-wf-blue rounded-full flex items-center justify-center mx-auto mb-4">
            <Search size={32} />
          </div>
          <h3 className="text-lg font-semibold mb-2">
            Tìm kiếm đơn thuốc
          </h3>
          <p className="text-sm text-wf-gray-300 mb-6">
            Dược sĩ có thể tìm kiếm đơn thuốc của bệnh nhân
            bằng mã bệnh nhân hoặc ID đơn thuốc.
          </p>
          <div className="flex gap-2 max-w-md mx-auto">
            <input
              type="text"
              placeholder="Mã bệnh nhân hoặc ID đơn thuốc..."
              className="flex-1 border border-wf-border rounded px-3 py-2.5 text-sm outline-none focus:border-wf-blue transition-colors"
              onKeyDown={(e) => {
                if (e.key === "Enter")
                  handlePharmacistSearch((e.target as HTMLInputElement).value);
              }}
            />
            <button className="bg-wf-blue text-white px-6 py-2.5 rounded text-sm font-semibold hover:bg-[#0055d4] transition-colors">
              Tìm kiếm
            </button>
          </div>
        </div>
      )}

      <div className="space-y-4">
        {prescriptions.map((p) => (
          <div key={p.id}>
            <PrescriptionItem
              p={p}
              role={user?.role}
              onDispense={setDispensingId}
            />
            {dispensingId === p.id && (
              <div className="mt-[-16px] p-4 bg-[#f9f9f9] border border-wf-border border-t-0 rounded-b-[8px] space-y-4 animate-in fade-in slide-in-from-top-2">
                <h4 className="text-sm font-semibold">
                  Xác nhận phát thuốc
                </h4>
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="text"
                    placeholder="Mã nhà thuốc..."
                    className="border border-wf-border rounded px-3 py-2.5 text-sm outline-none focus:border-wf-blue bg-white"
                    value={pharmacyData.pharmacyId}
                    onChange={(e) =>
                      setPharmacyData({
                        ...pharmacyData,
                        pharmacyId: e.target.value,
                      })
                    }
                  />
                  <input
                    type="text"
                    placeholder="Số lô thuốc (Batch)..."
                    className="border border-wf-border rounded px-3 py-2.5 text-sm outline-none focus:border-wf-blue bg-white"
                    value={pharmacyData.batchNumber}
                    onChange={(e) =>
                      setPharmacyData({
                        ...pharmacyData,
                        batchNumber: e.target.value,
                      })
                    }
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => handleDispense(p.id)}
                    className="flex-1 bg-wf-green text-white py-2.5 rounded text-sm font-bold hover:bg-[#00c01e] transition-colors flex items-center justify-center gap-2"
                  >
                    <CheckCircle2 size={16} /> Xác nhận & Ghi Blockchain
                  </button>
                  <button
                    onClick={() => setDispensingId(null)}
                    className="px-4 py-2.5 border border-wf-border rounded text-sm font-semibold hover:bg-white transition-colors"
                  >
                    Hủy
                  </button>
                </div>
              </div>
            )}
          </div>
        ))}
        {prescriptions.length === 0 &&
          !loading &&
          user?.role !== "PHARMACIST" && (
            <div className="py-20 text-center bg-white border border-wf-border border-dashed rounded-[8px]">
              <div className="w-16 h-16 bg-gray-100 text-gray-400 rounded-full flex items-center justify-center mx-auto mb-4">
                <Pill size={32} />
              </div>
              <p className="text-wf-gray-300 text-sm font-medium">
                Bạn chưa có đơn thuốc nào.
              </p>
            </div>
          )}
      </div>
    </div>
  );
}
