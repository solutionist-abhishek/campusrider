import { useEffect, useState, type FormEvent } from "react";
import {
  getPricingConfig,
  listRechargePacks,
  updatePricingConfig,
  updateRechargePack,
  upsertPricingRule,
  type PricingConfig,
  type RechargePack,
} from "../api/admin";

export function AdminDashboard() {
  const [config, setConfig] = useState<PricingConfig | null>(null);
  const [packs, setPacks] = useState<RechargePack[]>([]);
  const [pickupId, setPickupId] = useState("gate");
  const [dropId, setDropId] = useState("jhelum");
  const [baseFare, setBaseFare] = useState(20);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function refresh() {
    setError("");
    try {
      const [nextConfig, nextPacks] = await Promise.all([
        getPricingConfig(),
        listRechargePacks(),
      ]);
      setConfig(nextConfig);
      setPacks(nextPacks);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Failed to load admin data");
    }
  }

  useEffect(() => { void refresh(); }, []);

  async function saveConfig(event: FormEvent) {
    event.preventDefault();
    if (!config) return;
    try {
      setConfig(await updatePricingConfig({
        rainMode: config.rainMode,
        rainSurchargeInr: config.rainSurchargeInr,
        extraItemFeeInr: config.extraItemFeeInr,
      }));
      setMessage("Pricing config saved");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Save failed");
    }
  }

  async function saveRule(event: FormEvent) {
    event.preventDefault();
    try {
      await upsertPricingRule({ pickupId, dropId, baseFareInr: baseFare });
      setMessage("Route fare saved");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Save failed");
    }
  }

  async function savePack(pack: RechargePack) {
    try {
      const updated = await updateRechargePack(pack.id, {
        priceInr: pack.priceInr,
        discountPct: pack.discountPct,
        active: pack.active,
      });
      setPacks((current) => current.map((item) => item.id === updated.id ? updated : item));
      setMessage("Recharge pack saved");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Save failed");
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {error && <p className="lg:col-span-2 text-sm text-rose-400">{error}</p>}
      {message && <p className="lg:col-span-2 text-sm text-emerald-400">{message}</p>}

      <form onSubmit={saveConfig} className="rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-4">
        <h2 className="text-lg font-bold">Rainy-Day & Fees</h2>
        {config ? (
          <>
            <label className="flex items-center justify-between">
              <span>Rain mode</span>
              <input type="checkbox" checked={config.rainMode} onChange={(event) => setConfig({ ...config, rainMode: event.target.checked })} />
            </label>
            <label className="grid gap-1 text-sm">Rain surcharge INR
              <input type="number" min={0} value={config.rainSurchargeInr} onChange={(event) => setConfig({ ...config, rainSurchargeInr: Number(event.target.value) })} className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2" />
            </label>
            <label className="grid gap-1 text-sm">Extra item fee INR
              <input type="number" min={0} value={config.extraItemFeeInr} onChange={(event) => setConfig({ ...config, extraItemFeeInr: Number(event.target.value) })} className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2" />
            </label>
            <button className="w-full rounded-lg bg-emerald-500 py-2 font-bold text-slate-950">Save pricing config</button>
          </>
        ) : <p className="text-sm text-slate-400">Loading...</p>}
      </form>

      <form onSubmit={saveRule} className="rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-3">
        <h2 className="text-lg font-bold">Route Pricing</h2>
        <input value={pickupId} onChange={(event) => setPickupId(event.target.value)} placeholder="pickupId" className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2" />
        <input value={dropId} onChange={(event) => setDropId(event.target.value)} placeholder="dropId" className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2" />
        <input type="number" min={0} value={baseFare} onChange={(event) => setBaseFare(Number(event.target.value))} className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2" />
        <button className="w-full rounded-lg bg-emerald-500 py-2 font-bold text-slate-950">Save route fare</button>
      </form>

      <section className="lg:col-span-2 rounded-2xl border border-slate-800 bg-slate-900 p-5">
        <h2 className="mb-4 text-lg font-bold">Recharge Packs</h2>
        <div className="grid gap-3 md:grid-cols-2">
          {packs.map((pack) => (
            <div key={pack.id} className="grid gap-2 rounded-xl border border-slate-700 p-4">
              <p className="font-semibold">{pack.name} — {pack.credits} credits</p>
              <input type="number" min={0} value={pack.priceInr} onChange={(event) => setPacks((current) => current.map((item) => item.id === pack.id ? { ...item, priceInr: Number(event.target.value) } : item))} className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2" />
              <input type="number" min={0} max={90} value={pack.discountPct} onChange={(event) => setPacks((current) => current.map((item) => item.id === pack.id ? { ...item, discountPct: Number(event.target.value) } : item))} className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2" />
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={pack.active} onChange={(event) => setPacks((current) => current.map((item) => item.id === pack.id ? { ...item, active: event.target.checked } : item))} /> Active</label>
              <button type="button" onClick={() => void savePack(pack)} className="rounded-lg bg-slate-700 py-2">Save pack</button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
