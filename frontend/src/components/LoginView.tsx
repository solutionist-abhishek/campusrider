import { useState, type FormEvent } from "react";
import { login, register } from "../api/auth";
import { logout } from "../api/auth";
import { useAuth } from "../context/AuthContext";

export function LoginView() {
  const { setUser } = useAuth();
  const collegeEmailRegex = /^\d{4}nitsgr\d+@nitsri\.ac\.in$/i;
  const [portal, setPortal] = useState<"USER" | "ADMIN">(
    window.location.pathname.startsWith("/admin") ? "ADMIN" : "USER",
  );
  const [mode, setMode] = useState<"SIGN_IN" | "REGISTER">("SIGN_IN");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (portal === "USER") {
      const normalizedEmail = email.trim().toLowerCase();
      if (!collegeEmailRegex.test(normalizedEmail)) {
        setError("Use your college email (e.g., 2023nitsgr777@nitsri.ac.in)");
        return;
      }
    }
    try {
      const nextUser = portal === "ADMIN"
        ? await login(email, password)
        : mode === "REGISTER"
          ? await register(name, email, password)
          : await login(email, password);

      if (portal === "ADMIN" && nextUser.role !== "ADMIN") {
        await logout();
        setUser(null);
        setError("This account is not an ADMIN account.");
        return;
      }
      setUser(nextUser);
      window.history.replaceState({}, "", portal === "ADMIN" ? "/admin" : "/");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Sign in failed");
    }
  }

  return (
    <main className="relative min-h-screen bg-slate-950 bg-[url('/nit-srinagar-snow.jpg')] bg-cover bg-center bg-fixed text-slate-100 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-gradient-to-br from-slate-950/75 via-slate-950/65 to-blue-950/70 backdrop-blur-[2px]" />
      <form onSubmit={submit} className="relative w-full max-w-md rounded-2xl border border-white/15 bg-slate-900/75 backdrop-blur-md p-6 space-y-4 shadow-2xl">
        <div>
          <p className="text-xs font-bold tracking-[0.22em] text-sky-300">CAMPUSRIDER</p>
          <h1 className="mt-1 text-3xl font-bold text-white">Welcome to campus</h1>
          <p className="mt-2 text-sm text-slate-300">NIT Srinagar Campus Delivery — Gate Parcels, Canteens &amp; Outside Shops</p>
        </div>
        <div className="grid grid-cols-2 rounded-xl border border-white/10 bg-slate-950/50 p-1">
          <button type="button" onClick={() => { setPortal("USER"); setError(""); }} className={portal === "USER" ? "rounded-lg bg-sky-500 py-2.5 font-semibold text-slate-950 shadow-lg transition" : "py-2.5 text-slate-300 transition"}>User / Rider</button>
          <button type="button" onClick={() => { setPortal("ADMIN"); setError(""); }} className={portal === "ADMIN" ? "rounded-lg bg-sky-500 py-2.5 font-semibold text-slate-950 shadow-lg transition" : "py-2.5 text-slate-300 transition"}>Admin Sign In</button>
        </div>
        {portal === "USER" && (
          <div className="grid grid-cols-2 text-sm">
            <button type="button" onClick={() => setMode("SIGN_IN")} className={mode === "SIGN_IN" ? "border-b-2 border-emerald-400 py-2" : "border-b border-slate-700 py-2"}>Sign In</button>
            <button type="button" onClick={() => setMode("REGISTER")} className={mode === "REGISTER" ? "border-b-2 border-emerald-400 py-2" : "border-b border-slate-700 py-2"}>Register</button>
          </div>
        )}
        {portal === "USER" && mode === "REGISTER" && (
          <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Full name" className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2" />
        )}
        <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder={portal === "ADMIN" ? "Admin email" : "2023nitsgr777@nitsri.ac.in"} className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2" />
        <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Password" className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2" />
        {error && <p className="text-sm text-rose-400">{error}</p>}
        <button type="submit" className="w-full rounded-lg bg-emerald-500 text-slate-950 font-bold py-2.5">
          {portal === "ADMIN" ? "Admin Sign In" : mode === "REGISTER" ? "Create Account" : "Sign In"}
        </button>
      </form>
    </main>
  );
}
