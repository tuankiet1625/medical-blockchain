import { useEffect, useState } from "react";
import { useAuth } from "../hooks/useAuth";
import { patientsApi, visitsApi, consentsApi } from "../api";
import { useMetaMask } from "../hooks/useMetaMask";
import type { Patient, Visit, Consent } from "../types";
import {
  ClipboardList,
  ShieldCheck,
  Droplets,
  Stethoscope,
  Users,
  UserRoundCog,
  User,
  Wallet,
  Unplug,
  AlertTriangle,
  Pill,
  Hand,
} from "lucide-react";

type Stats =
  | { profile: Patient; consentsCount: number; recordsCount: number }
  | { visitsCount: number; patientsCount: number }
  | null;

type StatColor = "blue" | "cyan" | "green" | "red";

export function DashboardPage() {
  const { user } = useAuth();
  const { account } = useMetaMask();
  const [stats, setStats] = useState<Stats>(null);

  useEffect(() => {
    void loadStats();
  }, [user]);

  const loadStats = async () => {
    try {
      if (user?.role === "PATIENT") {
        const profile = await patientsApi.getMyProfile();
        const consents: Consent[] = await consentsApi.getMyConsents();
        setStats({
          profile,
          consentsCount: consents.length,
          recordsCount: profile.medicalRecords?.length ?? 0,
        });
      } else if (user?.role === "DOCTOR") {
        const visits: Visit[] = await visitsApi.getMyVisits();
        const consents: Consent[] = await consentsApi.getGrantedToMe();
        setStats({ visitsCount: visits.length, patientsCount: consents.length });
      }
    } catch {
      setStats(null);
    }
  };

  const patientStats = stats && "profile" in stats ? stats : null;
  const doctorStats = stats && "visitsCount" in stats ? stats : null;

  const cards:
    | { label: string; value: string | number; icon: typeof User; color: StatColor }[] =
    user?.role === "PATIENT"
      ? [
          {
            label: "Hồ sơ bệnh án",
            value: patientStats?.recordsCount ?? 0,
            icon: ClipboardList,
            color: "blue",
          },
          {
            label: "Quyền đã cấp",
            value: patientStats?.consentsCount ?? 0,
            icon: ShieldCheck,
            color: "cyan",
          },
          {
            label: "Nhóm máu",
            value: patientStats?.profile?.bloodType ?? "N/A",
            icon: Droplets,
            color: "red",
          },
        ]
      : user?.role === "DOCTOR"
        ? [
            {
              label: "Lần khám",
              value: doctorStats?.visitsCount ?? 0,
              icon: Stethoscope,
              color: "blue",
            },
            {
              label: "Bệnh nhân",
              value: doctorStats?.patientsCount ?? 0,
              icon: Users,
              color: "green",
            },
            {
              label: "Vai trò",
              value: "Bác sĩ",
              icon: UserRoundCog,
              color: "cyan",
            },
          ]
        : [
            {
              label: "Vai trò",
              value: user?.role ?? "",
              icon: User,
              color: "blue",
            },
          ];

  const isMismatchedWallet =
    Boolean(account) &&
    Boolean(user?.didAddress) &&
    account!.toLowerCase() !== user!.didAddress.toLowerCase();

  return (
    <div className="space-y-6 md:space-y-8">
      <section className="card-gradient overflow-hidden p-6 md:p-8">
        <div className="relative z-[1] flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="wf-label !text-slate-500">Tổng quan hệ thống</p>
            <h2 className="mt-2 flex items-center gap-2 text-2xl font-semibold md:text-3xl">
              Xin chào, {user?.displayName}
              <Hand className="text-amber-500" size={24} />
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-slate-600">
              Theo dõi hồ sơ y tế, quyền truy cập và trạng thái blockchain tại
              một nơi duy nhất.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white/80 px-4 py-3 text-sm text-slate-700">
            <p className="wf-label mb-1 !text-slate-500">DID tài khoản</p>
            <p className="font-mono text-xs md:text-sm">
              {user?.didAddress
                ? `${user.didAddress.slice(0, 10)}...${user.didAddress.slice(-8)}`
                : "Chưa có"}
            </p>
          </div>
        </div>
      </section>

      <section
        className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-5 ${
          account
            ? "border-emerald-200 bg-emerald-50/80"
            : "border-blue-200 bg-blue-50/80"
        }`}
      >
        <div className="flex items-center gap-4">
          <div
            className={`flex h-12 w-12 items-center justify-center rounded-xl ${
              account
                ? "bg-emerald-100 text-emerald-600"
                : "bg-blue-100 text-blue-600"
            }`}
          >
            {account ? <Wallet size={24} /> : <Unplug size={24} />}
          </div>
          <div>
            <p className="font-semibold text-sm md:text-base">
              {account
                ? "Ví MetaMask đang kết nối"
                : "Ví MetaMask chưa kết nối"}
            </p>
            <p className="mt-0.5 font-mono text-xs text-slate-500">
              {account
                ? `${account.slice(0, 8)}...${account.slice(-6)}`
                : "Mở MetaMask để kết nối ví"}
            </p>
          </div>
        </div>

        {account && (
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-300 bg-white px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-emerald-700">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            Đã xác thực
          </span>
        )}
      </section>

      {isMismatchedWallet && (
        <section className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-800">
          <AlertTriangle size={18} className="mt-0.5 flex-shrink-0" />
          <div>
            <strong>Cảnh báo:</strong> Ví hiện tại khác với địa chỉ đang đăng
            nhập. Vui lòng chuyển đúng tài khoản MetaMask để thực hiện giao dịch
            blockchain.
          </div>
        </section>
      )}

      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {cards.map((c, i) => {
          const Icon = c.icon;
          const colorClasses =
            c.color === "cyan"
              ? { bg: "bg-wf-cyan/12", text: "text-wf-cyan" }
              : c.color === "green"
                ? { bg: "bg-wf-green/12", text: "text-wf-green" }
                : c.color === "red"
                  ? { bg: "bg-wf-red/12", text: "text-wf-red" }
                  : { bg: "bg-wf-blue/12", text: "text-wf-blue" };

          return (
            <article
              key={i}
              className="card-base p-5 transition-all duration-200 hover:-translate-y-[1px]"
            >
              <div className="mb-5 flex items-center justify-between">
                <div
                  className={`rounded-xl p-3 ${colorClasses.bg} ${colorClasses.text}`}
                >
                  <Icon size={22} />
                </div>
                <span
                  className={`text-[10px] font-semibold uppercase tracking-[1.5px] ${colorClasses.text}`}
                >
                  {c.label}
                </span>
              </div>
              <p className="text-3xl font-semibold tracking-tight">{c.value}</p>
            </article>
          );
        })}
      </section>

      <section className="card-base p-6">
        <h3 className="wf-label mb-4">Hướng dẫn nhanh</h3>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {user?.role === "PATIENT" ? (
            <>
              <article className="rounded-xl border border-slate-200 bg-slate-50 p-4 transition-colors hover:bg-white">
                <div className="flex items-start gap-3">
                  <div className="rounded-lg bg-wf-cyan/15 p-2 text-wf-cyan">
                    <ShieldCheck size={20} />
                  </div>
                  <div>
                    <p className="font-semibold">Quản lý quyền truy cập</p>
                    <p className="mt-1 text-sm text-slate-600">
                      Cấp hoặc thu hồi quyền xem hồ sơ cho bác sĩ tại mục Quyền
                      truy cập.
                    </p>
                  </div>
                </div>
              </article>
              <article className="rounded-xl border border-slate-200 bg-slate-50 p-4 transition-colors hover:bg-white">
                <div className="flex items-start gap-3">
                  <div className="rounded-lg bg-wf-blue/15 p-2 text-wf-blue">
                    <ClipboardList size={20} />
                  </div>
                  <div>
                    <p className="font-semibold">Xem hồ sơ bệnh án</p>
                    <p className="mt-1 text-sm text-slate-600">
                      Mỗi lần khám đều được ghi nhận và lưu hash để đảm bảo tính
                      toàn vẹn dữ liệu.
                    </p>
                  </div>
                </div>
              </article>
            </>
          ) : user?.role === "DOCTOR" ? (
            <>
              <article className="rounded-xl border border-slate-200 bg-slate-50 p-4 transition-colors hover:bg-white">
                <div className="flex items-start gap-3">
                  <div className="rounded-lg bg-wf-blue/15 p-2 text-wf-blue">
                    <Stethoscope size={20} />
                  </div>
                  <div>
                    <p className="font-semibold">Tạo lần khám mới</p>
                    <p className="mt-1 text-sm text-slate-600">
                      Chọn bệnh nhân và ghi nhận kết quả khám chi tiết để đồng bộ
                      hồ sơ y tế.
                    </p>
                  </div>
                </div>
              </article>
              <article className="rounded-xl border border-slate-200 bg-slate-50 p-4 transition-colors hover:bg-white">
                <div className="flex items-start gap-3">
                  <div className="rounded-lg bg-rose-100 p-2 text-rose-600">
                    <Pill size={20} />
                  </div>
                  <div>
                    <p className="font-semibold">Kê đơn thuốc</p>
                    <p className="mt-1 text-sm text-slate-600">
                      Đơn thuốc được ký và lưu dấu vết để giảm nguy cơ chỉnh sửa
                      trái phép.
                    </p>
                  </div>
                </div>
              </article>
            </>
          ) : (
            <article className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
              Vai trò hiện tại không có hướng dẫn chuyên biệt.
            </article>
          )}
        </div>
      </section>
    </div>
  );
}
