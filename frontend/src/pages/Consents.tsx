import { useEffect, useState } from "react";
import { useAuth } from "../hooks/useAuth";
import { consentsApi, doctorsApi } from "../api";
import type { Consent, Doctor } from "../types";
import {
  CheckCircle2,
  XCircle,
  ShieldCheck,
  Loader2,
  UserRoundCog,
  User,
} from "lucide-react";
import { signAccessConsent, signRevokeConsent } from "../services/blockchain";

type StatusMsg = { type: "success" | "error" | "info"; msg: string };

export function ConsentsPage() {
  const { user } = useAuth();
  const [consents, setConsents] = useState<Consent[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [selectedDoctor, setSelectedDoctor] = useState("");
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<StatusMsg | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        if (user?.role === "PATIENT") {
          setConsents(await consentsApi.getMyConsents());
          setDoctors((await doctorsApi.getAll(1, 100)).data);
        } else {
          setConsents(await consentsApi.getGrantedToMe());
        }
      } catch {
        /* handled by empty state */
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [user]);

  const handleGrant = async () => {
    if (!selectedDoctor) return;
    setStatus({ type: "info", msg: "Đang lấy tham số ký từ hệ thống..." });
    try {
      const params = await consentsApi.getSigningParams(selectedDoctor);
      setStatus({ type: "info", msg: "Vui lòng xác nhận ký cấp quyền trên ví MetaMask..." });
      
      const { signature } = await signAccessConsent(
        params.patientAddress,
        params.doctorAddress,
        0, // Full scope
        0, // No expiration
        params.nonce
      );
      
      setStatus({ type: "info", msg: "Đang gửi giao dịch cấp quyền..." });
      await consentsApi.grant({
        grantedToUserId: selectedDoctor,
        signature,
        nonce: params.nonce
      });
      
      setStatus({ type: "success", msg: "Đã cấp quyền thành công trên Blockchain" });
      setConsents(await consentsApi.getMyConsents());
    } catch (error: any) {
      console.error("Lỗi khi cấp quyền:", error);
      const errorMsg = error?.message || error?.msg || "Lỗi khi cấp quyền";
      setStatus({ 
        type: "error", 
        msg: errorMsg.includes("rejected") || errorMsg.includes("denied") 
          ? "Bạn đã từ chối ký yêu cầu trên MetaMask" 
          : `Lỗi: ${errorMsg}` 
      });
    }
  };

  const handleRevoke = async (uid: string) => {
    setStatus({ type: "info", msg: "Đang lấy tham số ký để thu hồi..." });
    try {
      const params = await consentsApi.getSigningParams(uid);
      setStatus({ type: "info", msg: "Vui lòng xác nhận ký thu hồi trên ví MetaMask..." });
      
      const { signature } = await signRevokeConsent(
        params.patientAddress,
        params.doctorAddress,
        params.nonce
      );
      
      setStatus({ type: "info", msg: "Đang gửi giao dịch thu hồi quyền..." });
      await consentsApi.revoke({
        grantedToUserId: uid,
        signature,
        nonce: params.nonce
      });
      
      setStatus({ type: "success", msg: "Đã thu hồi quyền truy cập thành công trên Blockchain" });
      setConsents(await consentsApi.getMyConsents());
    } catch (error: any) {
      console.error("Lỗi khi thu hồi:", error);
      const errorMsg = error?.message || error?.msg || "Lỗi khi thu hồi";
      setStatus({ 
        type: "error", 
        msg: errorMsg.includes("rejected") || errorMsg.includes("denied") 
          ? "Bạn đã từ chối ký yêu cầu trên MetaMask" 
          : `Lỗi: ${errorMsg}` 
      });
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
      <div>
        <h2 className="text-2xl font-semibold">
          {user?.role === "PATIENT"
            ? "Quản lý quyền truy cập"
            : "Quyền được cấp"}
        </h2>
        <p className="text-sm text-wf-gray-300 mt-1">
          Cấp quyền hoặc thu hồi quyền truy cập hồ sơ bệnh án
          cho các bác sĩ.
        </p>
      </div>

      {user?.role === "PATIENT" && (
        <div className="bg-white border border-wf-border rounded-[8px] p-6 space-y-4">
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <ShieldCheck size={16} className="text-wf-blue" /> Cấp quyền cho
            bác sĩ mới
          </h3>
          <div className="flex gap-3">
            <select
              value={selectedDoctor}
              onChange={(e) => setSelectedDoctor(e.target.value)}
              className="flex-1 border border-wf-border rounded px-3 py-2.5 text-sm outline-none focus:border-wf-blue transition-colors"
            >
              <option value="">Chọn bác sĩ...</option>
              {doctors.map((d) => (
                <option key={d.userId} value={d.userId}>
                  {d.fullName}
                </option>
              ))}
            </select>
            <button
              onClick={handleGrant}
              className="bg-wf-blue text-white px-6 py-2.5 rounded text-sm font-semibold hover:bg-[#0055d4] transition-colors flex items-center gap-2"
              disabled={status?.type === "info"}
            >
              {status?.type === "info" && <Loader2 size={14} className="animate-spin" />}
              Cấp quyền
            </button>
          </div>
          {status && (
            <div
              className={`flex items-center gap-2 text-sm p-3 rounded-[4px] animate-in fade-in slide-in-from-top-1 ${
                status.type === "success"
                  ? "bg-wf-green/10 text-[#00a63e]"
                  : status.type === "error"
                    ? "bg-wf-red/10 text-wf-red"
                    : "bg-wf-blue/10 text-wf-blue"
              }`}
            >
              {status.type === "success" ? (
                <CheckCircle2 size={16} />
              ) : status.type === "error" ? (
                <XCircle size={16} />
              ) : (
                <Loader2 size={16} className="animate-spin" />
              )}
              {status.msg}
            </div>
          )}
        </div>
      )}

      <div className="space-y-3">
        <h3 className="text-[10px] uppercase tracking-[1.5px] font-semibold text-wf-gray-300">
          Danh sách quyền truy cập
        </h3>
        {consents.map((c) => (
          <div
            key={c.id}
            className="bg-white border border-wf-border rounded-[8px] p-5 flex justify-between items-center group hover:border-wf-blue/50 transition-colors"
          >
            <div className="flex items-center gap-4">
              <div
                className={`w-10 h-10 rounded-full flex items-center justify-center ${c.isActive ? "bg-wf-green/10 text-wf-green" : "bg-gray-100 text-gray-400"}`}
              >
                {user?.role === "PATIENT" ? (
                  <UserRoundCog size={20} />
                ) : (
                  <User size={20} />
                )}
              </div>
              <div>
                <p className="font-semibold text-sm">
                  {user?.role === "PATIENT"
                    ? (c.grantedToUser?.doctor?.fullName ??
                      c.grantedToUser?.email)
                    : c.patient?.fullName}
                </p>
                <div className="flex items-center gap-2 mt-1">
                  <span
                    className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded ${c.isActive ? "bg-wf-green/10 text-[#00a63e]" : "bg-wf-gray-300/10 text-wf-gray-300"}`}
                  >
                    {c.isActive ? "Hoạt động" : "Đã thu hồi"}
                  </span>
                  <span className="text-[10px] text-wf-gray-300">
                    Cấp ngày: {new Date(c.grantedAt).toLocaleDateString()}
                  </span>
                </div>
              </div>
            </div>
            {user?.role === "PATIENT" && c.isActive && (
              <button
                onClick={() => handleRevoke(c.grantedToUserId)}
                className="opacity-0 group-hover:opacity-100 border border-wf-red text-wf-red px-4 py-2 rounded text-xs font-semibold hover:bg-wf-red hover:text-white transition-all"
              >
                Thu hồi quyền
              </button>
            )}
          </div>
        ))}
        {consents.length === 0 && (
          <div className="py-12 bg-white border border-dashed border-wf-border rounded-[8px] text-center text-wf-gray-300 text-sm">
            Chưa có quyền truy cập nào được thiết lập.
          </div>
        )}
      </div>
    </div>
  );
}
