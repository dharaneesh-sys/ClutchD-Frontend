"use client";

import { useState, useEffect, useCallback } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import "leaflet/dist/leaflet.css";
import "react-leaflet-cluster/dist/assets/MarkerCluster.css";
import "react-leaflet-cluster/dist/assets/MarkerCluster.Default.css";
import { useServiceStore } from "@/store/serviceStore";
import { useAuthStore } from "@/store/authStore";
import { useTrackingStore } from "@/store/trackingStore";
import { ServiceRequestPanel } from "@/components/dashboard/ServiceRequestPanel";
import { ServiceStatusTracker } from "@/components/dashboard/ServiceStatusTracker";
import { ETAIndicator } from "@/components/dashboard/ETAIndicator";
import { ProviderList } from "@/components/dashboard/ProviderList";
import { PaymentModal } from "@/components/dashboard/PaymentModal";
import { ReviewModal } from "@/components/dashboard/ReviewModal";
import { NotificationBell } from "@/components/ui/NotificationBell";
import { DashboardShell } from "@/components/ui/DashboardShell";
import { PullToRefresh } from "@/components/ui/PullToRefresh";
import { DashboardTabBar } from "@/components/dashboard/DashboardTabBar";
import { ChatPanel } from "@/components/ui/ChatPanel";
import { MessageSquare, X, MapPinOff } from "lucide-react";
import { ErrorBoundary, TabErrorFallback } from "@/components/ui/ErrorBoundary";
import { SERVICE_STATUS, MAP_DEFAULT_CENTER } from "@/lib/constants";
import { ScheduleBookingModal } from "@/components/dashboard/ScheduleBookingModal";
import { ScheduledAppointments } from "@/components/dashboard/ScheduledAppointments";
import api from "@/lib/api";
import { NAVIGATION_EVENT } from "@/lib/navigation";
import { serviceRequestSchema } from "@/lib/validators";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/ui/Logo";
import SplashScreen from "@/components/ui/SplashScreen";
import { useToastStore } from "@/store/toastStore";

const FloatingMapWindow = dynamic(
  () => import("@/components/dashboard/FloatingMapWindow").then((m) => ({ default: m.FloatingMapWindow })),
  { ssr: false }
);

const MapView = dynamic(
  () => import("../../../components/dashboard/MapView"),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-full bg-[var(--surface-soft)] rounded-2xl animate-pulse motion-reduce:animate-none" />
    ),
  }
);

const ServiceHistory = dynamic(
  () => import("../../../components/dashboard/ServiceHistory").then(m => ({ default: m.ServiceHistory })),
  { ssr: false, loading: () => <div className="flex-1 flex items-center justify-center"><div className="w-8 h-8 border-2 border-t-transparent rounded-full animate-spin border-[var(--primary)]" /></div> }
);

const MarketplaceHome = dynamic(
  () => import("@/app/marketplace/page"),
  { ssr: false, loading: () => <div className="w-full h-64 animate-pulse bg-surface-container-low rounded-2xl" /> }
);

const VehicleList = dynamic(
  () => import("../../../components/dashboard/VehicleList").then(m => ({ default: m.VehicleList })),
  { ssr: false, loading: () => <div className="flex-1 flex items-center justify-center"><div className="w-8 h-8 border-2 border-t-transparent rounded-full animate-spin border-[var(--primary)]" /></div> }
);

export default function CustomerDashboard() {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const _hydrated = useAuthStore((s) => s._hydrated);
  const activeRequest = useServiceStore((s) => s.activeRequest);
  const createRequest = useServiceStore((s) => s.createRequest);
  const cancelRequest = useServiceStore((s) => s.cancelRequest);
  const restoreActiveRequest = useServiceStore((s) => s.restoreActiveRequest);
  const isLoading = useServiceStore((s) => s.isLoading);
  const error = useServiceStore((s) => s.error);
  const clearError = useServiceStore((s) => s.clearError);
  const mechanicLocation = useTrackingStore((s) => s.mechanicLocation);
  const userLocation = useTrackingStore((s) => s.userLocation);

  const updateRequestStatus = useCallback(
    (...args) => useServiceStore.getState().updateRequestStatus(...args),
    []
  );
  const completeRequest = useCallback(
    (...args) => useServiceStore.getState().completeRequest(...args),
    []
  );
  const disputePayment = useCallback(
    (reason) => useServiceStore.getState().disputePayment(reason),
    []
  );

  const [isPaymentOpen, setIsPaymentOpen] = useState(false);
  const [isReviewOpen, setIsReviewOpen] = useState(false);
  const [reviewProviderName, setReviewProviderName] = useState("the professional");
  // completeRequest clears activeRequest, so the reviewed job id is captured first.
  const [reviewJobId, setReviewJobId] = useState(null);
  // Real total only: no fallback amount. Null = no pay CTA, total shown as —.
  const [paymentAmount, setPaymentAmount] = useState(null);
  const [activeTab, setActiveTab] = useState(() => {
    // Deep-link support: /dashboard/customer?tab=history opens that tab.
    if (typeof window === "undefined") return "request";
    const t = new URLSearchParams(window.location.search).get("tab");
    return ["request", "history", "schedule", "store", "vehicles"].includes(t) ? t : "request";
  }); // "request" | "history" | "schedule" | "vehicles" | "store"
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);
  const [isScheduleLoading, setIsScheduleLoading] = useState(false);
  const [vehicles, setVehicles] = useState([]);
  const toast = useToastStore();
  // A real pickup location is required before dispatch: either GPS-granted
  // or manually searched. MAP_DEFAULT_CENTER means the user hasn't set one.
  const isLocationReady = Boolean(
    userLocation &&
    (userLocation[0] !== MAP_DEFAULT_CENTER[0] ||
      userLocation[1] !== MAP_DEFAULT_CENTER[1])
  );

  useEffect(() => {
    // Only for a restored, signed-in session — never on the way to /auth.
    if (!_hydrated || !isAuthenticated) return;
    let cancelled = false;
    api
      .get("/vehicles")
      .then((res) => { if (!cancelled) setVehicles(res.data); })
      .catch((err) => {
        // 401 is handled by the auth interceptor (redirect); 429 has its own toast.
        const status = err?.response?.status;
        if (cancelled || status === 401 || status === 429) return;
        toast.error("Could not load your saved vehicles. Please try again later.");
      });
    return () => { cancelled = true; };
  }, [_hydrated, isAuthenticated]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleDisputePayment = useCallback((reason) => {
    return disputePayment(reason);
  }, [disputePayment]);

  // Pull-to-refresh: reload the request, nearby providers and saved vehicles.
  const refreshDashboard = useCallback(async () => {
    try {
      const res = await api.get("/vehicles");
      setVehicles(res.data);
    } catch {
      // Keep the last known vehicles; a pull is best-effort.
    }
    await Promise.allSettled([
      restoreActiveRequest(),
      useTrackingStore.getState().fetchNearbyProviders(),
    ]);
  }, [restoreActiveRequest]);

  /* ── Chat state ────────────────────────────────────────────────── */
  const [chatOpen, setChatOpen] = useState(false);
  const chatJobId = activeRequest?.id;
  const chatOtherName = activeRequest?.mechanic?.name || "Mechanic";
  const chatOtherRole = "mechanic";
  const hasMechanic =
    activeRequest &&
    (activeRequest.status === "assigned" ||
     activeRequest.status === "en_route" ||
     activeRequest.status === "in_progress" ||
     activeRequest.status === "payment_pending" ||
     activeRequest.status === "payment_escrow" ||
     activeRequest.status === "payment_released");

  // Close the panel the moment the job ends, so a finished service never
  // leaves a chat window floating over the dashboard.
  useEffect(() => {
    if (!hasMechanic) setChatOpen(false);
  }, [hasMechanic]);

  const router = useRouter();

  useEffect(() => {
    if (_hydrated && !isAuthenticated) {
      router.push("/auth");
    }
  }, [_hydrated, isAuthenticated, router]);

  // Role guard: only customers (and admins) belong here. A seller/mechanic/
  // garage that somehow lands on this route would see customer actions the
  // backend rejects — bounce them to their own dashboard instead.
  useEffect(() => {
    if (!_hydrated || !isAuthenticated || !user?.id) return;
    const allowed = ["customer", "admin"];
    if (!allowed.includes(user.role)) {
      router.replace(`/dashboard/${user.role || "customer"}`);
    }
  }, [_hydrated, isAuthenticated, user?.id, user?.role, router]);

  // Listen for navigation events from non-React contexts (e.g., axios interceptors)
  useEffect(() => {
    const handleNavigation = (event) => {
      const { path } = event.detail;
      if (path) {
        router.push(path);
      }
    };
    window.addEventListener(NAVIGATION_EVENT, handleNavigation);
    return () => window.removeEventListener(NAVIGATION_EVENT, handleNavigation);
  }, [router]);

  useEffect(() => {
    if (isAuthenticated) {
      // Defer to break React 19's flushSync cascade (error 185)
      // Without this, the store mutation during effect flush triggers
      // useSyncExternalStore → flushSync → nestedUpdateCount accumulation
      const id = setTimeout(() => {
        useTrackingStore.getState().requestGPSLocation();
      }, 0);
      return () => clearTimeout(id);
    }
  }, [isAuthenticated]);

  // Restore active request on mount (handles page refresh)
  // Deferred via setTimeout(0) to break React 19 flushSync cascade (#185)
  useEffect(() => {
    if (isAuthenticated && !activeRequest) {
      const id = setTimeout(() => restoreActiveRequest(), 0);
      return () => clearTimeout(id);
    }
  }, [isAuthenticated]); // eslint-disable-line react-hooks/exhaustive-deps

  // Polling fallback: if WebSocket is unavailable, poll job status every 15s
  useEffect(() => {
    if (!activeRequest || !activeRequest.id) return;
    if (activeRequest.status === SERVICE_STATUS.COMPLETED) return;

    const poll = async () => {
      try {
        const res = await api.get(`/jobs/status/${activeRequest.id}`);
        const serverStatus = res.data?.status;
        if (serverStatus && serverStatus !== activeRequest.status) {
          updateRequestStatus(serverStatus, res.data?.mechanic, true);
        }
      } catch {
        // Silently ignore — WebSocket is the primary channel
      }
    };

    const interval = setInterval(() => {
      if (!document.hidden) poll();
    }, 15000);
    const onVisibility = () => { if (!document.hidden) poll(); };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [activeRequest?.id, activeRequest?.status, updateRequestStatus]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!_hydrated) {
    return <SplashScreen />;
  }

  const handleRequestSubmit = async (data) => {
    const location = useTrackingStore.getState().userLocation;
    const lat = Array.isArray(location) ? location[0] : undefined;
    const lng = Array.isArray(location) ? location[1] : undefined;
    try {
      return await createRequest({
        ...data,
        customerLat: lat,
        customerLng: lng,
      });
    } catch {
      /* error captured in serviceStore — displayed by ServiceRequestPanel */
      return null;
    }
  };

  const handleDismissError = () => clearError();

  const handlePaymentInitiate = (request) => {
    const req = request ?? useServiceStore.getState().activeRequest;
    const name =
      req?.mechanic?.name ?? activeRequest?.mechanic?.name ?? "the professional";
    setReviewProviderName(name);
    // Only the finalized backend total is payable; never estimate or default.
    const finalAmount = req?.pricing?.totalAmount ?? null;
    setPaymentAmount(Number.isFinite(Number(finalAmount)) && finalAmount !== null ? Number(finalAmount) : null);
    setIsPaymentOpen(true);
  };

  const handleScheduleSubmit = async ({ scheduledAt, vehicleId, notes }) => {
    if (!isLocationReady) {
      toast.warning(
        'Set your pickup location first — use "Locate Me" or search your address.'
      );
      return;
    }
    setIsScheduleLoading(true);
    try {
      const location = useTrackingStore.getState().userLocation;
      const lat = Array.isArray(location) ? location[0] : undefined;
      const lng = Array.isArray(location) ? location[1] : undefined;
      // Scheduled bookings have no dedicated issue picker yet — default to
      // "other" and fold free-form notes into description so the payload
      // passes the same validation ServiceRequestPanel enforces.
      const trimmedNotes = typeof notes === "string" ? notes.trim() : "";
      const payload = {
        issueTag: "other",
        description:
          trimmedNotes.length >= 10
            ? trimmedNotes
            : `Scheduled service booking${trimmedNotes ? `: ${trimmedNotes}` : ""}`,
        requestType: "auto",
        customerLat: lat,
        customerLng: lng,
        scheduledAt,
        vehicleId,
      };
      const parsed = serviceRequestSchema.safeParse(payload);
      if (!parsed.success) {
        throw new Error(parsed.error.issues[0]?.message ?? "Invalid schedule details");
      }
      await createRequest(payload);
      setIsScheduleModalOpen(false);
    } catch {
      /* error captured in serviceStore — modal stays open for retry */
    } finally {
      setIsScheduleLoading(false);
    }
  };

  // Immediate capture: /payments/verify and /payments/cash already complete
  // the job on the backend. completeRequest posts /complete (idempotent) and
  // clears the active request; then the review sheet opens.
  const handlePaymentSuccess = async (paymentDetails) => {
    const jobId = useServiceStore.getState().activeRequest?.id ?? activeRequest?.id ?? null;
    setIsPaymentOpen(false);
    setReviewJobId(jobId);
    await completeRequest(paymentDetails);
    setIsReviewOpen(true);
  };

  const handleReviewSubmit = () => {
    setReviewProviderName("the professional");
    setReviewJobId(null);
  };

  const handleCancelRequest = () => {
    cancelRequest();
  };

  const handleVehicleChange = (vehicleId, vehicle) => {
    useServiceStore.getState().updateVehicle(vehicleId, vehicle);
  };

  return (
    <>
    <DashboardShell
      title="Customer Dashboard"
      subtitle="Customer Mode"
      user={user}
      mode="customer"
      hideMenu
      hasBottomNav
      greeting={user?.name ? { name: user.name.split(" ")[0] } : undefined}
    >


      {/* key={activeTab}: a crashed tab is retried when the customer comes
          back to it, and the boundary keeps the bottom bar mounted. */}
      <PullToRefresh onRefresh={refreshDashboard} disabled={activeTab === "store"}>
      <ErrorBoundary key={activeTab} fallback={<TabErrorFallback />}>
      {activeTab === "schedule" ? (
        <div className="flex-1 pb-4 lg:pb-6">
          <ScheduledAppointments
            onBook={() => setIsScheduleModalOpen(true)}
          />
        </div>
      ) : activeTab === "store" ? (
        <div className="flex-1 overflow-y-auto page-enter">
          <MarketplaceHome />
        </div>
      ) : activeTab === "request" ? (
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 pb-4 lg:pb-6">
          {/* Mobile: map preview → request card → providers. With an active
              request the status card moves above the map. Desktop keeps the
              12-column map + panel layout. */}
          <div className="lg:col-span-7 xl:col-span-8 rounded-2xl overflow-hidden relative border border-[var(--border)] h-[260px] lg:h-auto lg:min-h-[400px]">
            <ErrorBoundary
              fallback={
                <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[var(--surface-soft)] p-6 text-center">
                  <MapPinOff size={28} aria-hidden="true" className="text-[var(--text-muted)]" />
                  <p className="text-sm text-[var(--text-muted)]">Map unavailable right now.</p>
                </div>
              }
            >
              <MapView role="customer" />
            </ErrorBoundary>

            <div className="absolute top-3 left-3 z-[400] glass-overlay px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-2 text-[var(--foreground)]">
              <span aria-hidden="true" className="w-2 h-2 rounded-full bg-[var(--primary)]" />
              Live Area Map
            </div>
          </div>

          <div className={cn(
            "lg:col-span-5 xl:col-span-4 flex flex-col gap-4 lg:gap-6",
            activeRequest && "order-first lg:order-none"
          )}>
            {!activeRequest ? (
              <>
                <ServiceRequestPanel onSubmit={handleRequestSubmit} isLoading={isLoading} error={error} onDismissError={handleDismissError} />
                <ProviderList />
              </>
            ) : (
              <>
                <ServiceStatusTracker
                  request={activeRequest}
                  onComplete={handlePaymentInitiate}
                  onCancel={handleCancelRequest}
                  onDisputePayment={handleDisputePayment}
                  onVehicleChange={handleVehicleChange}
                />
                <ETAIndicator
                  mechanicLocation={mechanicLocation}
                  userLocation={userLocation}
                  status={activeRequest.status}
                />
              </>
            )}
          </div>
        </div>
      ) : activeTab === "vehicles" ? (
        <div className="flex-1 pb-4 lg:pb-6">
          <VehicleList />
        </div>
      ) : activeTab === "history" ? (
        <div className="flex-1 pb-4 lg:pb-6">
          <ServiceHistory />
        </div>
      ) : null}
      </ErrorBoundary>
      </PullToRefresh>

      <PaymentModal
        isOpen={isPaymentOpen}
        onClose={() => setIsPaymentOpen(false)}
        amount={paymentAmount}
        pricing={activeRequest?.pricing}
        jobId={activeRequest?.id}
        onSuccess={handlePaymentSuccess}
      />

      <ScheduleBookingModal
        isOpen={isScheduleModalOpen}
        onClose={() => setIsScheduleModalOpen(false)}
        onSubmit={handleScheduleSubmit}
        isLoading={isScheduleLoading}
        vehicles={vehicles}
      />

      <ReviewModal
        isOpen={isReviewOpen}
        onClose={() => setIsReviewOpen(false)}
        providerName={reviewProviderName}
        jobId={reviewJobId}
        onSubmit={handleReviewSubmit}
      />
    </DashboardShell>

    {/* ─── Bottom Tab Bar — shared component (also used on profile pages) ── */}
    <DashboardTabBar
      active={activeTab}
      onSelect={setActiveTab}
    />

    {/* Live navigation stays on screen — draggable, bottom-right — only while
        the mechanic is actually en route. No trip, no floating map. */}
    {activeTab !== "request" && activeRequest?.status === "en_route" && (
      <FloatingMapWindow role="customer" onExpand={() => setActiveTab("request")}>
        <MapView role="customer" compact />
      </FloatingMapWindow>
    )}
    {/* SOS lives in BottomNav Menu / ProfileMenu / Safety page — no floating overlay */}

    {/* ── Chat button (appears when mechanic is assigned) ──────────── */}
    {hasMechanic && chatJobId && (
      <div className="fixed bottom-[calc(64px+env(safe-area-inset-bottom)+16px)] right-4 lg:right-6 z-[800] flex flex-col items-end gap-3">
        {chatOpen && (
          <ChatPanel
            jobId={chatJobId}
            otherUserName={chatOtherName}
            otherUserRole={chatOtherRole}
            onClose={() => setChatOpen(false)}
          />
        )}
        <button
          onClick={() => setChatOpen((o) => !o)}
          className={cn(
            "w-14 h-14 rounded-full flex items-center justify-center transition-colors active-press shadow-[var(--elevation-3)]",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-2",
            chatOpen
              ? "bg-[var(--surface-card)] border border-[var(--border)] text-[var(--foreground)]"
              : "bg-[var(--primary)] text-[var(--on-primary)] hover:bg-[var(--primary-dark)]"
          )}
          aria-label={chatOpen ? "Close chat" : "Chat with mechanic"}
        >
          {chatOpen ? (
            <X size={22} />
          ) : (
            <MessageSquare size={22} />
          )}
        </button>
      </div>
    )}
  </>
);
}
