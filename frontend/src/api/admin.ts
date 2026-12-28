import { apiFetch } from "./client";

export interface PricingConfig {
  id: number;
  rainMode: boolean;
  rainSurchargeInr: number;
  extraItemFeeInr: number;
  outsideShopMultiplier: number;
  updatedAt: string;
}

export interface RechargePack {
  id: string;
  name: string;
  credits: number;
  priceInr: number;
  discountPct: number;
  active: boolean;
}

export function getPricingConfig(): Promise<PricingConfig> {
  return apiFetch<{ config: PricingConfig }>("/api/admin/pricing-config")
    .then((data) => data.config);
}

export function updatePricingConfig(patch: Partial<PricingConfig>): Promise<PricingConfig> {
  return apiFetch<{ config: PricingConfig }>("/api/admin/pricing-config", {
    method: "PATCH",
    body: JSON.stringify(patch),
  }).then((data) => data.config);
}

export function upsertPricingRule(rule: { pickupId: string; dropId: string; baseFareInr: number }) {
  return apiFetch<{ rule: unknown }>("/api/admin/pricing-rules", {
    method: "PUT",
    body: JSON.stringify(rule),
  }).then((data) => data.rule);
}

export function listRechargePacks(): Promise<RechargePack[]> {
  return apiFetch<{ packs: RechargePack[] }>("/api/admin/recharge-packs")
    .then((data) => data.packs);
}

export function updateRechargePack(id: string, patch: Partial<RechargePack>): Promise<RechargePack> {
  return apiFetch<{ pack: RechargePack }>(`/api/admin/recharge-packs/${id}`, {
    method: "PATCH",
    body: JSON.stringify(patch),
  }).then((data) => data.pack);
}
