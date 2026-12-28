import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "../context/AuthContext";
import {
  acceptOrder,
  createOrder,
  deliverOrder,
  fetchLocations,
  fetchQuote,
  getOrder,
  listOrders,
  pickupOrder,
  type CampusLocation,
  type Order,
  type OrderType,
} from "../api/orders";
import { fetchPacks, fetchWallet, rechargePack, type RechargePack, type Wallet } from "../api/wallet";
import {
  addBillItem,
  approveBill,
  deleteBillItem,
  fetchThread,
  sendBill,
  sendMessage,
  type Bill,
  type BillItem,
  type Message,
} from "../api/chat";

export function OrdersWorkspace() {
  const { user } = useAuth();
  const [locations, setLocations] = useState<CampusLocation[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selected, setSelected] = useState<Order | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [bill, setBill] = useState<Bill | null>(null);
  const [billItems, setBillItems] = useState<BillItem[]>([]);
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [packs, setPacks] = useState<RechargePack[]>([]);
  const [orderType, setOrderType] = useState<OrderType>("PARCEL");
  const [pickupId, setPickupId] = useState("gate");
  const [dropId, setDropId] = useState("jhelum");
  const [itemsCount, setItemsCount] = useState(1);
  const [notes, setNotes] = useState("");
  const [quoteTotal, setQuoteTotal] = useState<number | null>(null);
  const [rainSurcharge, setRainSurcharge] = useState(0);
  const [createdOtp, setCreatedOtp] = useState("");
  const [messageBody, setMessageBody] = useState("");
  const [itemName, setItemName] = useState("");
  const [qty, setQty] = useState(1);
  const [unitPrice, setUnitPrice] = useState(1);
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");

  async function refresh() {
    setError("");
    try {
      const [nextLocations, nextOrders] = await Promise.all([
        fetchLocations(),
        listOrders(),
      ]);
      setLocations(nextLocations);
      setOrders(nextOrders);
      if (user?.role === "RIDER") {
        const [nextWallet, nextPacks] = await Promise.all([
          fetchWallet(),
          fetchPacks(),
        ]);
        setWallet(nextWallet.wallet);
        setPacks(nextPacks);
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Refresh failed");
    }
  }

  useEffect(() => { void refresh(); }, [user?.role]);

  useEffect(() => {
    if (!selectedId) return;
    const interval = window.setInterval(() => {
      if (!document.hidden) void openOrder(selectedId);
    }, 2_000);
    return () => window.clearInterval(interval);
  }, [selectedId]);

  async function openOrder(id: string) {
    setSelectedId(id);
    setError("");
    try {
      const [nextOrder, thread] = await Promise.all([
        getOrder(id),
        fetchThread(id),
      ]);
      setSelected(nextOrder);
      setMessages(thread.messages);
      setBill(thread.bill);
      setBillItems(thread.items);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not open order");
    }
  }

  async function refreshSelected() {
    if (selectedId) await openOrder(selectedId);
  }

  async function quoteAndCreate(event: FormEvent) {
    event.preventDefault();
    setError("");
    setCreatedOtp("");
    try {
      const quote = await fetchQuote({ orderType, pickupId, dropId, itemsCount });
      setQuoteTotal(quote.breakdown.totalFareInr);
      setRainSurcharge(quote.breakdown.rainSurchargeInr);
      const order = await createOrder({ orderType, pickupId, dropId, itemsCount, notes });
      setCreatedOtp(order.handoffOtp ?? "");
      await refresh();
      await openOrder(order.id);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not create order");
    }
  }

  function changeOrderType(nextType: OrderType) {
    setOrderType(nextType);
    setPickupId(nextType === "PARCEL" ? "gate" : nextType === "CANTEEN" ? "canteen" : "ayaan-shop");
  }

  async function runOrderAction(action: () => Promise<Order>) {
    setError("");
    try {
      const order = await action();
      await refresh();
      await openOrder(order.id);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Action failed");
    }
  }

  async function recharge(pack: RechargePack) {
    try {
      const nextWallet = await rechargePack(pack.id);
      setWallet(nextWallet);
      setError("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Recharge failed");
    }
  }

  async function submitChat(event: FormEvent) {
    event.preventDefault();
    if (!selectedId) return;
    try {
      await sendMessage(selectedId, messageBody);
      setMessageBody("");
      await openOrder(selectedId);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not send message");
    }
  }

  async function addItem(event: FormEvent) {
    event.preventDefault();
    if (!selectedId) return;
    try {
      const result = await addBillItem(selectedId, { itemName, qty, unitPriceInr: unitPrice });
      setBill(result.bill);
      setItemName("");
      await openOrder(selectedId);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not add item");
    }
  }

  const pickupLocations = locations.filter((location) =>
    orderType === "PARCEL" ? location.type === "GATE"
      : orderType === "CANTEEN" ? location.type === "EATERY"
        : location.type === "OUTSIDE_SHOP");
  const dropLocations = locations.filter((location) => location.type === "HOSTEL");
  const canEditBill = user?.role === "RIDER" && selected?.riderId === user.id;
  const isRequester = selected?.requesterId === user?.id;

  function statusClass(status: string) {
    const styles: Record<string, string> = {
      PENDING: "border-amber-400/30 bg-amber-400/15 text-amber-300",
      ACCEPTED: "border-sky-400/30 bg-sky-400/15 text-sky-300",
      PICKED_UP: "border-violet-400/30 bg-violet-400/15 text-violet-300",
      BILL_SENT: "border-orange-400/30 bg-orange-400/15 text-orange-300",
      BILL_APPROVED: "border-cyan-400/30 bg-cyan-400/15 text-cyan-300",
      DELIVERED: "border-emerald-400/30 bg-emerald-400/15 text-emerald-300",
    };
    return styles[status] ?? "border-slate-600 bg-slate-700/60 text-slate-300";
  }

  return (
    <div className="space-y-4">
      <section className="relative h-40 md:h-48 overflow-hidden rounded-2xl border border-white/10 shadow-2xl bg-slate-900 bg-[url('/nit-srinagar-snow.jpg')] bg-cover bg-center">
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950/95 via-slate-950/70 to-sky-950/20" />
        <div className="relative flex h-full flex-col justify-between p-5 sm:p-7">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold tracking-[0.22em] text-sky-300">CAMPUSRIDER</p>
              <h2 className="mt-1 text-2xl font-bold sm:text-3xl">CampusRider • NIT Srinagar</h2>
            </div>
            {user?.role === "RIDER" && (
              <span className="rounded-full border border-emerald-300/30 bg-emerald-400/15 px-3 py-1.5 text-xs font-bold text-emerald-200 backdrop-blur md:text-sm">
                Rider Credits: {wallet?.creditsRemaining ?? 0}
              </span>
            )}
          </div>
          {rainSurcharge > 0 && (
            <span className="w-fit rounded-full border border-sky-300/30 bg-sky-400/15 px-3 py-1.5 text-xs font-semibold text-sky-100 backdrop-blur">
              Rain / Snow Mode Active · +₹{rainSurcharge}
            </span>
          )}
        </div>
      </section>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-[320px_1fr_420px]">
      <section className="space-y-4">
        {user?.role === "RIDER" && (
          <div className="rounded-xl border border-slate-800 bg-slate-900/80 backdrop-blur shadow-lg p-4">
            <div className="flex items-center justify-between">
              <h2 className="font-bold">Rider Wallet</h2>
              <span className="text-emerald-400 font-bold">{wallet?.creditsRemaining ?? 0} credits</span>
            </div>
            <div className="mt-3 grid gap-2">
              {packs.map((pack) => (
                <button key={pack.id} onClick={() => void recharge(pack)} className="rounded-lg border border-slate-700 px-3 py-2 text-left text-sm">
                  {pack.name} — ₹{pack.priceInr} ({pack.credits} credits)
                </button>
              ))}
            </div>
          </div>
        )}

        <form onSubmit={quoteAndCreate} className="rounded-xl border border-slate-800 bg-slate-900/80 backdrop-blur shadow-lg p-4 space-y-3">
          <h2 className="font-bold">Quote & Create Order</h2>
          <select value={orderType} onChange={(event) => changeOrderType(event.target.value as OrderType)} className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2">
            <option value="PARCEL">Gate Parcel</option>
            <option value="CANTEEN">Canteen Chat Bill</option>
            <option value="OUTSIDE_SHOP">Outside Shop Chat Bill</option>
          </select>
          <select value={pickupId} onChange={(event) => setPickupId(event.target.value)} className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2">
            {pickupLocations.map((location) => <option key={location.id} value={location.id}>{location.name}</option>)}
          </select>
          <select value={dropId} onChange={(event) => setDropId(event.target.value)} className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2">
            {dropLocations.map((location) => <option key={location.id} value={location.id}>{location.name}</option>)}
          </select>
          <input type="number" min={1} max={20} value={itemsCount} onChange={(event) => setItemsCount(Number(event.target.value))} className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2" />
          <textarea value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Notes" maxLength={500} className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2" />
          <button className="w-full rounded-lg bg-emerald-500 py-2 font-bold text-slate-950">Get Quote & Create</button>
          {quoteTotal !== null && <p className="text-sm text-slate-300">Estimated delivery: ₹{quoteTotal}</p>}
          {createdOtp && <p className="rounded-lg bg-emerald-950 p-3 text-sm text-emerald-300">Handoff OTP: <b className="text-lg">{createdOtp}</b></p>}
        </form>
      </section>

      <section className="rounded-xl border border-slate-800 bg-slate-900/80 backdrop-blur shadow-lg p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-bold">Orders</h2>
          <button onClick={() => void refresh()} className="rounded-lg border border-slate-700 px-3 py-1 text-sm">Refresh</button>
        </div>
        {error && <p className="mb-3 text-sm text-rose-400">{error}</p>}
        <div className="space-y-2">
          {orders.map((order) => (
            <button key={order.id} onClick={() => void openOrder(order.id)} className={`w-full rounded-xl border p-3 text-left ${selectedId === order.id ? "border-emerald-500" : "border-slate-700"}`}>
              <div className="flex justify-between gap-3">
                <span className="font-semibold">{order.orderType}</span>
                <span className={`rounded-full border px-2 py-1 text-[10px] font-bold ${statusClass(order.status)}`}>{order.status}</span>
              </div>
              <p className="mt-1 text-sm text-slate-300">{order.pickupId} → {order.dropId} · ₹{order.deliveryFeeInr}</p>
              {order.status === "PENDING" && user?.role === "RIDER" && (
                <span onClick={(event) => { event.stopPropagation(); void runOrderAction(() => acceptOrder(order.id)); }} className="mt-2 inline-block rounded bg-emerald-500 px-3 py-1 text-sm font-bold text-slate-950">Accept Order</span>
              )}
            </button>
          ))}
        </div>
      </section>

      <section className="rounded-xl border border-slate-800 bg-slate-900/80 backdrop-blur shadow-lg p-4 md:col-span-2 xl:col-span-1">
        {selected ? (
          <div className="space-y-4">
            <div>
              <h2 className="font-bold">Order Detail</h2>
              <p className="mt-2 flex items-center gap-2 text-sm text-slate-300">
                <span className={`rounded-full border px-2 py-1 text-[10px] font-bold ${statusClass(selected.status)}`}>{selected.status}</span>
                <span>₹{selected.deliveryFeeInr}</span>
              </p>
            </div>
            {canEditBill && selected.status === "ACCEPTED" && (
              <button onClick={() => void runOrderAction(() => pickupOrder(selected.id))} className="w-full rounded-lg bg-sky-600 py-2">Mark Picked Up</button>
            )}
            {canEditBill && (selected.status === "PICKED_UP" || selected.status === "ACCEPTED") && (
              <form onSubmit={addItem} className="grid grid-cols-2 gap-2">
                <input value={itemName} onChange={(event) => setItemName(event.target.value)} placeholder="Item" className="col-span-2 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2" />
                <input type="number" min={1} max={50} value={qty} onChange={(event) => setQty(Number(event.target.value))} className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2" />
                <input type="number" min={1} max={5000} value={unitPrice} onChange={(event) => setUnitPrice(Number(event.target.value))} className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2" />
                <button className="col-span-2 rounded-lg bg-slate-700 py-2">Add Bill Item</button>
              </form>
            )}
            {billItems.length > 0 && (
              <div className="space-y-1">
                {billItems.map((item) => (
                  <div key={item.id} className="flex items-center justify-between rounded-lg border border-slate-700 px-3 py-2 text-sm">
                    <span>{item.qty} × {item.itemName} — ₹{item.qty * item.unitPriceInr}</span>
                    {canEditBill && bill?.status === "DRAFT" && <button onClick={() => void (async () => { await deleteBillItem(selected.id, item.id); await openOrder(selected.id); })()} className="text-rose-400">Remove</button>}
                  </div>
                ))}
                {bill && <p className="text-sm text-emerald-400">Subtotal ₹{bill.subtotalInr} · Total ₹{bill.totalInr}</p>}
              </div>
            )}
            {canEditBill && bill?.status === "DRAFT" && (
              <button onClick={() => void (async () => { await sendBill(selected.id); await openOrder(selected.id); })()} className="w-full rounded-lg bg-amber-500 py-2 font-bold text-slate-950">Send Bill</button>
            )}
            {isRequester && bill?.status === "SENT" && (
              <button onClick={() => void (async () => { await approveBill(selected.id); await openOrder(selected.id); })()} className="w-full rounded-lg bg-emerald-500 py-2 font-bold text-slate-950">Approve Bill</button>
            )}
            {canEditBill && (selected.status === "PICKED_UP" || selected.status === "BILL_APPROVED") && (
              <form onSubmit={(event) => { event.preventDefault(); void runOrderAction(() => deliverOrder(selected.id, otp)); }} className="flex gap-2">
                <input value={otp} onChange={(event) => setOtp(event.target.value)} maxLength={4} placeholder="4-digit OTP" className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2" />
                <button className="rounded-lg bg-emerald-500 px-4 font-bold text-slate-950">Deliver</button>
              </form>
            )}

            <div className="border-t border-slate-800 pt-3">
              <h3 className="mb-2 font-semibold">Chat</h3>
              <div className="max-h-48 space-y-2 overflow-y-auto">
                {messages.map((message) => <p key={message.id} className="rounded-lg bg-slate-800 px-3 py-2 text-sm">{message.body}</p>)}
              </div>
              <form onSubmit={submitChat} className="mt-2 flex gap-2">
                <input value={messageBody} onChange={(event) => setMessageBody(event.target.value)} placeholder="Message" className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2" />
                <button className="rounded-lg bg-sky-600 px-4">Send</button>
              </form>
            </div>
          </div>
        ) : <p className="text-sm text-slate-400">Select an order to view details.</p>}
      </section>
    </div>
    </div>
  );
}
