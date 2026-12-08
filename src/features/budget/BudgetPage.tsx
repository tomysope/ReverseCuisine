import { RefreshCw, Sparkles } from "lucide-react";
import { useState } from "react";
import { EmptyState, IconButton } from "@/components/ui";
import { EquipmentPanel } from "@/features/recipes/EquipmentPanel";
import { RecipeDialog } from "@/features/recipes/RecipeDialog";
import { RecipeThumb } from "@/features/recipes/RecipeThumb";
import { formatEuro, plural } from "@/lib/text";
import { useAppStore } from "@/store/useAppStore";
import type { Recipe } from "@/types";
import { mealSlots } from "./planner";
import { PlannerForm } from "./PlannerForm";
import { PlanShoppingList } from "./PlanShoppingList";
import { consumedCost } from "./pricing";
import { usePlanner } from "./usePlanner";
import styles from "./BudgetPage.module.css";

const DAYS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];

export function BudgetPage() {
  const { settings, plan, sessions, ctx, needs, total, update, regenerate, swap } = usePlanner();
  const fridgeCount = useAppStore((s) => s.fridge.length);
  const [opened, setOpened] = useState<{ recipe: Recipe; servings: number; cost: number } | null>(
    null,
  );

  const meals = mealSlots(settings).length;
  const over = total > settings.budget + 1e-9;
  const pct = Math.min(100, (total / settings.budget) * 100);

  // Repas regroupés par jour ; un repas « restes » pointe vers la session qui l'a cuisiné.
  const days = new Map<number, { session: number; time: string; leftover: boolean }[]>();
  sessions.forEach((s, i) =>
    s.slots.forEach((slot, j) => {
      if (!days.has(slot.day)) days.set(slot.day, []);
      days
        .get(slot.day)!
        .push({ session: i, time: slot.time === "lunch" ? "Midi" : "Soir", leftover: j > 0 });
    }),
  );

  return (
    <div className={`container ${styles.layout}`}>
      <aside className={styles.side}>
        <PlannerForm
          settings={settings}
          fridgeCount={fridgeCount}
          onChange={update}
          onShuffle={() => regenerate()}
        />
        <EquipmentPanel />
        <p className={styles.footnote}>
          Sel, poivre, huile et eau sont supposés au placard. Les prix sont des moyennes indicatives
          : clique sur un prix pour mettre celui de ton magasin.
        </p>
      </aside>

      <div className={styles.main}>
        <header>
          <h1>Menu petit budget</h1>
          <p className={styles.summary}>
            {plural(meals, "repas", "repas")} · {plural(settings.people, "personne", "personnes")}
            {plan.length > 0 &&
              ` · ${plural(new Set(plan.map((r) => r.id)).size, "recette", "recettes")}`}
          </p>
        </header>

        {!plan.length ? (
          <EmptyState icon={<Sparkles />} title="Aucune recette possible">
            Désactive « Recettes rapides », active « Soupes et salades » ou vérifie ton équipement
            pour élargir le choix.
          </EmptyState>
        ) : (
          <>
            <section className={styles.gauge} aria-live="polite">
              <div className={styles.gaugeTop}>
                <div>
                  <span className="eyebrow">Courses estimées</span>
                  <p className={styles.amount}>
                    <span className={`${styles.total} ${over ? styles.over : ""}`}>
                      {formatEuro(total)}
                    </span>
                    <span className={styles.of}>/ {formatEuro(settings.budget)}</span>
                  </p>
                </div>
                <div className={styles.perMeal}>
                  <span className="eyebrow">Par repas et par personne</span>
                  <p className={styles.perMealValue}>
                    {formatEuro(total / (meals * settings.people))}
                  </p>
                </div>
              </div>
              <div className={`${styles.bar} ${over ? styles.barOver : ""}`}>
                <span style={{ width: `${pct}%` }} />
              </div>
              <p className={styles.message}>
                {over
                  ? `Le menu le moins cher trouvé dépasse de ${formatEuro(total - settings.budget)}. Essaie « Cuisiner en double », moins de repas ou un budget un peu plus élevé.`
                  : `Ça rentre, il reste ${formatEuro(settings.budget - total)} pour le pain, les fruits ou le petit-déjeuner.`}
              </p>
            </section>

            <section className={styles.week} aria-label="Menu de la semaine">
              {[...days].map(([day, slots]) => (
                <div key={day} className={styles.day}>
                  <h2 className="eyebrow">{DAYS[day]}</h2>
                  {slots.map(({ session, time, leftover }) => {
                    const recipe = plan[session]!;
                    const servings = sessions[session]!.servings;
                    const cost = consumedCost(recipe, servings, ctx);
                    return (
                      <article
                        key={time}
                        className={`${styles.meal} ${leftover ? styles.leftover : ""}`}
                      >
                        <button
                          type="button"
                          className={styles.mealMain}
                          onClick={() => setOpened({ recipe, servings, cost })}
                        >
                          <RecipeThumb recipe={recipe} size="sm" />
                          <span className={styles.mealText}>
                            <small>
                              {settings.meals === "both" && `${time} · `}
                              {leftover ? "Restes" : `${recipe.minutes} min`}
                            </small>
                            <strong>{recipe.name}</strong>
                            <small className={styles.cost}>
                              {formatEuro(cost / servings)} / pers.
                            </small>
                          </span>
                        </button>
                        {!leftover && (
                          <IconButton
                            label={`Changer ${recipe.name}`}
                            onClick={() => swap(session)}
                          >
                            <RefreshCw />
                          </IconButton>
                        )}
                      </article>
                    );
                  })}
                </div>
              ))}
            </section>

            <PlanShoppingList needs={needs} ctx={ctx} />
          </>
        )}
      </div>

      <RecipeDialog
        recipe={opened?.recipe ?? null}
        servings={opened?.servings}
        extra={opened ? `≈ ${formatEuro(opened.cost)} au total` : undefined}
        onClose={() => setOpened(null)}
      />
    </div>
  );
}
