"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Check,
  ChevronDown,
  ChevronRight,
  HeartHandshake,
  HelpCircle,
  Lock,
  Plus,
  Settings,
  ShieldCheck,
  User,
  Users,
  X,
} from "lucide-react";
import {
  CAREGIVER_PERMISSION_SCOPES,
  CAREGIVER_PERMISSION_SCOPE_LABELS_IT,
  DAY_GROUPS,
  INTEREST_TAGS,
  NEIGHBORHOODS,
  NOVELTY_PREFERENCES,
  SOCIAL_ACTIVITY_PACES,
  TIME_SLOTS,
  type AvailabilitySlotDTO,
  type CaregiverGrantRecordDTO,
  type CaregiverPermissionScope,
  type ConnectionsListResponse,
  type GetProfileResponse,
  type InterestTag,
  type Neighborhood,
  type NoveltyPreference,
  type SocialActivityPace,
} from "@/contracts";
import { SeniorShell } from "@/components/layout/SeniorShell";
import { useApp } from "@/components/layout/AppContext";
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  ErrorBanner,
  LoadingCard,
  ToggleSwitch,
} from "@/components/ui/Primitives";
import { CategoryIcon } from "@/components/ui/CategoryIcon";
import {
  CATEGORY_THEMES,
  getInitials,
  getInterestLabel,
  getNeighborhoodLabel,
  NOVELTY_LABELS_IT,
  PACE_LABELS_IT,
} from "@/lib/format";
import { viciniApi, ViciniApiError } from "@/lib/api-client";

type ProfileSection =
  | "conoscenze"
  | "privacy"
  | "impostazioni"
  | "aiuto"
  | null;

type CaregiverGrantsState =
  | { status: "loading" }
  | { status: "ready"; grants: CaregiverGrantRecordDTO | null }
  | { status: "unavailable" }
  | { status: "error"; message: string };

const SLOT_LABELS: Record<string, string> = {
  weekday_morning: "Mattina (feriali)",
  weekday_afternoon: "Pomeriggio (feriali)",
  weekday_evening: "Sera (feriali)",
  weekend_morning: "Mattina (fine settimana)",
  weekend_afternoon: "Pomeriggio (fine settimana)",
  weekend_evening: "Sera (fine settimana)",
};

export default function ProfiloPage() {
  const {
    sessionUser,
    demoPersonas,
    switchPersona,
    loadingSession,
    refreshCounts,
    showToast,
  } = useApp();
  const [personaModalOpen, setPersonaModalOpen] = useState(false);

  const [profileData, setProfileData] = useState<GetProfileResponse | null>(
    null,
  );
  const [connections, setConnections] =
    useState<ConnectionsListResponse | null>(null);
  const [grantsState, setGrantsState] = useState<CaregiverGrantsState>({
    status: "loading",
  });
  const [revokeConfirmOpen, setRevokeConfirmOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [openSection, setOpenSection] = useState<ProfileSection>(null);
  const [interestPickerOpen, setInterestPickerOpen] = useState(false);

  useEffect(() => {
    if (window.location.hash !== "#conoscenze") return;
    const timer = window.setTimeout(() => {
      setOpenSection("conoscenze");
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const loadCaregiverGrants = useCallback(async () => {
    setGrantsState({ status: "loading" });
    try {
      const res = await viciniApi.getCaregiverGrants();
      setGrantsState({
        status: "ready",
        grants: res.data.relationships[0] ?? null,
      });
    } catch (err) {
      if (
        err instanceof ViciniApiError &&
        (err.code === "ENDPOINT_UNAVAILABLE" || err.status === 404)
      ) {
        setGrantsState({ status: "unavailable" });
        return;
      }
      setGrantsState({
        status: "error",
        message:
          err instanceof ViciniApiError
            ? err.message
            : "Impossibile caricare le autorizzazioni Caregiver.",
      });
    }
  }, []);

  const loadProfileData = useCallback(async () => {
    if (!sessionUser) return;
    setLoading(true);
    setError(null);
    try {
      const [profRes, connRes] = await Promise.all([
        viciniApi.getProfile(),
        viciniApi.listConnections(),
      ]);
      setProfileData(profRes.data);
      setConnections(connRes.data);
      await loadCaregiverGrants();
    } catch (err) {
      setError(
        err instanceof ViciniApiError
          ? err.message
          : "Impossibile caricare il tuo profilo.",
      );
    } finally {
      setLoading(false);
    }
  }, [sessionUser, loadCaregiverGrants]);

  useEffect(() => {
    if (loadingSession || !sessionUser) return;
    const timer = window.setTimeout(() => {
      void loadProfileData();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadingSession, sessionUser, loadProfileData]);

  async function savePatch(
    patch: Parameters<typeof viciniApi.updateProfile>[0],
    successText: string,
  ) {
    setSaving(true);
    try {
      const res = await viciniApi.updateProfile(patch);
      setProfileData(res.data);
      showToast(successText, "success");
    } catch (err) {
      showToast(
        err instanceof ViciniApiError
          ? err.message
          : "Non siamo riusciti a salvare le modifiche.",
        "error",
      );
    } finally {
      setSaving(false);
    }
  }

  async function updateServerGrant(
    scopeKey: CaregiverPermissionScope,
    value: boolean,
  ) {
    if (grantsState.status !== "ready" || !grantsState.grants) return;
    setSaving(true);
    try {
      const nextGrants = {
        ...grantsState.grants.grants,
        [scopeKey]: value,
      };
      const updated = await viciniApi.updateCaregiverGrants({
        caregiverUserId: grantsState.grants.caregiverUserId,
        relationshipStatus: "active",
        grants: nextGrants,
      });
      setGrantsState({ status: "ready", grants: updated.data });
      showToast("Autorizzazione Caregiver aggiornata sul server.", "success");
    } catch (err) {
      showToast(
        err instanceof ViciniApiError
          ? err.message
          : "Impossibile aggiornare l'autorizzazione Caregiver.",
        "error",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleRevokeCaregiver() {
    if (grantsState.status !== "ready" || !grantsState.grants) return;
    setSaving(true);
    try {
      const updated = await viciniApi.updateCaregiverGrants({
        caregiverUserId: grantsState.grants.caregiverUserId,
        relationshipStatus: "revoked",
        grants: grantsState.grants.grants,
      });
      setGrantsState({ status: "ready", grants: updated.data });
      setRevokeConfirmOpen(false);
      showToast("Accesso Caregiver revocato immediatamente.", "info");
    } catch (err) {
      showToast(
        err instanceof ViciniApiError
          ? err.message
          : "Impossibile revocare l'accesso Caregiver.",
        "error",
      );
      setRevokeConfirmOpen(false);
    } finally {
      setSaving(false);
    }
  }

  async function toggleExplicitInterest(tag: InterestTag) {
    if (!profileData) return;
    const current = profileData.explicitInterests;
    const exists = current.includes(tag);
    if (exists && current.length <= 1) {
      showToast("Mantieni almeno un interesse selezionato.", "info");
      return;
    }
    if (!exists && current.length >= 8) {
      showToast("Puoi selezionare fino a 8 interessi.", "info");
      return;
    }
    const next = exists ? current.filter((t) => t !== tag) : [...current, tag];
    await savePatch(
      { explicitInterests: next },
      exists
        ? `Rimosso "${getInterestLabel(tag)}".`
        : `Aggiunto "${getInterestLabel(tag)}" ai tuoi interessi!`,
    );
  }

  async function handleInterestOverride(
    tag: InterestTag,
    action: "promote" | "suppress" | "clear_suppression",
  ) {
    setSaving(true);
    try {
      await viciniApi.overrideInterest({ tag, action });
      await loadProfileData();
      showToast("Preferenza interesse aggiornata.", "success");
    } catch (err) {
      showToast(
        err instanceof ViciniApiError
          ? err.message
          : "Impossibile aggiornare l'interesse.",
        "error",
      );
    } finally {
      setSaving(false);
    }
  }

  async function toggleAvailability(slot: AvailabilitySlotDTO) {
    if (!profileData) return;
    const exists = profileData.availabilities.some(
      (a) => a.dayGroup === slot.dayGroup && a.timeSlot === slot.timeSlot,
    );
    const next = exists
      ? profileData.availabilities.filter(
          (a) => !(a.dayGroup === slot.dayGroup && a.timeSlot === slot.timeSlot),
        )
      : [...profileData.availabilities, slot];
    await savePatch({ availabilities: next }, "Disponibilità aggiornata.");
  }

  async function handleRespondConnection(
    relationshipId: string,
    action: "accept" | "decline",
  ) {
    setSaving(true);
    try {
      await viciniApi.respondConnection(relationshipId, action);
      showToast(
        action === "accept"
          ? "Nuova conoscenza accettata!"
          : "Richiesta rifiutata.",
        action === "accept" ? "success" : "info",
      );
      await Promise.all([loadProfileData(), refreshCounts()]);
    } catch (err) {
      showToast(
        err instanceof ViciniApiError
          ? err.message
          : "Impossibile rispondere alla richiesta.",
        "error",
      );
    } finally {
      setSaving(false);
    }
  }

  const profile = profileData?.profile;

  return (
    <SeniorShell>
      <div className="space-y-5">
        <header>
          <h1 className="flex items-center gap-2.5 text-[30px] font-extrabold text-[#0F172A]">
            <User className="h-8 w-8 text-[#1B5E4A]" aria-hidden="true" />
            Profilo
          </h1>
        </header>

        {error ? (
          <ErrorBanner message={error} onRetry={() => void loadProfileData()} />
        ) : null}

        {loading || !profile || !profileData ? (
          <LoadingCard label="Caricamento del profilo..." />
        ) : (
          <>
            {/* Person Header */}
            <Card tone="white" className="flex items-center gap-4">
              <div
                aria-hidden="true"
                className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full border-4 border-[#DDF5D5] bg-[#1B5E4A] text-[26px] font-extrabold text-white shadow-sm"
              >
                {getInitials(profile.displayName)}
              </div>
              <div className="min-w-0">
                <h2 className="text-[25px] font-extrabold leading-tight text-[#0F172A]">
                  {profile.displayName}
                </h2>
                <p className="mt-0.5 text-[17px] text-[#44403C]">
                  {getNeighborhoodLabel(profile.neighborhood)} ·{" "}
                  {profile.ageRange} anni
                </p>
                {profile.bioIt ? (
                  <p className="mt-1.5 text-[16px] text-[#292524]">
                    {profile.bioIt}
                  </p>
                ) : null}
                {demoPersonas.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => setPersonaModalOpen(true)}
                    className="mt-2.5 inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl border border-[#D8D4C9] bg-[#FAF9F6] px-3.5 py-2 text-[15px] font-bold text-[#0F172A] hover:bg-[#EFECE4] cursor-pointer"
                  >
                    <Users className="h-4 w-4 text-[#1B5E4A]" aria-hidden="true" />
                    Cambia persona demo
                  </button>
                ) : null}
              </div>
            </Card>

            {/* Compact Interests Row with + Add Button */}
            <Card tone="sage" className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[19px] font-extrabold text-[#14532D]">
                  I tuoi interessi
                </h2>
                <button
                  type="button"
                  onClick={() => setInterestPickerOpen((v) => !v)}
                  aria-expanded={interestPickerOpen}
                  aria-label="Aggiungi o modifica interessi"
                  className="inline-flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#1B5E4A] bg-white text-[#1B5E4A] shadow-sm hover:bg-[#F2FBF5] cursor-pointer"
                >
                  {interestPickerOpen ? (
                    <X className="h-6 w-6" />
                  ) : (
                    <Plus className="h-6 w-6" />
                  )}
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                {profileData.explicitInterests.map((tag) => {
                  const theme = CATEGORY_THEMES[tag];
                  return (
                    <span
                      key={tag}
                      className={`inline-flex items-center gap-1.5 rounded-full border bg-white px-3.5 py-1.5 text-[16px] font-bold ${theme.border} ${theme.text}`}
                    >
                      <CategoryIcon tag={tag} className="h-5 w-5" />
                      {getInterestLabel(tag)}
                    </span>
                  );
                })}
              </div>

              {interestPickerOpen ? (
                <div className="space-y-3 rounded-2xl border border-[#B6E5C6] bg-white p-4">
                  <p className="text-[16px] font-bold text-[#0F172A]">
                    Tocca per aggiungere o rimuovere (da 1 a 8 interessi):
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {INTEREST_TAGS.map((tag) => {
                      const active = profileData.explicitInterests.includes(tag);
                      return (
                        <button
                          key={tag}
                          type="button"
                          disabled={saving}
                          aria-pressed={active}
                          onClick={() => void toggleExplicitInterest(tag)}
                          className={`inline-flex min-h-[48px] items-center gap-1.5 rounded-2xl border-2 px-3.5 py-1.5 text-[16px] font-bold cursor-pointer ${
                            active
                              ? "border-[#1B5E4A] bg-[#1B5E4A] text-white"
                              : "border-[#D8D4C9] bg-[#FAF9F6] text-[#1A1A1A]"
                          }`}
                        >
                          {active ? (
                            <Check className="h-4 w-4" />
                          ) : (
                            <Plus className="h-4 w-4" />
                          )}
                          {getInterestLabel(tag)}
                        </button>
                      );
                    })}
                  </div>

                  {profileData.inferredInterests.length > 0 ? (
                    <div className="space-y-2 border-t border-[#E4E0D5] pt-3">
                      <p className="text-[16px] font-bold text-[#0F172A]">
                        Suggeriti dalle tue Domande del giorno:
                      </p>
                      {profileData.inferredInterests.map((inf) => (
                        <div
                          key={inf.tag}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#FAF9F6] p-3"
                        >
                          <span className="text-[17px] font-bold text-[#0F172A]">
                            {getInterestLabel(inf.tag)}
                          </span>
                          <div className="flex gap-2">
                            <Button
                              variant="primary"
                              disabled={saving}
                              onClick={() =>
                                void handleInterestOverride(inf.tag, "promote")
                              }
                            >
                              Aggiungi
                            </Button>
                            <Button
                              variant="soft"
                              disabled={saving}
                              onClick={() =>
                                void handleInterestOverride(inf.tag, "suppress")
                              }
                            >
                              Nascondi
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </Card>

            {/* 4 Clean Navigation / Accordion Menu Cards */}
            <div className="space-y-3">
              {/* 1. Le mie conoscenze */}
              <div
                id="conoscenze"
                className="overflow-hidden rounded-3xl border border-[#DFDBD0] bg-white"
              >
                <button
                  type="button"
                  aria-expanded={openSection === "conoscenze"}
                  onClick={() =>
                    setOpenSection(
                      openSection === "conoscenze" ? null : "conoscenze",
                    )
                  }
                  className="flex min-h-[68px] w-full items-center justify-between gap-3 px-5 py-4 text-left hover:bg-[#FAF9F6] cursor-pointer"
                >
                  <span className="flex items-center gap-3 text-[20px] font-extrabold text-[#0F172A]">
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#E6F2FE] text-[#1D4ED8]">
                      <Users className="h-6 w-6" />
                    </span>
                    Le mie conoscenze
                    {connections ? (
                      <Badge tone="sky">{connections.accepted.length}</Badge>
                    ) : null}
                  </span>
                  {openSection === "conoscenze" ? (
                    <ChevronDown className="h-6 w-6 text-[#44403C]" />
                  ) : (
                    <ChevronRight className="h-6 w-6 text-[#44403C]" />
                  )}
                </button>

                {openSection === "conoscenze" && connections ? (
                  <div className="space-y-4 border-t border-[#ECE8DE] p-5">
                    {connections.pendingReceived.length > 0 ? (
                      <div className="space-y-2.5">
                        <h3 className="text-[18px] font-extrabold text-[#7C2D12]">
                          Richieste ricevute ({connections.pendingReceived.length})
                        </h3>
                        {connections.pendingReceived.map((req) => (
                          <div
                            key={req.relationshipId}
                            className="space-y-3 rounded-2xl border border-[#F8D7A0] bg-[#FFF4E0] p-4"
                          >
                            <div>
                              <p className="text-[19px] font-extrabold text-[#0F172A]">
                                {req.displayName}
                              </p>
                              <p className="text-[16px] text-[#44403C]">
                                {getNeighborhoodLabel(req.neighborhood)} ·{" "}
                                {req.ageRange} anni
                              </p>
                            </div>
                            <div className="flex gap-2.5">
                              <Button
                                variant="primary"
                                disabled={saving}
                                onClick={() =>
                                  void handleRespondConnection(
                                    req.relationshipId,
                                    "accept",
                                  )
                                }
                              >
                                Accetta
                              </Button>
                              <Button
                                variant="soft"
                                disabled={saving}
                                onClick={() =>
                                  void handleRespondConnection(
                                    req.relationshipId,
                                    "decline",
                                  )
                                }
                              >
                                Rifiuta
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : null}

                    <div className="space-y-2.5">
                      <h3 className="text-[18px] font-extrabold text-[#0F172A]">
                        Conoscenze attive ({connections.accepted.length})
                      </h3>
                      {connections.accepted.length === 0 ? (
                        <p className="text-[17px] text-[#44403C]">
                          Non hai ancora conoscenze collegate. Partecipa alle attività in Scopri o Eventi per incontrare persone del quartiere.
                        </p>
                      ) : (
                        connections.accepted.map((c) => (
                          <div
                            key={c.relationshipId}
                            className="rounded-2xl border border-[#E4E0D5] bg-[#FAF9F6] p-4"
                          >
                            <p className="text-[19px] font-extrabold text-[#0F172A]">
                              {c.displayName}
                            </p>
                            <p className="text-[16px] text-[#44403C]">
                              {getNeighborhoodLabel(c.neighborhood)} · {c.ageRange} anni
                            </p>
                            {c.sharedInterests.length > 0 ? (
                              <div className="mt-2 flex flex-wrap gap-1.5">
                                {c.sharedInterests.map((tag) => (
                                  <Badge key={tag} tone="sage">
                                    {getInterestLabel(tag)}
                                  </Badge>
                                ))}
                              </div>
                            ) : null}
                          </div>
                        ))
                      )}
                    </div>

                    {connections.pendingSent.length > 0 ? (
                      <div className="space-y-2">
                        <h3 className="text-[17px] font-bold text-[#44403C]">
                          Richieste inviate in attesa ({connections.pendingSent.length})
                        </h3>
                        {connections.pendingSent.map((c) => (
                          <p
                            key={c.relationshipId}
                            className="rounded-xl bg-[#FAF9F6] px-3.5 py-2 text-[16px] font-semibold"
                          >
                            {c.displayName} — in attesa di risposta
                          </p>
                        ))}
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>

              {/* 2. Consensi e privacy */}
              <div className="overflow-hidden rounded-3xl border border-[#DFDBD0] bg-white">
                <button
                  type="button"
                  aria-expanded={openSection === "privacy"}
                  onClick={() =>
                    setOpenSection(openSection === "privacy" ? null : "privacy")
                  }
                  className="flex min-h-[68px] w-full items-center justify-between gap-3 px-5 py-4 text-left hover:bg-[#FAF9F6] cursor-pointer"
                >
                  <span className="flex items-center gap-3 text-[20px] font-extrabold text-[#0F172A]">
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#E6F6EC] text-[#14532D]">
                      <ShieldCheck className="h-6 w-6" />
                    </span>
                    Consensi e privacy
                  </span>
                  {openSection === "privacy" ? (
                    <ChevronDown className="h-6 w-6 text-[#44403C]" />
                  ) : (
                    <ChevronRight className="h-6 w-6 text-[#44403C]" />
                  )}
                </button>

                {openSection === "privacy" ? (
                  <div className="space-y-4 border-t border-[#ECE8DE] p-5">
                    <p className="text-[16px] text-[#44403C]">
                      Scegli liberamente cosa condividere. Puoi cambiare idea in ogni momento.
                    </p>

                    <ToggleSwitch
                      id="privacy-discoverable"
                      label="Partecipazione visibile negli incontri di quartiere"
                      description="Se attivo, altre persone possono inviarti una richiesta di conoscenza dopo un'attività condivisa."
                      checked={profile.discoverable}
                      disabled={saving}
                      onChange={(next) =>
                        void savePatch(
                          { discoverable: next },
                          "Preferenza visibilità salvata.",
                        )
                      }
                    />

                    <ToggleSwitch
                      id="privacy-event-lists"
                      label="Mostra il mio nome negli eventi"
                      description="Mostra il tuo nome tra i partecipanti degli eventi a cui ti iscrivi."
                      checked={profile.showInEventLists}
                      disabled={saving}
                      onChange={(next) =>
                        void savePatch(
                          { showInEventLists: next },
                          "Preferenza elenchi eventi salvata.",
                        )
                      }
                    />

                    <ToggleSwitch
                      id="privacy-group-interests"
                      label="Condividi interessi per proposte di gruppo"
                      description="Permette a Vic di proporre attività comuni con i tuoi vicini già connessi."
                      checked={profile.allowGroupPlanningInterests}
                      disabled={saving}
                      onChange={(next) =>
                        void savePatch(
                          { allowGroupPlanningInterests: next },
                          "Consenso interessi di gruppo salvato.",
                        )
                      }
                    />

                    <ToggleSwitch
                      id="privacy-group-availability"
                      label="Condividi fasce orarie per proposte di gruppo"
                      description="Permette di verificare gli orari liberi con le tue conoscenze strette."
                      checked={profile.allowGroupPlanningAvailability}
                      disabled={saving}
                      onChange={(next) =>
                        void savePatch(
                          { allowGroupPlanningAvailability: next },
                          "Consenso fasce orarie salvato.",
                        )
                      }
                    />

                    <ToggleSwitch
                      id="privacy-step-free"
                      label="Richiedi sempre luoghi senza barriere"
                      description="Mostra con priorità e vincola le proposte a spazi pubblici senza barriere."
                      checked={profile.requiresStepFreeAccess}
                      disabled={saving}
                      onChange={(next) =>
                        void savePatch(
                          { requiresStepFreeAccess: next },
                          "Preferenza accessibilità salvata.",
                        )
                      }
                    />

                    {/* Server-Enforced Caregiver Permissions (zero localStorage auth) */}
                    <div className="mt-4 space-y-3 rounded-2xl border-2 border-[#D0C0FA] bg-[#F7F4FF] p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="flex items-center gap-2 text-[19px] font-extrabold text-[#2E1065]">
                          <HeartHandshake className="h-5 w-5" />
                          Autorizzazioni Area Caregiver
                        </h3>
                        <Badge tone="lavender">Gestite dal server</Badge>
                      </div>

                      {grantsState.status === "loading" ? (
                        <p className="text-[16px] text-[#3B0764]">
                          Verifica autorizzazioni sul server...
                        </p>
                      ) : grantsState.status === "unavailable" ? (
                        <div className="flex items-start gap-2.5 rounded-xl border border-[#D0C0FA] bg-white p-3.5 text-[16px] text-[#292524]">
                          <Lock className="mt-0.5 h-5 w-5 shrink-0 text-[#6D28D9]" />
                          <p>
                            Le autorizzazioni Caregiver lato server (
                            <code>/api/users/me/caregiver-grants</code>) sono in attesa di attivazione backend. Per sicurezza, nessun dato protetto viene condiviso tramite memoria locale del browser.
                          </p>
                        </div>
                      ) : grantsState.status === "error" ? (
                        <ErrorBanner
                          message={grantsState.message}
                          onRetry={() => void loadCaregiverGrants()}
                        />
                      ) : !grantsState.grants ? (
                        <p className="rounded-xl bg-white p-3.5 text-[16px] text-[#292524]">
                          Nessun familiare collegato al momento.
                        </p>
                      ) : grantsState.grants.relationshipStatus === "revoked" ? (
                        <p className="rounded-xl bg-white p-3.5 text-[17px] font-bold text-[#7C2D12]">
                          Accesso revocato per {grantsState.grants.caregiverDisplayName}. Nessun dato viene condiviso.
                        </p>
                      ) : (
                        <div className="space-y-2.5">
                          <p className="text-[16px] text-[#3B0764]">
                            Familiare collegato:{" "}
                            <strong>
                              {grantsState.grants.caregiverDisplayName}
                            </strong>{" "}
                            ({grantsState.grants.relationshipLabelIt}). Ogni modifica ha effetto immediato sul server.
                          </p>
                          {CAREGIVER_PERMISSION_SCOPES.map((scope) => (
                            <ToggleSwitch
                              key={scope}
                              id={`cg-grant-${scope}`}
                              label={CAREGIVER_PERMISSION_SCOPE_LABELS_IT[scope]}
                              checked={grantsState.grants!.grants[scope]}
                              disabled={saving}
                              onChange={(v) => void updateServerGrant(scope, v)}
                            />
                          ))}
                          <div className="pt-2">
                            <Button
                              variant="danger"
                              fullWidth
                              disabled={saving}
                              onClick={() => setRevokeConfirmOpen(true)}
                            >
                              Revoca subito accesso Caregiver
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ) : null}
              </div>

              {/* 3. Impostazioni */}
              <div className="overflow-hidden rounded-3xl border border-[#DFDBD0] bg-white">
                <button
                  type="button"
                  aria-expanded={openSection === "impostazioni"}
                  onClick={() =>
                    setOpenSection(
                      openSection === "impostazioni" ? null : "impostazioni",
                    )
                  }
                  className="flex min-h-[68px] w-full items-center justify-between gap-3 px-5 py-4 text-left hover:bg-[#FAF9F6] cursor-pointer"
                >
                  <span className="flex items-center gap-3 text-[20px] font-extrabold text-[#0F172A]">
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#F1EFE9] text-[#292524]">
                      <Settings className="h-6 w-6" />
                    </span>
                    Impostazioni
                  </span>
                  {openSection === "impostazioni" ? (
                    <ChevronDown className="h-6 w-6 text-[#44403C]" />
                  ) : (
                    <ChevronRight className="h-6 w-6 text-[#44403C]" />
                  )}
                </button>

                {openSection === "impostazioni" ? (
                  <div className="space-y-5 border-t border-[#ECE8DE] p-5">
                    <div>
                      <label
                        htmlFor="pref-neighborhood"
                        className="block text-[18px] font-bold text-[#0F172A]"
                      >
                        Il tuo quartiere
                      </label>
                      <select
                        id="pref-neighborhood"
                        disabled={saving}
                        value={profile.neighborhood}
                        onChange={(e) =>
                          void savePatch(
                            { neighborhood: e.target.value as Neighborhood },
                            "Quartiere aggiornato.",
                          )
                        }
                        className="mt-1.5 min-h-[52px] w-full rounded-2xl border-2 border-[#CFCBC0] bg-white px-4 text-[18px]"
                      >
                        {NEIGHBORHOODS.map((n) => (
                          <option key={n} value={n}>
                            {getNeighborhoodLabel(n)}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <p className="text-[18px] font-bold text-[#0F172A]">
                        Preferenza di novità
                      </p>
                      <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                        {NOVELTY_PREFERENCES.map((pref: NoveltyPreference) => (
                          <button
                            key={pref}
                            type="button"
                            disabled={saving}
                            aria-pressed={profile.noveltyPreference === pref}
                            onClick={() =>
                              void savePatch(
                                { noveltyPreference: pref },
                                "Preferenza di novità salvata.",
                              )
                            }
                            className={`min-h-[48px] rounded-2xl border-2 px-3 py-2 text-[16px] font-bold cursor-pointer ${
                              profile.noveltyPreference === pref
                                ? "border-[#1B5E4A] bg-[#E6F6EC] text-[#14532D]"
                                : "border-[#D8D4C9] bg-white text-[#292524]"
                            }`}
                          >
                            {NOVELTY_LABELS_IT[pref]}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <p className="text-[18px] font-bold text-[#0F172A]">
                        Ritmo sociale preferito
                      </p>
                      <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                        {SOCIAL_ACTIVITY_PACES.map(
                          (pace: SocialActivityPace) => (
                            <button
                              key={pace}
                              type="button"
                              disabled={saving}
                              aria-pressed={profile.socialActivityPace === pace}
                              onClick={() =>
                                void savePatch(
                                  { socialActivityPace: pace },
                                  "Ritmo sociale salvato.",
                                )
                              }
                              className={`min-h-[48px] rounded-2xl border-2 px-3 py-2 text-[16px] font-bold cursor-pointer ${
                                profile.socialActivityPace === pace
                                  ? "border-[#1B5E4A] bg-[#E6F6EC] text-[#14532D]"
                                  : "border-[#D8D4C9] bg-white text-[#292524]"
                              }`}
                            >
                              {PACE_LABELS_IT[pace]}
                            </button>
                          ),
                        )}
                      </div>
                    </div>

                    <div>
                      <p className="text-[18px] font-bold text-[#0F172A]">
                        Quando preferisci uscire?
                      </p>
                      <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {DAY_GROUPS.flatMap((dayGroup) =>
                          TIME_SLOTS.map((timeSlot) => {
                            const key = `${dayGroup}_${timeSlot}`;
                            const active = profileData.availabilities.some(
                              (a) =>
                                a.dayGroup === dayGroup &&
                                a.timeSlot === timeSlot,
                            );
                            return (
                              <button
                                key={key}
                                type="button"
                                disabled={saving}
                                aria-pressed={active}
                                onClick={() =>
                                  void toggleAvailability({
                                    dayGroup,
                                    timeSlot,
                                  })
                                }
                                className={`flex min-h-[48px] items-center justify-between rounded-2xl border-2 px-4 py-2 text-[16px] font-bold cursor-pointer ${
                                  active
                                    ? "border-[#1B5E4A] bg-[#E6F6EC] text-[#14532D]"
                                    : "border-[#D8D4C9] bg-white text-[#292524]"
                                }`}
                              >
                                <span>{SLOT_LABELS[key]}</span>
                                {active ? <Check className="h-5 w-5" /> : null}
                              </button>
                            );
                          }),
                        )}
                      </div>
                    </div>

                    <div className="border-t border-[#ECE8DE] pt-4">
                      <Link
                        href="/caregiver"
                        className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#C4B5FD] bg-[#EFEAFE] px-4 py-3 text-[18px] font-extrabold text-[#2E1065] hover:bg-[#E2D8FC]"
                      >
                        <HeartHandshake className="h-6 w-6" />
                        Apri Area Caregiver
                      </Link>
                    </div>
                  </div>
                ) : null}
              </div>

              {/* 4. Aiuto */}
              <div className="overflow-hidden rounded-3xl border border-[#DFDBD0] bg-white">
                <button
                  type="button"
                  aria-expanded={openSection === "aiuto"}
                  onClick={() =>
                    setOpenSection(openSection === "aiuto" ? null : "aiuto")
                  }
                  className="flex min-h-[68px] w-full items-center justify-between gap-3 px-5 py-4 text-left hover:bg-[#FAF9F6] cursor-pointer"
                >
                  <span className="flex items-center gap-3 text-[20px] font-extrabold text-[#0F172A]">
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#FFF4E0] text-[#7C2D12]">
                      <HelpCircle className="h-6 w-6" />
                    </span>
                    Aiuto
                  </span>
                  {openSection === "aiuto" ? (
                    <ChevronDown className="h-6 w-6 text-[#44403C]" />
                  ) : (
                    <ChevronRight className="h-6 w-6 text-[#44403C]" />
                  )}
                </button>

                {openSection === "aiuto" ? (
                  <div className="space-y-3 border-t border-[#ECE8DE] p-5 text-[17px] leading-relaxed text-[#292524]">
                    <p>
                      <strong>Sei sempre tu a decidere:</strong> Vic può suggerirti attività o preparare bozze con i tuoi vicini, ma nessun evento o invito parte senza la tua conferma esplicita.
                    </p>
                    <p>
                      <strong>Privacy protetta:</strong> tutti gli incontri avvengono in luoghi pubblici del quartiere. Il tuo indirizzo di casa e la tua posizione non vengono mai condivisi.
                    </p>
                    <p>
                      <strong>Mappa ed elenco sempre disponibili:</strong> se preferisci non usare la mappa in Scopri, tocca <em>Vista Elenco</em> per leggere ogni attività in modo chiaro e semplice.
                    </p>
                  </div>
                ) : null}
              </div>
            </div>
          </>
        )}
      </div>

      <ConfirmDialog
        open={revokeConfirmOpen}
        title="Revocare subito l'accesso Caregiver?"
        description="Il familiare non potrà più visualizzare alcuna attività o riepilogo. Potrai riattivare la condivisione solo con una nuova autorizzazione."
        confirmLabel="Sì, revoca accesso"
        cancelLabel="Torna indietro"
        confirmVariant="danger"
        busy={saving}
        onConfirm={() => void handleRevokeCaregiver()}
        onCancel={() => setRevokeConfirmOpen(false)}
      />

      {personaModalOpen ? (
        <div
          className="fixed inset-0 z-[1200] flex items-center justify-center bg-black/55 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="profilo-persona-modal-title"
        >
          <div className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-[#DFDBD0] bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="profilo-persona-modal-title"
                  className="text-[22px] font-extrabold text-[#0F172A]"
                >
                  Cambia persona demo
                </h2>
                <p className="mt-1 text-[16px] text-[#44403C]">
                  Scegli un profilo sintetico per provare inviti, conoscenze e preferenze diverse.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPersonaModalOpen(false)}
                aria-label="Chiudi elenco persone"
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#F3F1EA] hover:bg-[#E7E4DA] cursor-pointer"
              >
                <X className="h-6 w-6" />
              </button>
            </div>

            <div className="mt-4 flex flex-col gap-3">
              {demoPersonas.map((p) => {
                const isCurrent = sessionUser?.userId === p.userId;
                return (
                  <button
                    key={p.userId}
                    type="button"
                    onClick={async () => {
                      await switchPersona(p.userId);
                      setPersonaModalOpen(false);
                    }}
                    className={`w-full rounded-2xl border-2 p-4 text-left transition-colors cursor-pointer ${
                      isCurrent
                        ? "border-[#1B5E4A] bg-[#E6F6EC]"
                        : "border-[#E2DED4] bg-white hover:border-[#1B5E4A]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[19px] font-extrabold text-[#0F172A]">
                        {p.displayName}
                      </span>
                      {isCurrent ? <Badge tone="sage">Attivo</Badge> : null}
                    </div>
                    <p className="mt-1 text-[15px] text-[#44403C]">
                      {p.neighborhood ? getNeighborhoodLabel(p.neighborhood) : "Milano"} · {p.ageRange} anni
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : null}
    </SeniorShell>
  );
}
