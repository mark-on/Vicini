"use client";

import { useCallback, useEffect, useState } from "react";
import type { CaregiverSummaryDTO } from "@/lib/caregiver-types";
import { viciniApi, ViciniApiError } from "@/lib/api-client";
import { buildDemoCaregiverSummary } from "@/mocks/demo-data";

export type CaregiverLoadState =
  | { status: "loading" }
  | {
      status: "available";
      summary: CaregiverSummaryDTO;
      isSyntheticPreview: boolean;
    }
  | { status: "unauthenticated"; message: string }
  | { status: "revoked"; message: string }
  | { status: "unavailable"; message: string }
  | { status: "error"; message: string };

export function useCaregiverSummary(seniorId = "usr_maria") {
  const [state, setState] = useState<CaregiverLoadState>({ status: "loading" });

  const load = useCallback(async () => {
    setState({ status: "loading" });
    try {
      const res = await viciniApi.getCaregiverSummary(seniorId);
      setState({
        status: "available",
        summary: res.data,
        isSyntheticPreview: res.isDemoFallback,
      });
    } catch (err) {
      if (err instanceof ViciniApiError) {
        if (err.code === "UNAUTHENTICATED" || err.status === 401) {
          setState({ status: "unauthenticated", message: err.message });
          return;
        }
        if (
          err.code === "CAREGIVER_PERMISSION_REVOKED" ||
          err.code === "FORBIDDEN_ROLE" ||
          err.code === "FORBIDDEN_OWNERSHIP" ||
          err.status === 403
        ) {
          setState({ status: "revoked", message: err.message });
          return;
        }
        if (err.code === "ENDPOINT_UNAVAILABLE" || err.status === 404) {
          setState({ status: "unavailable", message: err.message });
          return;
        }
        setState({ status: "error", message: err.message });
        return;
      }
      setState({
        status: "error",
        message: "Impossibile contattare il servizio Caregiver in questo momento.",
      });
    }
  }, [seniorId]);

  const openSyntheticPreview = useCallback(() => {
    setState((prev) => {
      if (prev.status !== "unavailable") return prev;
      return {
        status: "available",
        summary: buildDemoCaregiverSummary(),
        isSyntheticPreview: true,
      };
    });
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  return { state, reload: load, openSyntheticPreview };
}
