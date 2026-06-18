import { createContext } from "react";
import type { AuthUser, WalletRegisterData } from "../api/auth";

export interface AuthContextType {
  user: AuthUser | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  /** Dang nhap: ket noi MetaMask -> ky nonce -> nhan JWT */
  loginWithWallet: () => Promise<void>;
  /** Dang ky: ket noi MetaMask -> ky nonce -> gui thong tin tai khoan */
  registerWithWallet: (
    extraData: Omit<WalletRegisterData, "address" | "signature">,
  ) => Promise<void>;
  logout: () => void;
}

export const AuthContext = createContext<AuthContextType | null>(null);
