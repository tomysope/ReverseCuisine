import { ArrowRight, ListChecks, Refrigerator, Wallet, type LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { ButtonLink } from "@/components/ui";
import { plural } from "@/lib/text";
import { useAppStore } from "@/store/useAppStore";
import styles from "./HomePage.module.css";

interface Feature {
  to: string;
  icon: LucideIcon;
  title: string;
  text: string;
  stat?: string;
}

export function HomePage() {
  const fridge = useAppStore((s) => s.fridge.length);
  const left = useAppStore((s) => s.shopping.filter((i) => !i.done).length);
  const plan = useAppStore((s) => s.planIds);
  const budget = useAppStore((s) => s.planner.budget);

  const features: Feature[] = [
    {
      to: "/frigo",
      icon: Refrigerator,
      title: "Cuisiner avec mon frigo",
      text: "Indique ce que tu as, on te propose des recettes. Les ingrédients à finir vite passent en premier.",
      stat: fridge ? `${plural(fridge, "ingrédient", "ingrédients")} au frigo` : undefined,
    },
    {
      to: "/menu",
      icon: Wallet,
      title: "Menu petit budget",
      text: "Un budget pour la semaine, midi, soir ou les deux : on compose un menu simple qui tient dedans.",
      stat: plan.length ? `Menu en cours · ${budget} € / semaine` : undefined,
    },
    {
      to: "/liste",
      icon: ListChecks,
      title: "Liste de courses",
      text: "Rangée par rayon, à cocher en magasin. Envoie-la sur ton téléphone avec un QR code.",
      stat: left ? `${plural(left, "article", "articles")} à acheter` : undefined,
    },
  ];

  return (
    <div className="container">
      <section className={styles.hero}>
        <p className="eyebrow">Gratuit · sans compte · données dans ton navigateur</p>
        <h1>Cuisine avec ce que tu as, mange bien avec ce que tu dépenses.</h1>
        <p className={styles.lead}>
          ReverseCuisine part de ton frigo et de ton budget pour te dire quoi cuisiner, et prépare
          la liste de courses qui va avec.
        </p>
        <div className={styles.ctas}>
          <ButtonLink to="/frigo" variant="primary" size="lg" icon={<Refrigerator />}>
            Ouvrir mon frigo
          </ButtonLink>
          <ButtonLink to="/menu" size="lg" icon={<Wallet />}>
            Faire mon menu de la semaine
          </ButtonLink>
        </div>
      </section>

      <section className={styles.grid} aria-label="Fonctionnalités">
        {features.map(({ to, icon: Icon, title, text, stat }) => (
          <Link key={to} to={to} className={styles.card}>
            <span className={styles.icon}>
              <Icon aria-hidden="true" />
            </span>
            <h2>{title}</h2>
            <p>{text}</p>
            <span className={styles.footer}>
              <span className={styles.stat}>{stat}</span>
              <ArrowRight className={styles.arrow} aria-hidden="true" />
            </span>
          </Link>
        ))}
      </section>

      <footer className={styles.legal}>
        Tes données restent dans ton navigateur. Recettes du monde : TheMealDB · Traduction :
        MyMemory.
      </footer>
    </div>
  );
}
