import React, { useState, type ChangeEvent, type FormEvent } from "react";
import type { UploadFormData, UploadStatus } from "../types";

interface Props {
  onUpload: (form: UploadFormData) => Promise<void>;
  status: UploadStatus;
  errorMsg: string;
}

const RECORD_TYPES = ["Xét nghiệm máu", "X-Quang", "MRI", "Đơn thuốc", "Khác"];

const STATUS_LABEL: Record<UploadStatus, string> = {
  idle: "",
  "uploading-ipfs": "⏳ Đang tải lên IPFS...",
  "uploading-chain": "⏳ Đang ghi vào Blockchain...",
  success: "✅ Tải lên thành công!",
  error: "",
};

export const UploadRecord: React.FC<Props> = ({
  onUpload,
  status,
  errorMsg,
}) => {
  const [form, setForm] = useState<UploadFormData>({
    patientAddress: "",
    recordType: RECORD_TYPES[0],
    description: "",
    file: null,
  });

  const handleChange = (
    e: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>,
  ): void => {
    const { name, value } = e.target;
    setForm((prev: UploadFormData) => ({ ...prev, [name]: value }));
  };

  const handleFile = (e: ChangeEvent<HTMLInputElement>): void => {
    setForm((prev: UploadFormData) => ({ ...prev, file: e.target.files?.[0] ?? null }));
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault();
    await onUpload(form);
  };

  const isLoading = status === "uploading-ipfs" || status === "uploading-chain";

  return (
    <section className="space-y-6">
      <h2 className="text-xl font-semibold">Tải lên bệnh án</h2>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label className="text-[10px] uppercase font-semibold tracking-wider text-wf-gray-300">
            Địa chỉ ví bệnh nhân
          </label>
          <input
            name="patientAddress"
            className="w-full bg-white border border-wf-border rounded-[8px] px-3 py-2 text-sm focus:border-wf-blue outline-none transition-colors"
            value={form.patientAddress}
            onChange={handleChange}
            placeholder="0x..."
            required
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-[10px] uppercase font-semibold tracking-wider text-wf-gray-300">
            Loại bệnh án
          </label>
          <select
            name="recordType"
            className="w-full bg-white border border-wf-border rounded-[8px] px-3 py-2 text-sm focus:border-wf-blue outline-none appearance-none"
            value={form.recordType}
            onChange={handleChange}
          >
            {RECORD_TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="text-[10px] uppercase font-semibold tracking-wider text-wf-gray-300">
            Mô tả
          </label>
          <textarea
            name="description"
            rows={3}
            className="w-full bg-white border border-wf-border rounded-[8px] px-3 py-2 text-sm focus:border-wf-blue outline-none resize-none transition-colors"
            value={form.description}
            onChange={handleChange}
            placeholder="Ghi chú của bác sĩ..."
            required
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-[10px] uppercase font-semibold tracking-wider text-wf-gray-300">
            Tài liệu đính kèm
          </label>
          <input
            type="file"
            className="w-full text-sm text-wf-gray-700 file:mr-4 file:py-2 file:px-4 file:rounded-[8px] file:border-0 file:text-xs file:font-semibold file:bg-wf-blue/5 file:text-wf-blue hover:file:bg-wf-blue/10 cursor-pointer"
            onChange={handleFile}
            accept=".pdf,.jpg,.png,.dicom"
            required
          />
        </div>

        <button 
          type="submit" 
          disabled={isLoading}
          className="w-full bg-wf-blue text-white py-3 rounded-[8px] font-semibold hover:bg-[#0055d4] disabled:opacity-50 disabled:cursor-not-allowed text-sm mt-4 transition-colors"
        >
          {isLoading ? "Đang xử lý..." : "Tải lên bệnh án"}
        </button>
      </form>

      {STATUS_LABEL[status] && (
        <div className={`p-3 rounded-[8px] text-xs font-medium ${status === 'success' ? 'bg-wf-green/10 text-wf-green' : 'bg-wf-blue/10 text-wf-blue'}`}>
          {STATUS_LABEL[status]}
        </div>
      )}
      
      {status === "error" && (
        <div className="p-3 rounded-[8px] bg-wf-red/10 text-wf-red text-xs font-medium">
          ❌ {errorMsg}
        </div>
      )}
    </section>
  );
};
