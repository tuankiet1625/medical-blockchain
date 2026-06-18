import axios from "axios";

const PINATA_API_KEY: string = import.meta.env.VITE_PINATA_API_KEY ?? "";
const PINATA_SECRET: string = import.meta.env.VITE_PINATA_SECRET ?? "";
const PINATA_GATEWAY = "https://gateway.pinata.cloud/ipfs";

interface PinataResponse {
  IpfsHash: string;
  PinSize: number;
  Timestamp: string;
}

export async function uploadFileToIPFS(file: File): Promise<string> {
  if (!PINATA_API_KEY || !PINATA_SECRET) {
    throw new Error("Thiếu Pinata API Key. Kiểm tra file .env");
  }

  const formData = new FormData();
  formData.append("file", file);

  // Metadata tuỳ chọn
  formData.append("pinataMetadata", JSON.stringify({ name: file.name }));

  try {
    const res = await axios.post<PinataResponse>(
      "https://api.pinata.cloud/pinning/pinFileToIPFS",
      formData,
      {
        headers: {
          "Content-Type": "multipart/form-data",
          pinata_api_key: PINATA_API_KEY,
          pinata_secret_api_key: PINATA_SECRET,
        },
        // Timeout 30s cho file lớn
        timeout: 30_000,
      },
    );
    return res.data.IpfsHash;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(`Upload IPFS thất bại: ${message}`, {
      cause: err,
    });
  }
}

export function getIPFSUrl(cid: string): string {
  return `${PINATA_GATEWAY}/${cid}`;
}
