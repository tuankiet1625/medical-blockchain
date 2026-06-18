import { useAuth } from "../hooks/useAuth";
import { Layout } from "./Layout";
import { Loader2 } from "lucide-react";
import React from "react";
import { Navigate } from "react-router-dom";

export function AuthGuard({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <div className="text-center space-y-4">
          <Loader2 className="w-10 h-10 text-wf-blue animate-spin mx-auto" />
          <p className="text-sm text-wf-gray-300 font-medium">Đang Tải</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" />;
  }

  return <Layout>{children}</Layout>;
}
