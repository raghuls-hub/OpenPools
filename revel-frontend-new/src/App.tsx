import { BrowserRouter, Routes, Route, Navigate, Outlet } from "react-router-dom";
import { useAuthStore } from "./stores/authStore";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

// Public pages
import HomePage from "./pages/public/HomePage";
import LoginPage from "./pages/public/LoginPage";
import RegisterPage from "./pages/public/RegisterPage";
import EventsPage from "./pages/public/EventsPage";
import EventDetailPage from "./pages/public/EventDetailPage";
import BookingPage from "./pages/public/BookingPage";
import AccountPage from "./pages/auth/AccountPage";
import DashboardPage from "./pages/auth/DashboardPage";
import { OrgDashboardPage, OrgMembersPage, EventAdminPage, OrgProfilePage } from "./pages/stubs";

// Inline stubs for OTP/password reset
const OtpVerifyPage = () => <div className="section py-24 text-center text-slate-400">Verify your email by entering the OTP sent to you.</div>;
const PasswordResetPage = () => <div className="section py-24 text-center text-slate-400">Password reset page — use the link in your email.</div>;

// Layout
import Navbar from "./components/Navbar";

function ProtectedRoute() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  return isAuthenticated ? <Outlet /> : <Navigate to="/login" replace />;
}

function GuestRoute() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  return isAuthenticated ? <Navigate to="/dashboard" replace /> : <Outlet />;
}

export default function App() {
  return (
    <BrowserRouter>
      <div className="min-h-dvh flex flex-col">
        <Navbar />
        <main className="flex-1">
          <Routes>
            {/* Public routes */}
            <Route path="/" element={<HomePage />} />
            <Route path="/events" element={<EventsPage />} />
            <Route path="/events/:orgSlug/:eventSlug" element={<EventDetailPage />} />
            <Route path="/events/:orgSlug/:eventSlug/book" element={<BookingPage />} />
            <Route path="/org/:slug" element={<OrgProfilePage />} />
            <Route path="/verify" element={<OtpVerifyPage />} />
            <Route path="/password-reset" element={<PasswordResetPage />} />

            {/* Auth guest-only routes */}
            <Route element={<GuestRoute />}>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
            </Route>

            {/* Protected authenticated routes */}
            <Route element={<ProtectedRoute />}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/account" element={<AccountPage />} />
              <Route path="/org/:slug/admin" element={<OrgDashboardPage />} />
              <Route path="/org/:slug/admin/members" element={<OrgMembersPage />} />
              <Route path="/org/:slug/events/:eventId/admin" element={<EventAdminPage />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
      <ToastContainer
        position="bottom-right"
        theme="dark"
        toastClassName="!bg-slate-800 !border !border-slate-700 !text-slate-100"
      />
    </BrowserRouter>
  );
}
