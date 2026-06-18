import React from "react";
import type { MedicalRecord } from "../types";

interface Props {
  records: MedicalRecord[];
  onFetch?: () => void;
}

function formatDate(dateStr: string | number): string {
  const d = typeof dateStr === "number" ? new Date(dateStr * 1000) : new Date(dateStr);
  return d.toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export const RecordList: React.FC<Props> = ({ records }) => {
  if (records.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-wf-gray-300 space-y-4">
        <span className="text-4xl">📁</span>
        <p className="text-sm font-medium">Không tìm thấy bệnh án nào cho tài khoản này.</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      {records.map((r, i) => (
        <div
          key={i}
          className="bg-white border border-wf-border p-5 rounded-[8px] hover:border-wf-blue transition-all duration-300 group flex flex-col justify-between"
        >
          <div>
            <div className="flex justify-between items-start mb-3">
              <span className="bg-wf-blue/5 text-wf-blue text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded">
                {r.diagnosisCode ?? "Bệnh án"}
              </span>
              <span className="text-[10px] text-wf-gray-300 font-medium uppercase tracking-wider">
                ID: #{r.id.slice(0, 8)}...
              </span>
            </div>
            
            <h4 className="text-lg font-semibold text-wf-near-black mb-2 line-clamp-1">
              {r.diagnosisDescription ?? r.title ?? "Chi tiết bệnh án"}
            </h4>
            
            <div className="space-y-2 text-xs text-wf-gray-700">
              <div className="flex items-center gap-2">
                <span className="text-wf-gray-300">📅</span>
                <span>{formatDate(r.createdAt)}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-wf-gray-300">👨‍⚕️</span>
                <span className="font-mono">
                  {r.createdByDoctor?.fullName ?? "Hệ thống"}
                </span>
              </div>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-wf-border flex justify-between items-center">
            {r.ipfsCid ? (
              <a 
                href={`https://gateway.pinata.cloud/ipfs/${r.ipfsCid}`} 
                target="_blank" 
                rel="noreferrer"
                className="text-wf-blue text-xs font-semibold hover:underline flex items-center gap-1"
              >
                Xem tài liệu IPFS ↗
              </a>
            ) : (
              <span className="text-wf-gray-300 text-xs italic">Không có file</span>
            )}
            
            <div className="opacity-0 group-hover:opacity-100 transition-opacity text-[10px] text-wf-gray-300 font-medium">
              Đã xác minh trên Chain
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};
