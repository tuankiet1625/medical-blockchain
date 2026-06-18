import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { useAuth } from "../hooks/useAuth";
import { patientsApi } from "../api";
import type { Patient } from "../types";
import { Loader2, ArrowRight, User } from "lucide-react";


export function PatientsPage() {
  const { user } = useAuth();
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    patientsApi
      .getAll()
      .then((r) => {
        setPatients(r.data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  if (user?.role !== "DOCTOR" && user?.role !== "ADMIN") {
    return (
      <div className="py-20 text-center text-wf-gray-300">
        Trang này chỉ dành cho Bác sĩ và Quản trị viên.
      </div>
    );
  }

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
          <h2 className="text-2xl font-semibold">Danh sách bệnh nhân</h2>
          <p className="text-wf-gray-300 text-sm mt-1">
            {patients.length} bệnh nhân trong hệ thống
          </p>
        </div>
      </div>
      <div className="bg-white border border-wf-border rounded-[8px] overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-[#fafafa] border-b border-wf-border">
              <th className="text-left px-6 py-3 text-[10px] uppercase tracking-[1.5px] font-semibold text-wf-gray-300">
                Họ tên
              </th>
              <th className="text-left px-6 py-3 text-[10px] uppercase tracking-[1.5px] font-semibold text-wf-gray-300">
                Email
              </th>
              <th className="text-left px-6 py-3 text-[10px] uppercase tracking-[1.5px] font-semibold text-wf-gray-300">
                SĐT
              </th>
              <th className="text-left px-6 py-3 text-[10px] uppercase tracking-[1.5px] font-semibold text-wf-gray-300">
                Nhóm máu
              </th>
              <th className="text-right px-6 py-3 text-[10px] uppercase tracking-[1.5px] font-semibold text-wf-gray-300">
                Hành động
              </th>
            </tr>
          </thead>
          <tbody>
            {patients.map((p) => (
              <tr
                key={p.id}
                className="border-b border-wf-border last:border-0 hover:bg-[#fafafa] transition-colors"
              >
                <td className="px-6 py-4">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-gray-400">
                      <User size={16} />
                    </div>
                    <span className="font-medium">{p.fullName}</span>
                  </div>
                </td>
                <td className="px-6 py-4 text-wf-gray-700">{p.user?.email}</td>
                <td className="px-6 py-4 text-wf-gray-700">
                  {p.phone ?? "—"}
                </td>
                <td className="px-6 py-4">
                  <span className="bg-wf-red/10 text-wf-red text-[10px] font-bold px-2 py-0.5 rounded">
                    {p.bloodType ?? "—"}
                  </span>
                </td>
                <td className="px-6 py-4 text-right">
                  <Link
                    to={`/patients/${p.id}`}
                    className="text-wf-blue text-xs font-semibold hover:underline flex items-center justify-end gap-1"
                  >
                    Chi tiết <ArrowRight size={14} />
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {patients.length === 0 && (
          <div className="py-12 text-center text-wf-gray-300 text-sm italic">
            Chưa có bệnh nhân nào trong hệ thống
          </div>
        )}
      </div>
    </div>
  );
}
