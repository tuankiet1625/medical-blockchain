import { Link, useLocation, useNavigate } from "react-router-dom";
import { useMemo, useState } from "react";
import {
  Home,
  ClipboardList,
  Pill,
  ShieldCheck,
  BarChart,
  Users,
  Stethoscope,
  UserRoundCog,
  Building2,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { useAuth } from "../hooks/useAuth";

interface LayoutProps {
  children: React.ReactNode;
}

type NavItem = {
  label: string;
  path: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
};

const NAV_ITEMS: Record<string, NavItem[]> = {
  PATIENT: [
    { label: "Tổng quan", path: "/", icon: Home },
    { label: "Cá nhân", path: "/profile", icon: UserRoundCog },
    { label: "Hồ sơ của tôi", path: "/records", icon: ClipboardList },
    { label: "Đơn thuốc", path: "/prescriptions", icon: Pill },
    { label: "Quyền truy cập", path: "/consents", icon: ShieldCheck },
    { label: "Nhật ký hoạt động", path: "/audit", icon: BarChart },
  ],
  DOCTOR: [
    { label: "Tổng quan", path: "/", icon: Home },
    { label: "Bệnh nhân", path: "/patients", icon: Users },
    { label: "Hồ sơ bệnh án", path: "/records", icon: ClipboardList },
    { label: "Lịch sử khám", path: "/visits", icon: Stethoscope },
    { label: "Đơn thuốc", path: "/prescriptions", icon: Pill },
    { label: "Quyền được cấp", path: "/consents", icon: ShieldCheck },
  ],
  PHARMACIST: [
    { label: "Tổng quan", path: "/", icon: Home },
    { label: "Đơn thuốc", path: "/prescriptions", icon: Pill },
    { label: "Quyền được cấp", path: "/consents", icon: ShieldCheck },
  ],
  ADMIN: [
    { label: "Tổng quan", path: "/", icon: Home },
    { label: "Bệnh nhân", path: "/patients", icon: Users },
    { label: "Hồ sơ bệnh án", path: "/records", icon: ClipboardList },
    { label: "Bác sĩ", path: "/doctors", icon: UserRoundCog },
    { label: "Cơ sở y tế", path: "/facilities", icon: Building2 },
    { label: "Nhật ký hệ thống", path: "/audit", icon: BarChart },
  ],
};

const ROLE_LABELS: Record<string, string> = {
  PATIENT: "Bệnh nhân",
  DOCTOR: "Bác sĩ",
  PHARMACIST: "Dược sĩ",
  ADMIN: "Quản trị viên",
  INSURANCE: "Bảo hiểm",
};

export function Layout({ children }: LayoutProps) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);

  const currentPath = location.pathname;
  const navItems = NAV_ITEMS[user?.role ?? "PATIENT"] ?? NAV_ITEMS.PATIENT;

  const currentPage = useMemo(
    () =>
      navItems.find(
        (item) =>
          currentPath === item.path ||
          (item.path !== "/" && currentPath.startsWith(item.path)),
      )?.label ?? "Tổng quan",
    [currentPath, navItems],
  );

  const handleLogout = () => {
    logout();
    void navigate("/login");
  };

  return (
    <div className="min-h-screen bg-wf-surface text-wf-near-black font-wf flex">
      <aside
        className={`fixed left-0 top-0 z-30 h-full w-72 border-r border-wf-border bg-white/95 backdrop-blur-md transition-transform duration-300 md:translate-x-0 ${
          isMobileNavOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-start justify-between border-b border-wf-border px-6 py-5">
          <div>
            <h1 className="flex items-center gap-2 text-xl font-semibold tracking-tight">
              <Building2 className="text-wf-blue" size={24} />
              <span>
                Medical<span className="text-wf-blue">Chain</span>
              </span>
            </h1>
            <p className="mt-1 text-[10px] font-medium uppercase tracking-[1.5px] text-wf-gray-300">
              Blockchain Health Records
            </p>
          </div>
          <button
            type="button"
            className="rounded-lg p-2 text-wf-gray-700 hover:bg-slate-100 md:hidden"
            onClick={() => setIsMobileNavOpen(false)}
            aria-label="Đóng điều hướng"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {navItems.map((item) => {
            const isActive =
              currentPath === item.path ||
              (item.path !== "/" && currentPath.startsWith(item.path));
            const Icon = item.icon;

            return (
              <Link
                key={item.path}
                to={item.path}
                onClick={() => setIsMobileNavOpen(false)}
                className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 text-sm font-medium transition-all duration-200 ${
                  isActive
                    ? "border-wf-blue/15 bg-linear-to-r from-wf-blue/12 to-cyan-400/10 text-wf-blue"
                    : "border-transparent text-wf-gray-700 hover:translate-x-0.5 hover:bg-slate-100"
                }`}
              >
                <Icon
                  size={18}
                  className={isActive ? "text-wf-blue" : "text-slate-500"}
                />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-wf-border px-4 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full border border-wf-blue/10 bg-wf-blue/10 text-sm font-bold text-wf-blue">
              {user?.displayName?.charAt(0) ??
                user?.didAddress?.charAt(2) ??
                "?"}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">
                {user?.displayName ?? user?.didAddress}
              </p>
              <p className="text-[10px] font-medium uppercase tracking-wider text-wf-gray-300">
                {ROLE_LABELS[user?.role ?? ""] ?? user?.role}
              </p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-wf-red/20 py-2 text-xs font-medium text-wf-red transition-colors hover:bg-wf-red/5"
          >
            <LogOut size={14} /> Đăng xuất
          </button>
        </div>
      </aside>

      {isMobileNavOpen && (
        <button
          type="button"
          aria-label="Đóng menu"
          className="fixed inset-0 z-20 bg-slate-950/35 md:hidden"
          onClick={() => setIsMobileNavOpen(false)}
        />
      )}

      <main className="flex-1 md:ml-72">
        <header className="sticky top-0 z-10 border-b border-wf-border bg-white/80 backdrop-blur-md">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 md:px-8">
            <div className="flex items-center gap-3">
              <button
                type="button"
                className="rounded-lg border border-wf-border bg-white p-2 text-wf-gray-700 md:hidden"
                onClick={() => setIsMobileNavOpen(true)}
                aria-label="Mở điều hướng"
              >
                <Menu size={18} />
              </button>
              <div>
                <p className="text-[10px] font-medium uppercase tracking-[1.5px] text-wf-gray-300">
                  Bảng điều khiển
                </p>
                <h2 className="text-base font-semibold">{currentPage}</h2>
              </div>
            </div>
            <div className="rounded-full border border-wf-border bg-white px-3 py-1 text-xs text-wf-gray-700">
              {ROLE_LABELS[user?.role ?? ""] ?? user?.role}
            </div>
          </div>
        </header>

        <div className="mx-auto max-w-6xl px-4 py-6 md:px-8 md:py-8">{children}</div>
      </main>
    </div>
  );
}
