"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Truck,
  Building2,
  Calendar,
  LogOut,
  MessageSquare,
} from "lucide-react";
import { useAuthStore } from "@/store/authStore";
import { useFleetStore } from "@/store/fleetStore";
import { DashboardShell } from "@/components/ui/DashboardShell";
import { ChatPanel } from "@/components/ui/ChatPanel";
import { FleetRegistrationForm } from "@/components/fleet/FleetRegistrationForm";
import { FleetDashboard } from "@/components/fleet/FleetDashboard";
import { FleetBookingPanel } from "@/components/dashboard/fleet/FleetBookingPanel";
import { BookingConfirmation } from "@/components/dashboard/fleet/BookingConfirmation";
import { NAVIGATION_EVENT } from "@/lib/navigation";
import SplashScreen from "@/components/ui/SplashScreen";
import { PullToRefresh } from "@/components/ui/PullToRefresh";

export default function FleetDashboardPage() {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const _hydrated = useAuthStore((s) => s._hydrated);
  const { initialize, initialized, lastBooking, clearLastBooking } = useFleetStore();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState("dashboard");
  const [hasRegistration, setHasRegistration] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatJobId, setChatJobId] = useState(null);
  const [chatOtherName, setChatOtherName] = useState("Support");

  // Check if a fleet registration exists — localStorage first, then backend
  useEffect(() => {
    if (typeof window === "undefined") return;
    let cancelled = false;
    (async () => {
      try {
        const raw = localStorage.getItem("clutchd-fleet-registration");
        if (raw) {
          if (!cancelled) setHasRegistration(true);
          return;
        }
        // No local copy — a registration may exist server-side (e.g. signed
        // up on another device). The backend decides; failure shows the form.
        try {
          const api = (await import("@/lib/api")).default;
          const { data } = await api.get("/fleet/my-fleet");
          if (!cancelled && data?.fleets?.length) {
            const { saveFleetRegistration } = await import("@/lib/fleet/fleetStorage");
            saveFleetRegistration(data.fleets[0]);
            setHasRegistration(true);
            return;
          }
        } catch {
          // not signed in or backend unreachable — fall through to register
        }
        if (!cancelled) setActiveTab("register");
      } catch {
        if (!cancelled) {
          setHasRegistration(false);
          setActiveTab("register");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (_hydrated && !isAuthenticated) {
      router.push("/auth");
    }
  }, [_hydrated, isAuthenticated, router]);

  // Listen for navigation events
  useEffect(() => {
    const handleNavigation = (event) => {
      const { path } = event.detail;
      if (path) router.push(path);
    };
    window.addEventListener(NAVIGATION_EVENT, handleNavigation);
    return () => window.removeEventListener(NAVIGATION_EVENT, handleNavigation);
  }, [router]);

  // Initialize fleet store data once
  useEffect(() => {
    if (hasRegistration && !initialized) {
      initialize();
    }
  }, [hasRegistration, initialized, initialize]);

  const handleRegistered = useCallback((_data, goToDashboard) => {
    setHasRegistration(true);
    if (goToDashboard) {
      setActiveTab("dashboard");
    }
  }, []);

  const handleRegisterNew = useCallback(() => {
    // Clear existing fleet data and show the registration form
    if (typeof window !== "undefined") {
      try {
        localStorage.removeItem("clutchd-fleet-registration");
        localStorage.removeItem("clutchd-fleet-vehicles");
        localStorage.removeItem("clutchd-fleet-service-history");
      } catch {
        // best-effort
      }
    }
    setHasRegistration(false);
    setActiveTab("register");
  }, []);

  const handleStartBooking = useCallback(() => {
    setActiveTab("booking");
    clearLastBooking();
  }, [clearLastBooking]);

  const openChat = useCallback((jobId, providerName) => {
    setChatJobId(jobId);
    setChatOtherName(providerName || "Provider");
    setChatOpen(true);
  }, []);

  if (!_hydrated) {
    return <SplashScreen />;
  }

  const sidebarItems = [
    {
      icon: LayoutDashboard,
      label: "Fleet Dashboard",
      onClick: () => setActiveTab("dashboard"),
    },
    {
      icon: Calendar,
      label: "Bulk Booking",
      onClick: () => setActiveTab("booking"),
    },
    {
      icon: Building2,
      label: hasRegistration ? "Update Registration" : "Register",
      onClick: () => setActiveTab("register"),
    },
  ];

  return (
    <DashboardShell
      title="Fleet Dashboard"
      subtitle="Fleet Mode"
      user={user}
      mode="fleet"
      sidebar={sidebarItems}
    >
      <div className="flex-1 pb-4 lg:pb-6">
        <PullToRefresh onRefresh={initialize} disabled={activeTab === "register"}>
        {activeTab === "register" && (
          <FleetRegistrationForm onRegistered={handleRegistered} />
        )}

        {activeTab === "dashboard" && hasRegistration && (
          <FleetDashboard
            onRegisterNew={handleRegisterNew}
            onStartBooking={handleStartBooking}
            onChat={openChat}
          />
        )}

        {activeTab === "dashboard" && !hasRegistration && (
          <div className="flex items-center justify-center min-h-[40vh]">
            <p className="text-text-muted">
              No fleet registration found. Please register your fleet first.
            </p>
          </div>
        )}

        {activeTab === "booking" && hasRegistration && (
          <>
            {lastBooking ? (
              <BookingConfirmation
                booking={lastBooking}
                onDismiss={() => { clearLastBooking(); setActiveTab("dashboard"); }}
                onNewBooking={() => clearLastBooking()}
              />
            ) : (
              <FleetBookingPanel />
            )}
          </>
        )}

        {activeTab === "booking" && !hasRegistration && (
          <div className="flex items-center justify-center min-h-[40vh]">
            <p className="text-text-muted">
              Please register your fleet before making a booking.
            </p>
          </div>
        )}
        </PullToRefresh>
      </div>

      {/* Chat button */}
      {chatJobId && (
        <div className="fixed bottom-6 right-6 z-[800] flex flex-col items-end gap-3">
          {chatOpen && (
            <ChatPanel
              jobId={chatJobId}
              otherUserName={chatOtherName}
              otherUserRole="garage"
              onClose={() => setChatOpen(false)}
            />
          )}
          <button
            onClick={() => setChatOpen((o) => !o)}
            className="w-14 h-14 rounded-full flex items-center justify-center transition-all active-press
                       shadow-lg
                       bg-primary text-[var(--background)] hover-lift"
            aria-label={chatOpen ? "Close chat" : "Chat with provider"}
          >
            <MessageSquare size={22} />
          </button>
        </div>
      )}
    </DashboardShell>
  );
}
