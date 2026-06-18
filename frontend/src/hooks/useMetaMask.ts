import { useState, useEffect, useCallback } from 'react';

export function useMetaMask() {
  const [account, setAccount] = useState<string | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const checkConnection = useCallback(async () => {
    if (window.ethereum) {
      try {
        const accounts = await window.ethereum.request({ method: 'eth_accounts' });
        if (accounts.length > 0) {
          setAccount(accounts[0]);
        }
      } catch (err) {
        console.error('Error checking connection:', err);
      }
    }
  }, []);

  useEffect(() => {
    checkConnection();
    if (window.ethereum) {
      const ethereum = window.ethereum as typeof window.ethereum & {
        on?: (event: string, handler: (accounts: string[]) => void) => void;
      };
      ethereum.on?.('accountsChanged', (accounts: string[]) => {
        setAccount(accounts.length > 0 ? accounts[0] : null);
      });
    }
  }, [checkConnection]);

  const connect = async () => {
    if (!window.ethereum) {
      setError('Vui lòng cài đặt MetaMask!');
      return;
    }

    setIsConnecting(true);
    setError(null);
    try {
      const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
      setAccount(accounts[0]);
      return accounts[0];
    } catch (err: unknown) {
      const e = err as { message?: string };
      setError(e.message || 'Lỗi kết nối ví');
    } finally {
      setIsConnecting(false);
    }
  };

  return { account, isConnecting, error, connect };
}
