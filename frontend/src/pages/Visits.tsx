import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { useAuth } from "../hooks/useAuth";
import { visitsApi } from "../api";
import type { Visit, VerifyResult } from "../types";
import {
  Loader2,
  Plus,
  ArrowRight,
  ShieldCheck,
  Stethoscope,
  AlertCircle,
} from "lucide-react";

export function VisitItem({ v, role }: { v: Visit; role: string | undefined }) {
  const [verifying, setVerifying] = useState(true);
  const [verifyResult, setVerifyResult] = useState<VerifyResult | null>(null);

  useEffect(() => {
    if (v.blockchainTxHash) {
      visitsApi
        .verifyIntegrity(v.id)
        .then(setVerifyResult)
        .catch((err: unknown) => console.error("Verification failed", err))
        .finally(() => setVerifying(false));
    } else {
      setVerifying(false);
    }
  }, [v.id, v.blockchainTxHash]);

  const formatDate = (d: string) =>
    new Date(d).toLocaleDateString("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

  return (
    <div className="bg-white border border-wf-border rounded-[8px] p-6 hover:shadow-sm hover:border-wf-blue/30 transition-all group">
      <div className="flex justify-between items-start">
        <div className="flex gap-4">
          <div
            className={`w-12 h-12 rounded-lg flex items-center justify-center shrink-0 ${v.visitType === "EMERGENCY" ? "bg-wf-red/10 text-wf-red" : "bg-wf-blue/10 text-wf-blue"}`}
          >
            <Stethoscope size={24} />
          </div>
          <div>
            <div className="flex items-center gap-3 mb-2">
              <span
                className={`text-[10px] uppercase tracking-wider font-bold px-2 py-0.5 rounded ${v.visitType === "EMERGENCY" ? "bg-wf-red/10 text-wf-red" : v.visitType === "INPATIENT" ? "bg-orange-500/10 text-orange-500" : "bg-wf-blue/10 text-wf-blue"}`}
              >
                {v.visitType === "OUTPATIENT"
                  ? "Ngoại trú"
                  : v.visitType === "INPATIENT"
                    ? "Nội trú"
                    : "Cấp cứu"}
              </span>
              <span className="text-xs text-wf-gray-300">
                {formatDate(v.visitDate)}
              </span>
            </div>
            <h3 className="font-semibold text-wf-near-black group-hover:text-wf-blue transition-colors">
              {v.chiefComplaint ?? "Khám tổng quát"}
            </h3>
            {v.diagnosisDescription && (
              <p className="text-sm text-wf-gray-700 mt-1 line-clamp-1">
                Chẩn đoán: {v.diagnosisDescription}
              </p>
            )}
          </div>
        </div>
        <div className="text-right flex flex-col items-end gap-3">
          {v.blockchainTxHash && (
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
                  <ShieldCheck size={12} /> Blockchain Verified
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
          {role === "DOCTOR" && (
            <Link
              to={`/prescriptions/new?visitId=${v.id}`}
              className="text-[10px] font-bold text-wf-blue uppercase tracking-widest hover:underline flex items-center gap-1"
            >
              Kê đơn thuốc <ArrowRight size={14} />
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}

export function VisitsPage() {
  const { user } = useAuth();
  const [visits, setVisits] = useState<Visit[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const data =
          user?.role === "DOCTOR" ? await visitsApi.getMyVisits() : [];
        setVisits(data);
      } catch {
        /* empty state handled below */
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [user]);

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
          <h2 className="text-2xl font-semibold">Lịch sử khám bệnh</h2>
          <p className="text-wf-gray-300 text-sm mt-1">
            {visits.length} lần khám đã được thực hiện
          </p>
        </div>
        {user?.role === "DOCTOR" && (
          <Link
            to="/visits/new"
            className="bg-wf-blue text-white px-5 py-2.5 rounded text-sm font-semibold hover:bg-[#0055d4] transition-colors flex items-center gap-2"
          >
            <Plus size={16} /> Tạo lần khám
          </Link>
        )}
      </div>
      <div className="space-y-4">
        {visits.map((v) => (
          <VisitItem key={v.id} v={v} role={user?.role} />
        ))}
        {visits.length === 0 && (
          <div className="py-20 text-center bg-white border border-wf-border border-dashed rounded-[8px]">
            <div className="w-16 h-16 bg-gray-100 text-gray-400 rounded-full flex items-center justify-center mx-auto mb-4">
              <Stethoscope size={32} />
            </div>
            <p className="text-wf-gray-300 text-sm font-medium">
              Chưa có lần khám nào được ghi nhận.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
