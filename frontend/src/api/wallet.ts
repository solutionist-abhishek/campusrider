import { apiFetch } from "./client";

export interface RechargePack {
  id: string;
  name: string;
  credits: number;
  priceInr: number;
  discountPct: number;
  active: boolean;
}

export interface Wallet {
  riderId: string;
  creditsRemaining: number;
}

export interface CreditTransaction {
  id: string;
  deltaCredits: number;
  reason: string;
  referenceId: string | null;
  createdAt: string;
}

export function fetchPacks(): Promise<RechargePack[]> {
  return apiFetch<{ packs: RechargePack[] }>("/api/wallet/packs")
    .then((data) => data.packs);
}

export function fetchWallet(): Promise<{ wallet: Wallet; transactions: CreditTransaction[] }> {
  return apiFetch("/api/wallet/me");
}

export function rechargePack(packId: string, paymentRef?: string): Promise<Wallet> {
  return apiFetch<{ wallet: Wallet }>("/api/wallet/recharge", {
    method: "POST",
    body: JSON.stringify({ packId, paymentRef }),
  }).then((data) => data.wallet);
}
