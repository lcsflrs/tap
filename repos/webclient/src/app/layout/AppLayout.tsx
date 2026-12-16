import type { ReactNode } from "react";
import { ROUTES, type RouteId } from "@/app/routing/use-hash-route";
import "./app-layout.css";

type NavItem = {
  id: RouteId;
  label: string;
  href: string;
};

const NAV: NavItem[] = [
  { id: "cadastrar", label: "Cadastrar Pedido", href: ROUTES.cadastrar },
  { id: "monitor", label: "Monitoramento", href: ROUTES.monitor },
];

type AppLayoutProps = {
  current: RouteId;
  children: ReactNode;
};

export function AppLayout({ current, children }: AppLayoutProps) {
  return (
    <div className="app-shell">
      {/* <nav className="app-nav hidden" aria-label="Navegação principal">
        <span className="app-nav-brand hidden">tap-eda</span>
        <div className="app-nav-tabs ">
          {NAV.map((item) => (
            <a
              key={item.id}
              href={item.href}
              className={
                "app-nav-tab" +
                (current === item.id ? " app-nav-tab--active" : "")
              }
              aria-current={current === item.id ? "page" : undefined}
            >
              {item.label}
            </a>
          ))}
        </div>
      </nav> */}
      <main className="app-main">{children}</main>
    </div>
  );
}
