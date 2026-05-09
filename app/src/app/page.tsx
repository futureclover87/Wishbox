"use client";

import type { Idl } from "@coral-xyz/anchor";
import {
  AnchorProvider,
  BN,
  Program,
  type Program as AnchorProgramType,
} from "@coral-xyz/anchor";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import {
  Keypair,
  LAMPORTS_PER_SOL,
  PublicKey,
  SystemProgram,
} from "@solana/web3.js";
import { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";

import idl from "@/utils/wishbox.json";

const WalletMultiButton = dynamic(
  () => import("@solana/wallet-adapter-react-ui").then((m) => m.WalletMultiButton),
  { ssr: false },
);

/** Must match `declare_id!` / Anchor.toml / IDL `address` (currently 5HQK… via wishbox.json). */
type WishAccountData = {
  initiator: PublicKey;
  bounty: BN;
  descriptionHash: string;
};

type ChainWishRow = {
  publicKey: PublicKey;
  account: WishAccountData;
  isMock?: false;
};

type MockWishRow = {
  publicKey: PublicKey;
  account: WishAccountData;
  isMock: true;
};

type DisplayWishRow = ChainWishRow | MockWishRow;

function tryPublicKey(base58: string): PublicKey | null {
  try {
    return new PublicKey(base58);
  } catch {
    return null;
  }
}

function formatSolLamports(lamports: BN): string {
  const n = lamports.toNumber() / LAMPORTS_PER_SOL;
  return `${n.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  })} SOL`;
}

const MOCK_WISHES: MockWishRow[] = [
  {
    isMock: true,
    publicKey: new PublicKey("11111111111111111111111111111112"),
    account: {
      initiator: new PublicKey("11111111111111111111111111111112"),
      bounty: new BN(0.25 * LAMPORTS_PER_SOL),
      descriptionHash: "bafyEXAMPLE1wish-cid-open-source-tools",
    },
  },
  {
    isMock: true,
    publicKey: new PublicKey("11111111111111111111111111111113"),
    account: {
      initiator: new PublicKey("11111111111111111111111111111114"),
      bounty: new BN(1.5 * LAMPORTS_PER_SOL),
      descriptionHash: "bafyEXAMPLE2community-garden-funding",
    },
  },
  {
    isMock: true,
    publicKey: new PublicKey("11111111111111111111111111111115"),
    account: {
      initiator: new PublicKey("11111111111111111111111111111116"),
      bounty: new BN(0.08 * LAMPORTS_PER_SOL),
      descriptionHash: "bafyEXAMPLE3small-grant-for-docs",
    },
  },
];

export default function Home() {
  const { connection } = useConnection();
  const wallet = useWallet();

  const provider = useMemo(
    () =>
      new AnchorProvider(connection, wallet as never, {
        commitment: "confirmed",
        skipPreflight: true,
        preflightCommitment: "processed",
      }),
    [connection, wallet],
  );

  const programId = useMemo(() => {
    const fromEnv =
      typeof process.env.NEXT_PUBLIC_PROGRAM_ID === "string" &&
      process.env.NEXT_PUBLIC_PROGRAM_ID.length > 0
        ? process.env.NEXT_PUBLIC_PROGRAM_ID
        : null;
    const candidates = [fromEnv, (idl as { address: string }).address].filter(
      (s): s is string => Boolean(s),
    );
    for (const c of candidates) {
      const pk = tryPublicKey(c);
      if (pk) return pk;
    }
    throw new Error("No valid program id (check NEXT_PUBLIC_PROGRAM_ID or wishbox.json).");
  }, []);

  const program = useMemo(() => {
    const resolvedIdl = {
      ...(idl as Record<string, unknown>),
      address: programId.toBase58(),
    } as Idl;
    return new Program(resolvedIdl, provider);
  }, [programId, provider]);

  const programTyped = program as AnchorProgramType<Idl>;

  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [chainWishes, setChainWishes] = useState<ChainWishRow[]>([]);

  const [initDescription, setInitDescription] = useState("");
  const [initAmountSol, setInitAmountSol] = useState("0.01");
  const [initBusy, setInitBusy] = useState(false);
  const [initMessage, setInitMessage] = useState<string | null>(null);

  const [contributeByPk, setContributeByPk] = useState<Record<string, string>>(
    {},
  );
  const [contributeBusyPk, setContributeBusyPk] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setFetchError(null);
    try {
      const rows = await (
        program.account as unknown as {
          wish: {
            all: () => Promise<
              { publicKey: PublicKey; account: WishAccountData }[]
            >;
          };
        }
      ).wish.all();
      setChainWishes(
        rows.map((r) => ({
          publicKey: r.publicKey,
          account: r.account as WishAccountData,
        })),
      );
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setFetchError(msg);
      setChainWishes([]);
    } finally {
      setLoading(false);
    }
  }, [program]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const displayRows: DisplayWishRow[] = useMemo(() => {
    if (chainWishes.length > 0) return chainWishes;
    if (loading || fetchError) return [];
    return MOCK_WISHES;
  }, [chainWishes, loading, fetchError]);

  const onInitializeWish = async (e: React.FormEvent) => {
    e.preventDefault();
    setInitMessage(null);
    setActionMessage(null);

    if (!wallet.publicKey || !wallet.signTransaction) {
      setInitMessage("Connect a wallet first.");
      return;
    }

    const lamportsFloat = Number.parseFloat(initAmountSol);
    if (!Number.isFinite(lamportsFloat) || lamportsFloat <= 0) {
      setInitMessage("Enter a positive amount (SOL).");
      return;
    }

    const amountLamports = new BN(Math.floor(lamportsFloat * LAMPORTS_PER_SOL));

    const wishKeypair = Keypair.generate();

    setInitBusy(true);
    setInitMessage("⏳ Check your Phantom popup and click Approve…");
    try {
      const sig = await programTyped.methods
        .initializeWish(initDescription.trim(), amountLamports)
        .accounts({
          wish: wishKeypair.publicKey,
          initiator: wallet.publicKey,
          systemProgram: SystemProgram.programId,
        })
        .signers([wishKeypair])
        .rpc({ skipPreflight: true, commitment: "confirmed" });
      setInitMessage(`✅ Wish created! Signature: ${sig}`);
      setInitDescription("");
      await refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err ?? "Initialize failed.");
      if (/rejected/i.test(msg) || /cancelled/i.test(msg)) {
        setInitMessage("❌ Signature rejected — open your Phantom/Solflare popup and click Approve to submit.");
      } else {
        setInitMessage(`❌ ${msg}`);
      }
    } finally {
      setInitBusy(false);
    }
  };

  const onContribute = async (wishPk: PublicKey, isMock: boolean) => {
    setActionMessage(null);
    if (isMock) {
      setActionMessage("This is a Test Example — connect to a live wish to contribute.");
      return;
    }
    if (!wallet.publicKey) {
      setActionMessage("Connect a wallet to contribute.");
      return;
    }

    const pkStr = wishPk.toBase58();
    const solStr = contributeByPk[pkStr] ?? "0.01";
    const sol = Number.parseFloat(solStr);
    if (!Number.isFinite(sol) || sol <= 0) {
      setActionMessage("Enter a valid contribution amount (SOL).");
      return;
    }
    const amountLamports = new BN(Math.floor(sol * LAMPORTS_PER_SOL));

    setContributeBusyPk(pkStr);
    try {
      const sig = await programTyped.methods
        .addContribution(amountLamports)
        .accounts({
          wish: wishPk,
          contributor: wallet.publicKey,
          systemProgram: SystemProgram.programId,
        })
        .rpc({ skipPreflight: true, commitment: "confirmed" });
      setActionMessage(`Contribution sent. Signature: ${sig}`);
      await refresh();
    } catch (err) {
      setActionMessage(
        err instanceof Error ? err.message : String(err ?? "Contribution failed."),
      );
    } finally {
      setContributeBusyPk(null);
    }
  };

  return (
    <div className="flex min-h-full flex-1 flex-col bg-[#07070a] bg-[radial-gradient(ellipse_120%_80%_at_50%_-20%,rgba(124,58,237,0.18),transparent)]">
      <header className="sticky top-0 z-50 border-b border-white/10 bg-white/5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] backdrop-blur-xl backdrop-saturate-150 supports-[backdrop-filter]:bg-white/[0.04]">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-4 px-4 py-5 sm:px-8">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-violet-300/90">
              Wishbox
            </p>
            <h1 className="mt-0.5 text-xl font-semibold tracking-tight text-white sm:text-2xl">
              Dashboard
            </h1>
            <p className="mt-1 max-w-md text-xs text-zinc-400">
              Crowdfunded wishes on Solana Devnet. Connect your wallet to create or contribute to wishes.
            </p>
          </div>
          <WalletMultiButton className="!rounded-xl !border !border-white/15 !bg-violet-600/90 !font-medium hover:!bg-violet-500" />
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-4 py-10 sm:px-8">
        <section className="rounded-2xl border border-white/[0.08] bg-zinc-900/40 p-5 shadow-xl shadow-black/40 backdrop-blur-sm sm:p-6">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-zinc-400">
            Program
          </h2>
          <p className="mt-2 break-all font-mono text-sm text-emerald-300/90">
            {programId.toBase58()}
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            RPC:{" "}
            <span className="font-mono text-zinc-400">
              {process.env.NEXT_PUBLIC_SOLANA_RPC_URL?.trim() ||
                "http://127.0.0.1:8899 (local validator)"}
            </span>
            . Program id =
            NEXT_PUBLIC_PROGRAM_ID ?? IDL{" "}
            <code className="text-zinc-400">address</code>.
          </p>
          <button
            type="button"
            onClick={() => void refresh()}
            className="mt-4 rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-medium text-zinc-100 transition hover:border-violet-500/40 hover:bg-violet-500/10 disabled:opacity-45"
            disabled={loading}
          >
            {loading ? "Refreshing…" : "Refresh chain"}
          </button>
        </section>

        {fetchError ? (
          <div className="rounded-2xl border border-red-500/30 bg-red-950/35 px-4 py-3 text-sm text-red-200 backdrop-blur-sm">
            <p className="font-medium">Could not fetch on-chain wishes</p>
            <p className="mt-1 font-mono text-xs text-red-300/80">{fetchError}</p>
          </div>
        ) : null}

        {actionMessage ? (
          <div className="rounded-2xl border border-amber-500/25 bg-amber-950/25 px-4 py-3 text-sm text-amber-100">
            {actionMessage}
          </div>
        ) : null}

        <section className="rounded-2xl border border-white/[0.08] bg-zinc-900/35 p-5 shadow-xl shadow-black/30 backdrop-blur-md sm:p-6">
          <h2 className="text-lg font-semibold text-white">Initialize Wish</h2>
          <p className="mt-1 text-sm text-zinc-400">
            Create a new wish on-chain. Describe what you want funded and how much SOL you are putting up as a bounty.
          </p>
          <form
            onSubmit={(e) => void onInitializeWish(e)}
            className="mt-6 flex flex-col gap-4 sm:max-w-xl"
          >
            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-medium text-zinc-300">What&apos;s your wish?</span>
              <textarea
                value={initDescription}
                onChange={(ev) => setInitDescription(ev.target.value)}
                placeholder="e.g. Fund my open-source Solana wallet app for mobile users"
                rows={3}
                className="resize-none rounded-xl border border-white/10 bg-black/35 px-3 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-violet-500/50 focus:outline-none focus:ring-2 focus:ring-violet-500/30"
              />
              <span className="text-xs text-zinc-500">Your description is stored on-chain as a string.</span>
            </label>
            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-medium text-zinc-300">Amount (SOL)</span>
              <input
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                value={initAmountSol}
                onChange={(ev) => setInitAmountSol(ev.target.value)}
                className="rounded-xl border border-white/10 bg-black/35 px-3 py-2.5 text-sm text-zinc-100 focus:border-violet-500/50 focus:outline-none focus:ring-2 focus:ring-violet-500/30"
              />
            </label>
            <button
              type="submit"
              disabled={initBusy}
              className="rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-violet-900/40 transition hover:from-violet-500 hover:to-fuchsia-500 disabled:opacity-50"
            >
              {initBusy ? "⏳ Awaiting wallet approval…" : "Initialize wish"}
            </button>
            {initMessage ? (
              <p className={`rounded-lg px-3 py-2 text-xs font-medium ${
                initMessage.startsWith("✅")
                  ? "bg-emerald-950/50 text-emerald-300 ring-1 ring-emerald-500/30"
                  : initMessage.startsWith("❌")
                  ? "bg-red-950/50 text-red-300 ring-1 ring-red-500/30"
                  : "bg-zinc-800/60 text-zinc-300"
              }`}>{initMessage}</p>
            ) : null}
          </form>
        </section>

        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-white">Wishes</h2>
              <p className="text-sm text-zinc-500">
                On-chain wishes when available; otherwise Test Example mocks.
              </p>
            </div>
          </div>

          {loading && chainWishes.length === 0 && !fetchError ? (
            <p className="text-sm text-zinc-500">Loading wishes…</p>
          ) : null}

          {!loading &&
          chainWishes.length === 0 &&
          !fetchError &&
          displayRows.length > 0 ? (
            <p className="rounded-xl border border-dashed border-amber-500/30 bg-amber-950/15 px-3 py-2 text-xs text-amber-100/90">
              No wishes on-chain — showing Test Example rows below.
            </p>
          ) : null}

          <ul className="flex flex-col gap-5">
            {displayRows.map((row) => {
              const pk = row.publicKey.toBase58();
              const mock = row.isMock === true;
              return (
                <li
                  key={mock ? `mock-${pk}` : pk}
                  className="group relative overflow-hidden rounded-2xl border border-white/[0.06] bg-zinc-900/50 p-5 shadow-xl shadow-black/40 ring-1 ring-white/[0.04] backdrop-blur-md transition hover:border-violet-500/20 hover:ring-violet-500/10 sm:p-6"
                >
                  {mock ? (
                    <span className="absolute right-4 top-4 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-200 ring-1 ring-amber-500/30">
                      Test Example
                    </span>
                  ) : null}
                  <div className="flex flex-wrap items-start justify-between gap-4 pr-28">
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                        Wish account
                      </p>
                      <p className="break-all font-mono text-sm text-violet-300/95">
                        {pk}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                        Bounty
                      </p>
                      <p className="text-2xl font-bold tabular-nums text-white">
                        {formatSolLamports(row.account.bounty)}
                      </p>
                    </div>
                  </div>
                  <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="text-xs font-medium text-zinc-500">Initiator</dt>
                      <dd className="mt-0.5 break-all font-mono text-zinc-200">
                        {row.account.initiator.toBase58()}
                      </dd>
                    </div>
                    <div className="sm:col-span-2">
                      <dt className="text-xs font-medium text-zinc-500">
                        Description
                      </dt>
                      <dd className="mt-0.5 text-sm leading-relaxed text-zinc-100">
                        {row.account.descriptionHash}
                      </dd>
                    </div>
                  </dl>
                  <div className="mt-6 flex flex-col gap-3 border-t border-white/[0.06] pt-5 sm:flex-row sm:items-end">
                    <label className="flex flex-1 flex-col gap-1.5 text-xs">
                      <span className="font-medium text-zinc-400">Contribute (SOL)</span>
                      <input
                        type="number"
                        inputMode="decimal"
                        step="any"
                        min="0"
                        value={contributeByPk[pk] ?? "0.01"}
                        onChange={(ev) =>
                          setContributeByPk((prev) => ({
                            ...prev,
                            [pk]: ev.target.value,
                          }))
                        }
                        disabled={mock}
                        className="rounded-xl border border-white/10 bg-black/40 px-3 py-2 font-mono text-sm text-zinc-100 focus:border-violet-500/50 focus:outline-none focus:ring-2 focus:ring-violet-500/25 disabled:opacity-50"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => void onContribute(row.publicKey, mock)}
                      disabled={mock || contributeBusyPk === pk}
                      className="rounded-xl border border-violet-500/40 bg-violet-600/90 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-violet-950/50 transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      {contributeBusyPk === pk ? "Sending…" : "Contribute"}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      </main>
    </div>
  );
}
