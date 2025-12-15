
import { useState, useEffect } from 'react';
import { ethers } from 'ethers';
import { TARGET_CHAIN_ID, TARGET_NETWORK_NAME } from '../utils/constants';

declare global {
  interface Window {
    ethereum: any;
  }
}

export const useWallet = () => {
  const [account, setAccount] = useState<string | null>(null);
  const [isCorrectNetwork, setIsCorrectNetwork] = useState<boolean>(true);
  const [provider, setProvider] = useState<ethers.BrowserProvider | null>(null);

  const checkNetwork = async () => {
    if (!window.ethereum) return;
    const chainId = await window.ethereum.request({ method: 'eth_chainId' });
    setIsCorrectNetwork(chainId === TARGET_CHAIN_ID);
  };

  const connectWallet = async () => {
    if (window.ethereum) {
      try {
        const browserProvider = new ethers.BrowserProvider(window.ethereum);
        const accounts = await browserProvider.send("eth_requestAccounts", []);
        setProvider(browserProvider);
        setAccount(accounts[0]);
        await checkNetwork();
      } catch (error) {
        console.error("Error connecting wallet:", error);
      }
    } else {
      alert("Please install MetaMask!");
    }
  };

  const switchNetwork = async () => {
    if (!window.ethereum) return;
    try {
      await window.ethereum.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: TARGET_CHAIN_ID }],
      });
      setIsCorrectNetwork(true);
    } catch (error: any) {
      // Error 4902 indicates chain hasn't been added to wallet
      if (error.code === 4902) {
        alert(`Please add ${TARGET_NETWORK_NAME} to your wallet manually.`);
      }
    }
  };

  useEffect(() => {
    checkNetwork();
    if (window.ethereum) {
      window.ethereum.on('accountsChanged', (accounts: string[]) => {
        setAccount(accounts[0] || null);
      });
      window.ethereum.on('chainChanged', () => {
        window.location.reload();
      });
    }
  }, []);

  return { account, provider, isCorrectNetwork, connectWallet, switchNetwork };
};
