import { useState, useEffect, useCallback } from "react";
import { ethers } from "ethers";
import type { WalletState } from "../types";

export function useWallet(): WalletState & { connect: () => Promise<void> } {
  const [state, setState] = useState<WalletState>({
    address: null,
    isConnected: false,
    isLoading: false,
    error: null,
  });

  const connect = useCallback(async (): Promise<void> => {
    setState((prev: WalletState) => ({ ...prev, isLoading: true, error: null }));
    try {
      if (!window.ethereum) throw new Error("Cài MetaMask trước!");

      const provider = new ethers.BrowserProvider(
        window.ethereum as ethers.Eip1193Provider,
      );
      await provider.send("eth_requestAccounts", []);
      const signer = await provider.getSigner();
      const address = await signer.getAddress();

      setState({ address, isConnected: true, isLoading: false, error: null });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Lỗi không xác định";
      setState((prev: WalletState) => ({ ...prev, isLoading: false, error: msg }));
    }
  }, []);

  // Tự động kết nối nếu đã authorize trước đó
  useEffect(() => {
    if (window.ethereum) connect();
  }, [connect]);

  return { ...state, connect };
}
