"use client";

import React from "react";
import { SeniorShell } from "@/components/layout/SeniorShell";
import { VicAssistantView } from "@/components/organizer/VicAssistantView";

export default function VicPage() {
  return (
    <SeniorShell fullHeight>
      <VicAssistantView />
    </SeniorShell>
  );
}
