"use client";

import { WalletAdapterNetwork } from "@solana/wallet-adapter-base";
import {
  ConnectionProvider,
  WalletProvider,
} from "@solana/wallet-adapter-react";
import { WalletModalProvider } from "@solana/wallet-adapter-react-ui";
import {
  PhantomWalletAdapter,
  SolflareWalletAdapter,
} from "@solana/wallet-adapter-wallets";
import { type ReactNode, useMemo } from "react";

import "@solana/wallet-adapter-react-ui/styles.css";

const DEFAULT_RPC = "http://127.0.0.1:8899";

function endpointFromEnv(): string {
  const raw = process.env.NEXT_PUBLIC_SOLANA_RPC_URL?.trim();
  if (raw) return raw;
  return DEFAULT_RPC;
}

function walletAdapterNetwork(endpoint: string): WalletAdapterNetwork {
  if (/devnet/i.test(endpoint)) return WalletAdapterNetwork.Devnet;
  if (/testnet/i.test(endpoint)) return WalletAdapterNetwork.Testnet;
  if (/mainnet/i.test(endpoint)) return WalletAdapterNetwork.Mainnet;
  // localhost / 127.0.0.1 → treat as Devnet for adapter compatibility
  return WalletAdapterNetwork.Devnet;
}

export function WalletProviders({ children }: { children: ReactNode }) {
  const endpoint = useMemo(() => endpointFromEnv(), []);
  const wallets = useMemo(
    () => [
      new PhantomWalletAdapter(),
      new SolflareWalletAdapter({
        network: walletAdapterNetwork(endpoint),
      }),
    ],
    [endpoint],
  );

  return (
    <ConnectionProvider endpoint={endpoint}>
      <WalletProvider wallets={wallets} autoConnect>
        <WalletModalProvider>{children}</WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
}
