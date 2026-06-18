import { useEffect, useState } from "react";
import { auditApi } from "../api";
import { useAuth } from "../hooks/useAuth";
import type { AuditLog } from "../types";
import {
  Shield,
  Clock,
  Activity,
  Loader2,
  AlertCircle,
} from "lucide-react";

export function AuditLogPage() {
  const { user } = useAuth();
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const response =
          user?.role === "ADMIN"
            ? await auditApi.getAll(1, 100)
            : await auditApi.getMyActivity(1, 100);
        setLogs(response.data);
      } catch (err: unknown) {
        console.error("Failed to load audit logs", err);
        setError("Không thể tải nhật ký hoạt động. Vui lòng thử lại sau.");
      } finally {
        setLoading(false);
      }
    };
    if (user) load();
  }, [user]);

  const formatDate = (value: string) =>
    new Date(value).toLocaleDateString("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

  if (loading) {
    return (
      <div className="flex justify-center items-center py-20">
        <Loader2 className="animate-spin text-wf-blue" size={32} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3 mb-8">
        <div className="w-12 h-12 rounded-full bg-wf-near-black/5 text-wf-near-black flex items-center justify-center">
          <Shield size={24} />
        </div>
        <div>
          <h2 className="text-2xl font-semibold text-wf-near-black">
            Nhật ký Hệ thống
          </h2>
          <p className="text-wf-gray-300 text-sm mt-1">
            Theo dõi tất cả các hoạt động truy cập và thay đổi dữ liệu trên nền
            tảng Blockchain.
          </p>
        </div>
      </div>

      {error && (
        <div className="bg-wf-red/10 border border-wf-red/20 text-wf-red p-4 rounded-lg flex items-center gap-3">
          <AlertCircle size={20} />
          <p className="text-sm font-medium">{error}</p>
        </div>
      )}

      <div className="bg-white border border-wf-border rounded-[8px] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#fafafa] border-b border-wf-border">
                <th className="px-6 py-4 text-[10px] uppercase tracking-wider font-bold text-wf-gray-300">
                  Thời gian
                </th>
                <th className="px-6 py-4 text-[10px] uppercase tracking-wider font-bold text-wf-gray-300">
                  Hành động
                </th>
                <th className="px-6 py-4 text-[10px] uppercase tracking-wider font-bold text-wf-gray-300">
                  Người thực hiện
                </th>
                <th className="px-6 py-4 text-[10px] uppercase tracking-wider font-bold text-wf-gray-300">
                  Đối tượng
                </th>
                <th className="px-6 py-4 text-[10px] uppercase tracking-wider font-bold text-wf-gray-300">
                  Chi tiết
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f5f5f5]">
              {logs.map((log) => (
                <tr
                  key={log.id}
                  className="hover:bg-[#f9f9f9] transition-colors"
                >
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2 text-xs text-wf-gray-700">
                      <Clock size={12} className="text-wf-gray-300" />
                      {formatDate(log.timestamp)}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className="text-[10px] font-bold uppercase px-2 py-1 rounded bg-wf-blue/5 text-wf-blue border border-wf-blue/10">
                      {log.action}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-full bg-gray-100 flex items-center justify-center text-[10px] font-bold">
                        {log.user?.displayName?.charAt(0) ??
                          log.user?.email?.charAt(0) ??
                          "?"}
                      </div>
                      <div className="text-xs">
                        <p className="font-semibold text-wf-near-black">
                          {log.user?.displayName ?? "Hệ thống"}
                        </p>
                        <p className="text-[10px] text-wf-gray-300 lowercase">
                          {log.user?.email}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-xs font-medium text-wf-gray-700">
                    <div className="flex items-center gap-1.5 uppercase tracking-tighter text-[10px] text-wf-gray-300 font-bold">
                      <Activity size={10} />
                      {log.targetTable}
                    </div>
                    <div className="mt-0.5 font-mono text-[9px] truncate max-w-[100px]">
                      {log.targetId}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <p className="text-xs text-wf-gray-700 line-clamp-1 italic">
                      {log.details
                        ? typeof log.details === "string"
                          ? log.details
                          : JSON.stringify(log.details)
                        : "-"}
                    </p>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {logs.length === 0 && !loading && (
          <div className="py-20 text-center">
            <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-4">
              <Shield size={32} className="text-gray-300" />
            </div>
            <p className="text-wf-gray-300 text-sm font-medium">
              Chưa có nhật ký hoạt động nào được ghi nhận.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
