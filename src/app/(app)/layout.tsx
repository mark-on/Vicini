import React from "react";
import "./app.css";
import { AppProvider } from "@/components/layout/AppContext";

export default function AppGroupLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AppProvider>{children}</AppProvider>;
}
