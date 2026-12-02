"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type {
  DemoPersonaSummaryDTO,
  SessionUserDTO,
} from "@/contracts";
import { viciniApi, ViciniApiError } from "@/lib/api-client";
import {
  readCaregiverConsent,
  readCaregiverNotifications,
  subscribeCaregiverState,
  writeCaregiverConsent,
  type CaregiverConsentScopes,
  type CaregiverNotificationItem,
} from "@/lib/caregiver-consent";

export interface AppCounts {
  connectionsCount: number;
  upcomingEventsCount: number;
  pendingInvitationsCount: number;
}

interface ToastMessage {
  id: number;
  text: string;
  tone: "success" | "error" | "info";
}

interface AppContextValue {
  sessionUser: SessionUserDTO | null;
  demoMode: boolean;
  demoPersonas: DemoPersonaSummaryDTO[];
  isDemoFallback: boolean;
  loadingSession: boolean;
  sessionError: string | null;
  counts: AppCounts;
  caregiverConsent: CaregiverConsentScopes;
  caregiverUnreadCount: number;
  caregiverNotifications: CaregiverNotificationItem[];
  switchPersona: (userId: string) => Promise<void>;
  refreshCounts: () => Promise<void>;
  refreshSession: () => Promise<void>;
  updateCaregiverConsent: (next: CaregiverConsentScopes) => void;
  showToast: (text: string, tone?: ToastMessage["tone"]) => void;
  toast: ToastMessage | null;
  clearToast: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [sessionUser, setSessionUser] = useState<SessionUserDTO | null>(null);
  const [demoMode, setDemoMode] = useState(true);
  const [demoPersonas, setDemoPersonas] = useState<DemoPersonaSummaryDTO[]>([]);
  const [isDemoFallback, setIsDemoFallback] = useState(false);
  const [loadingSession, setLoadingSession] = useState(true);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [counts, setCounts] = useState<AppCounts>({
    connectionsCount: 0,
    upcomingEventsCount: 0,
    pendingInvitationsCount: 0,
  });
  const [caregiverConsent, setCaregiverConsent] = useState<CaregiverConsentScopes>(
    () => readCaregiverConsent(),
  );
  const [caregiverNotifications, setCaregiverNotifications] = useState<
    CaregiverNotificationItem[]
  >(() => readCaregiverNotifications());
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = useCallback(
    (text: string, tone: ToastMessage["tone"] = "success") => {
      setToast({ id: Date.now(), text, tone });
    },
    [],
  );

  const clearToast = useCallback(() => setToast(null), []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    return subscribeCaregiverState(() => {
      setCaregiverConsent(readCaregiverConsent());
      setCaregiverNotifications(readCaregiverNotifications());
    });
  }, []);

  const refreshCounts = useCallback(async () => {
    try {
      const [connRes, eventsRes, invRes] = await Promise.all([
        viciniApi.listConnections(),
        viciniApi.listEvents({ scope: "mine" }),
        viciniApi.listInvitations("received"),
      ]);
      const now = Date.now();
      const upcomingMine = eventsRes.data.events.filter(
        (e) => Date.parse(e.startsAt) > now,
      );
      const pendingInvites = invRes.data.invitations.filter(
        (i) => i.status === "pending",
      );
      setCounts({
        connectionsCount: connRes.data.accepted.length,
        upcomingEventsCount: upcomingMine.length,
        pendingInvitationsCount: pendingInvites.length,
      });
    } catch {
      // Keep previous counts cleanly if unauthenticated or offline
    }
  }, []);

  const refreshSession = useCallback(async () => {
    setLoadingSession(true);
    setSessionError(null);
    try {
      const res = await viciniApi.getSession();
      setDemoMode(res.data.demoMode);
      setDemoPersonas(res.data.demoPersonas);
      setIsDemoFallback(res.isDemoFallback);

      if (res.data.activeUser) {
        setSessionUser(res.data.activeUser);
      } else if (res.data.demoMode && res.data.demoPersonas.length > 0) {
        const defaultPersona =
          res.data.demoPersonas.find((p) => p.userId === "usr_maria") ??
          res.data.demoPersonas[0]!;
        const switched = await viciniApi.switchSession(defaultPersona.userId);
        setSessionUser(switched.data.activeUser);
        setIsDemoFallback(switched.isDemoFallback);
      } else {
        setSessionUser(null);
      }
    } catch (error) {
      const msg =
        error instanceof ViciniApiError
          ? error.message
          : "Non riesco a caricare il profilo in questo momento.";
      setSessionError(msg);
    } finally {
      setLoadingSession(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void refreshSession();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [refreshSession]);

  useEffect(() => {
    if (!sessionUser) return;
    const timer = window.setTimeout(() => {
      void refreshCounts();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [sessionUser, refreshCounts]);

  const switchPersona = useCallback(
    async (userId: string) => {
      try {
        const switched = await viciniApi.switchSession(userId);
        setSessionUser(switched.data.activeUser);
        setIsDemoFallback(switched.isDemoFallback);
        showToast(
          `Profilo attivo: ${switched.data.activeUser.displayName}`,
          "info",
        );
        await refreshCounts();
      } catch (error) {
        const msg =
          error instanceof ViciniApiError
            ? error.message
            : "Impossibile cambiare persona dimostrativa.";
        showToast(msg, "error");
      }
    },
    [refreshCounts, showToast],
  );

  const updateCaregiverConsent = useCallback(
    (next: CaregiverConsentScopes) => {
      setCaregiverConsent(next);
      writeCaregiverConsent(next);
    },
    [],
  );

  const caregiverUnreadCount = useMemo(() => {
    if (
      !caregiverConsent.caregiverAccessEnabled ||
      !caregiverConsent.shareActivityNotifications
    ) {
      return 0;
    }
    return caregiverNotifications.filter(
      (n) => !n.read && caregiverConsent[n.requiresScope],
    ).length;
  }, [caregiverConsent, caregiverNotifications]);

  const value = useMemo<AppContextValue>(
    () => ({
      sessionUser,
      demoMode,
      demoPersonas,
      isDemoFallback,
      loadingSession,
      sessionError,
      counts,
      caregiverConsent,
      caregiverUnreadCount,
      caregiverNotifications,
      switchPersona,
      refreshCounts,
      refreshSession,
      updateCaregiverConsent,
      showToast,
      toast,
      clearToast,
    }),
    [
      sessionUser,
      demoMode,
      demoPersonas,
      isDemoFallback,
      loadingSession,
      sessionError,
      counts,
      caregiverConsent,
      caregiverUnreadCount,
      caregiverNotifications,
      switchPersona,
      refreshCounts,
      refreshSession,
      updateCaregiverConsent,
      showToast,
      toast,
      clearToast,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error("useApp deve essere usato dentro AppProvider");
  }
  return ctx;
}
