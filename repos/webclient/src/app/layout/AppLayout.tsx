import type { ReactNode } from "react";
import type { RouteId } from "@/app/routing/use-hash-route";
import "./app-layout.css";

type AppLayoutProps = {
  current: RouteId;
  children: ReactNode;
};

export function AppLayout({ children }: AppLayoutProps) {
  return (
    <div className="app-shell">
      <main className="app-main">{children}</main>
    </div>
  );
}
