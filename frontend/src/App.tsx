import { AuthProvider, useAuth } from "./context/AuthContext";
import { AdminDashboard } from "./components/AdminDashboard";
import { LoginView } from "./components/LoginView";
import { OrdersWorkspace } from "./components/OrdersWorkspace";
import { logout } from "./api/auth";
import { ErrorBoundary } from "./components/ErrorBoundary";

function AppShell() {
  const { user, loading, setUser } = useAuth();

  async function handleLogout() {
    await logout();
    setUser(null);
  }

  if (loading) {
    return <main className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center">Loading...</main>;
  }
  if (!user) return <LoginView />;

  return (
    <main className="min-h-screen bg-slate-950 bg-[linear-gradient(rgba(2,6,23,.72),rgba(15,23,42,.92)),url('/nit-srinagar-snow.jpg')] bg-cover bg-center bg-fixed text-slate-100 p-4 sm:p-6">
      <header className="mx-auto mb-5 flex max-w-[1500px] items-center justify-between">
        <div>
          <p className="text-xs font-bold tracking-[0.2em] text-emerald-400">CAMPUSRIDER</p>
          <h1 className="text-xl font-bold">{user.role === "ADMIN" ? "Admin Dashboard" : "User & Rider Workspace"}</h1>
        </div>
        <div className="flex items-center gap-3">
          <span className="hidden text-sm text-slate-400 sm:inline">{user.name} · {user.role}</span>
          <button onClick={() => void handleLogout()} className="rounded-lg border border-slate-700 px-3 py-2 text-sm">Logout</button>
        </div>
      </header>
      <div className="mx-auto max-w-[1500px]">
        {user.role === "ADMIN" ? <AdminDashboard /> : <OrdersWorkspace />}
      </div>
    </main>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </ErrorBoundary>
  );
}
