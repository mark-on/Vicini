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
  NoveltyPreference,
  OrganizationPlanDTO,
  PreferredDayGroup,
  SessionUserDTO,
} from "@/contracts";
import { viciniApi, ViciniApiError } from "@/lib/api-client";
import type { VicSupportedObjectiveType } from "@/lib/vic-intent";

export interface AppCounts {
  connectionsCount: number;
  upcomingEventsCount: number;
  pendingInvitationsCount: number;
}

export interface VicQuickReply {
  label: string;
  promptText: string;
}

export interface VicChatMessage {
  id: string;
  role: "user" | "assistant";
  inputSource?: "voice" | "text";
  textIt: string;
  plan?: OrganizationPlanDTO;
  planIsDemo?: boolean;
  quickReplies?: VicQuickReply[];
  showEventsLink?: boolean;
  showScopriLink?: boolean;
  showProfiloLink?: boolean;
}

export interface VicConversationState {
  ownerUserId: string | null;
  messages: VicChatMessage[];
  activeObjective: VicSupportedObjectiveType | null;
  activeNovelty?: NoveltyPreference;
  activePreferredDayGroup: PreferredDayGroup;
  activeStrictTimeConstraint: boolean;
  excludedEventIds: string[];
  confirmedIds: Record<string, boolean>;
  voiceOutputEnabled: boolean;
}

export const INITIAL_VIC_WELCOME_TEXT_IT =
  "Ciao! Sono Vic, il tuo assistente per trovare eventi, organizzare incontri con i tuoi vicini o usare Vicini. Puoi parlarmi oppure scrivere qui sotto: sei sempre tu a confermare.";

export function createInitialVicConversation(
  ownerUserId: string | null = null,
  voiceOutputEnabled = true,
): VicConversationState {
  return {
    ownerUserId,
    messages: [
      {
        id: "vic_welcome",
        role: "assistant",
        textIt: INITIAL_VIC_WELCOME_TEXT_IT,
      },
    ],
    activeObjective: null,
    activeNovelty: undefined,
    activePreferredDayGroup: "any",
    activeStrictTimeConstraint: false,
    excludedEventIds: [],
    confirmedIds: {},
    voiceOutputEnabled,
  };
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
  vicConversation: VicConversationState;
  setVicConversation: React.Dispatch<React.SetStateAction<VicConversationState>>;
  resetVicConversation: () => void;
  switchPersona: (userId: string) => Promise<void>;
  refreshCounts: () => Promise<void>;
  refreshSession: () => Promise<void>;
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
  const [vicConversation, setVicConversation] = useState<VicConversationState>(
    () => createInitialVicConversation(null, true),
  );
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

  const resetVicConversation = useCallback(() => {
    setVicConversation((prev) =>
      createInitialVicConversation(
        sessionUser?.userId ?? null,
        prev.voiceOutputEnabled,
      ),
    );
  }, [sessionUser?.userId]);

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

      let resolvedUser = res.data.activeUser;
      if (!resolvedUser && res.data.demoMode && res.data.demoPersonas.length > 0) {
        const defaultPersona =
          res.data.demoPersonas.find((p) => p.userId === "usr_maria") ??
          res.data.demoPersonas[0]!;
        const switched = await viciniApi.switchSession(defaultPersona.userId);
        resolvedUser = switched.data.activeUser;
        setIsDemoFallback(switched.isDemoFallback);
      }

      setSessionUser(resolvedUser ?? null);
      if (resolvedUser) {
        setVicConversation((prev) =>
          prev.ownerUserId && prev.ownerUserId !== resolvedUser.userId
            ? createInitialVicConversation(
                resolvedUser.userId,
                prev.voiceOutputEnabled,
              )
            : { ...prev, ownerUserId: resolvedUser.userId },
        );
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
    if (!sessionUser || sessionUser.role !== "senior") return;
    const timer = window.setTimeout(() => {
      void refreshCounts();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [sessionUser, refreshCounts]);

  const switchPersona = useCallback(
    async (userId: string) => {
      try {
        const switched = await viciniApi.switchSession(userId);
        const nextUser = switched.data.activeUser;
        setSessionUser(nextUser);
        setIsDemoFallback(switched.isDemoFallback);
        // Clear Vic conversation history immediately on persona switch
        setVicConversation((prev) =>
          createInitialVicConversation(nextUser.userId, prev.voiceOutputEnabled),
        );
        showToast(`Profilo attivo: ${nextUser.displayName}`, "info");
        if (nextUser.role === "senior") {
          await refreshCounts();
        }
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

  const value = useMemo<AppContextValue>(
    () => ({
      sessionUser,
      demoMode,
      demoPersonas,
      isDemoFallback,
      loadingSession,
      sessionError,
      counts,
      vicConversation,
      setVicConversation,
      resetVicConversation,
      switchPersona,
      refreshCounts,
      refreshSession,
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
      vicConversation,
      resetVicConversation,
      switchPersona,
      refreshCounts,
      refreshSession,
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
