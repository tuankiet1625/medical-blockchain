import { useState, useCallback } from "react";
import type { MedicalRecord, UploadStatus, UploadFormData } from "../types";
import { addRecord, getRecords } from "../services/blockchain";
import { uploadFileToIPFS } from "../services/ipfs";

interface UseRecordsReturn {
  records: MedicalRecord[];
  status: UploadStatus;
  errorMsg: string;
  upload: (form: UploadFormData) => Promise<void>;
  fetchRecords: (patientAddress: string) => Promise<void>;
}

export function useRecords(): UseRecordsReturn {
  const [records, setRecords] = useState<MedicalRecord[]>([]);
  const [status, setStatus] = useState<UploadStatus>("idle");
  const [errorMsg, setErrorMsg] = useState<string>("");

  const upload = useCallback(async (form: UploadFormData): Promise<void> => {
    if (!form.file) {
      setErrorMsg("Chưa chọn file!");
      return;
    }
    setErrorMsg("");

    try {
      setStatus("uploading-ipfs");
      const cid = await uploadFileToIPFS(form.file);

      setStatus("uploading-chain");
      await addRecord(
        form.patientAddress,
        cid,
        form.recordType,
        form.description,
      );

      setStatus("success");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Lỗi không xác định");
      setStatus("error");
    }
  }, []);

  const fetchRecords = useCallback(
    async (patientAddress: string): Promise<void> => {
      try {
        const data = await getRecords(patientAddress);
        setRecords(data);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : "Không thể tải hồ sơ");
      }
    },
    [],
  );

  return { records, status, errorMsg, upload, fetchRecords };
}
