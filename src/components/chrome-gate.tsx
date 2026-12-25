"use client";

import { usePathname } from "next/navigation";

/** Routes of the signed-in workspace: they bring their own sidebar, so the site header/footer stay out. */
const APP_ROUTES = ["/dashboard", "/clients", "/pipeline", "/proposals", "/contracts", "/invoices", "/tasks", "/settings", "/plan", "/admin"];

export function isWorkspacePath(path: string) {
  // The full-screen designers keep the slim site header (their toolbar sits under it).
  if (path.endsWith("/design")) return false;
  return APP_ROUTES.some((r) => path === r || path.startsWith(`${r}/`));
}

/** Renders its children everywhere except inside the workspace. */
export function ChromeGate({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  return isWorkspacePath(path) ? null : children;
}
