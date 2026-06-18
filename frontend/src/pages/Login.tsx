import { useNavigate, Link } from "react-router-dom";
import { useState } from "react";
import { useAuth } from "../hooks/useAuth";
import { Wallet, PenTool, Loader2, Lightbulb, ShieldCheck } from "lucide-react";

type LoginState = "idle" | "connecting" | "signing" | "verifying" | "error";

const STATE_MESSAGES: Record<LoginState, string> = {
  idle: "Đăng nhập bằng MetaMask",
  connecting: "Đang kết nối ví...",
  signing: "Vui lòng ký xác nhận trong MetaMask...",
  verifying: "Đang xác thực...",
  error: "Thử lại",
};

export function LoginPage() {
  const { loginWithWallet } = useAuth();
  const navigate = useNavigate();
  const [state, setState] = useState<LoginState>("idle");
  const [error, setError] = useState("");

  const handleLogin = async () => {
    setError("");
    setState("connecting");
    try {
      setState("signing");
      await loginWithWallet();
      setState("verifying");
      await navigate("/");
    } catch (err: unknown) {
      const anyErr = err as {
        message?: string;
        response?: { data?: { message?: string } };
      };
      if (anyErr.message === "WALLET_NOT_REGISTERED") {
        await navigate("/register");
        return;
      }
      setError(
        anyErr.response?.data?.message ||
          anyErr.message ||
          "Đăng nhập thất bại",
      );
      setState("error");
    }
  };

  const isLoading =
    state === "connecting" || state === "signing" || state === "verifying";

  return (
    <div className="min-h-screen bg-white flex">
      {/* Left — Branding */}
      <div className="hidden lg:flex lg:w-1/2 bg-wf-near-black text-white flex-col justify-center px-16 relative overflow-hidden">
        <div
          className="absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage:
              "radial-gradient(circle at 1px 1px, white 1px, transparent 0)",
            backgroundSize: "24px 24px",
          }}
        />
        <div className="relative z-10">
          <h1 className="text-5xl font-semibold tracking-tight leading-tight flex items-center gap-3">
            <ShieldCheck size={48} className="text-wf-blue" />
            <span>
              <span className="text-wf-blue">MedicalChain</span>
            </span>
          </h1>
          <p className="text-lg text-wf-gray-300 mt-4 max-w-md leading-relaxed">
            Hệ thống quản lý hồ sơ bệnh án được bảo mật bằng công nghệ
            Blockchain. An toàn, minh bạch, bất biến.
          </p>
          <div className="mt-12 space-y-6">
            {[
              {
                step: "01",
                title: "Kết nối ví MetaMask",
                desc: "Mở MetaMask và chọn tài khoản",
                icon: Wallet,
              },
              {
                step: "02",
                title: "Ký xác nhận",
                desc: "Ký thông điệp để chứng minh bạn là chủ ví",
                icon: PenTool,
              },
              {
                step: "03",
                title: "Truy cập hệ thống",
                desc: "Nhận token và vào Dashboard của bạn",
                icon: ShieldCheck,
              },
            ].map((s) => {
              const Icon = s.icon;
              return (
                <div key={s.step} className="flex gap-4 items-start group">
                  <div className="w-10 h-10 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center group-hover:border-wf-blue/50 transition-colors">
                    <Icon size={20} className="text-wf-blue" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold">{s.title}</p>
                    <p className="text-xs text-wf-gray-300 mt-0.5">{s.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right — Login */}
      <div className="flex-1 flex items-center justify-center px-8">
        <div className="w-full max-w-md">
          <div className="lg:hidden mb-10 flex items-center gap-2">
            <ShieldCheck size={32} className="text-wf-blue" />
            <h1 className="text-3xl font-semibold">
              <span className="text-wf-blue">MedicalChain</span>
            </h1>
          </div>
          <h2 className="text-3xl font-semibold">Đăng nhập</h2>
          <p className="text-wf-gray-300 text-sm mt-2 mb-10">
            Sử dụng ví MetaMask để xác thực danh tính — không cần mật khẩu.
          </p>
          {error && (
            <div className="mb-6 p-4 rounded-[4px] bg-wf-red/10 border border-wf-red/20 text-wf-red text-sm">
              {error}
            </div>
          )}
          {isLoading && (
            <div className="mb-6 p-4 rounded-[4px] bg-wf-blue/5 border border-wf-blue/20 text-wf-blue text-sm flex items-center gap-3">
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              {STATE_MESSAGES[state]}
            </div>
          )}
          <button
            onClick={handleLogin}
            disabled={isLoading}
            className="w-full flex items-center justify-center gap-3 bg-wf-near-black text-white py-4 rounded-[4px] font-semibold text-sm hover:bg-[#1a1a1a] transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed border border-transparent hover:border-wf-blue/30"
          >
            {state === "signing" ? (
              <PenTool size={20} className="text-wf-blue" />
            ) : (
              <Wallet size={20} className="text-wf-blue" />
            )}
            {STATE_MESSAGES[isLoading ? state : "idle"]}
          </button>
          <div className="mt-4 text-center">
            <p className="text-xs text-wf-gray-300">
              Chưa có tài khoản?{" "}
              <Link
                to="/register"
                className="text-wf-blue font-medium hover:underline"
              >
                Tạo tài khoản bằng ví
              </Link>
            </p>
          </div>
          <div className="mt-10 p-5 rounded-[8px] bg-[#fafafa] border border-wf-border">
            <h3 className="text-xs font-semibold text-wf-gray-700 mb-3 flex items-center gap-2">
              <Lightbulb size={14} className="text-[#ffcc00]" />
              Chưa có MetaMask?
            </h3>
            <ol className="space-y-2 text-xs text-wf-gray-300">
              <li>
                1. Cài MetaMask tại{" "}
                <a
                  href="https://metamask.io"
                  target="_blank"
                  rel="noreferrer"
                  className="text-wf-blue hover:underline"
                >
                  metamask.io
                </a>
              </li>
              <li>
                2. Thêm mạng Hardhat: RPC{" "}
                <code className="bg-[#e8e8e8] px-1 rounded text-wf-gray-700">
                  http://127.0.0.1:8545
                </code>
                , Chain ID{" "}
                <code className="bg-[#e8e8e8] px-1 rounded text-wf-gray-700">
                  31337
                </code>
              </li>
              <li>3. Import tài khoản từ Private Key của Hardhat Node</li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}
