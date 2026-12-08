import { BookOpen, Home, ListChecks, Refrigerator, Wallet } from "lucide-react";
import { Suspense, useEffect } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { Toaster } from "@/components/ui";
import { useAppStore } from "@/store/useAppStore";
import { Logo } from "./Logo";
import styles from "./AppShell.module.css";

const NAV = [
  { to: "/", label: "Accueil", icon: Home, end: true },
  { to: "/frigo", label: "Frigo", icon: Refrigerator },
  { to: "/menu", label: "Menu budget", icon: Wallet },
  { to: "/recettes", label: "Recettes", icon: BookOpen },
  { to: "/liste", label: "Courses", icon: ListChecks },
];

export function AppShell() {
  const left = useAppStore((s) => s.shopping.filter((i) => !i.done).length);
  const { pathname } = useLocation();
  // Accolades obligatoires : dans les navigateurs récents scrollTo() renvoie une Promise,
  // que React prendrait pour une fonction de nettoyage.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  const links = (variant: "top" | "tab") =>
    NAV.map(({ to, label, icon: Icon, end }) => (
      <NavLink key={to} to={to} end={end} className={styles[variant]}>
        <Icon aria-hidden="true" />
        <span>{label}</span>
        {to === "/liste" && left > 0 && <span className={styles.count}>{left}</span>}
      </NavLink>
    ));

  return (
    <>
      <a href="#main" className="visually-hidden">
        Aller au contenu
      </a>
      <header className={styles.header}>
        <div className={`container ${styles.headerInner}`}>
          <NavLink to="/" className={styles.brand} aria-label="ReverseCuisine, accueil">
            <Logo />
            <span>ReverseCuisine</span>
          </NavLink>
          <nav className={styles.topNav} aria-label="Navigation principale">
            {links("top")}
          </nav>
        </div>
      </header>
      <main id="main" className={styles.main}>
        <Suspense fallback={<div className={styles.loading} aria-label="Chargement" />}>
          <Outlet />
        </Suspense>
      </main>
      <nav className={styles.tabBar} aria-label="Navigation">
        {links("tab")}
      </nav>
      <Toaster />
    </>
  );
}
