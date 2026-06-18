import React, { useCallback, useState } from "react";
import { authApi } from "../api/auth";
import type { AuthUser, WalletRegisterData } from "../api/auth";
import { AuthContext } from "./AuthContextCore";

async function connectMetaMask(): Promise<string> {
  const ethereum = window.ethereum;
  if (!ethereum) {
    throw new Error("MetaMask is not installed. Please install MetaMask first.");
  }

  const accounts = (await ethereum.request({
    method: "eth_requestAccounts",
  })) as string[];

  return accounts[0].toLowerCase();
}

async function signMessage(address: string, message: string): Promise<string> {
  const ethereum = window.ethereum;
  if (!ethereum) {
    throw new Error("MetaMask is not installed. Please install MetaMask first.");
  }

  return (await ethereum.request({
    method: "personal_sign",
    params: [message, address],
  })) as string;
}

function loadInitialSession(): { token: string | null; user: AuthUser | null } {
  const savedToken = localStorage.getItem("token");
  const savedUser = localStorage.getItem("user");

  if (!savedToken || !savedUser) {
    return { token: null, user: null };
  }

  try {
    return { token: savedToken, user: JSON.parse(savedUser) as AuthUser };
  } catch {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    return { token: null, user: null };
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState(loadInitialSession);

  const saveSession = useCallback((token: string, user: AuthUser) => {
    localStorage.setItem("token", token);
    localStorage.setItem("user", JSON.stringify(user));
    setSession({ token, user });
  }, []);

  const loginWithWallet = useCallback(async () => {
    const address = await connectMetaMask();
    const { nonce, isNew } = await authApi.getNonce(address);

    if (isNew) {
      throw new Error("WALLET_NOT_REGISTERED");
    }

    const signature = await signMessage(address, nonce);
    const res = await authApi.walletLogin({ address, signature });
    saveSession(res.access_token, res.user);
  }, [saveSession]);

  const registerWithWallet = useCallback(
    async (extraData: Omit<WalletRegisterData, "address" | "signature">) => {
      const address = await connectMetaMask();
      const { nonce } = await authApi.getNonce(address);
      const signature = await signMessage(address, nonce);

      const res = await authApi.walletRegister({
        address,
        signature,
        ...extraData,
      });

      saveSession(res.access_token, res.user);
    },
    [saveSession],
  );

  const logout = useCallback(() => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setSession({ token: null, user: null });
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user: session.user,
        token: session.token,
        isAuthenticated: !!session.token,
        isLoading: false,
        loginWithWallet,
        registerWithWallet,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
