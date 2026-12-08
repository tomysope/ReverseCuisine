import { useCallback, useEffect, useMemo } from "react";
import { canCook } from "@/features/recipes/equipment";
import { useCatalog } from "@/features/recipes/useCatalog";
import { selectOwnedKeys, useAppStore } from "@/store/useAppStore";
import type { IngredientKey, Recipe } from "@/types";
import {
  cookingSessions,
  generatePlan,
  planNeeds,
  swapMeal,
  type PlannerSettings,
} from "./planner";
import { totalCost, type PricingContext } from "./pricing";

/** État du menu de la semaine + actions (régénérer, changer un repas, modifier les réglages). */
export function usePlanner() {
  const settings = useAppStore((s) => s.planner);
  const planIds = useAppStore((s) => s.planIds);
  const fridge = useAppStore((s) => s.fridge);
  const overrides = useAppStore((s) => s.priceOverrides);
  const equipment = useAppStore((s) => s.equipment);
  const { setPlanner, setPlan } = useAppStore.getState();

  const ctx: PricingContext = useMemo(
    () => ({
      owned: settings.useFridge ? selectOwnedKeys(fridge) : new Set<IngredientKey>(),
      overrides,
    }),
    [settings.useFridge, fridge, overrides],
  );
  // Recettes faisables avec l'équipement possédé
  const all = useCatalog();
  const byId = useMemo(() => new Map(all.map((r) => [r.id, r])), [all]);
  const catalog = useMemo(() => all.filter((r) => canCook(r, equipment)), [all, equipment]);
  const sessions = useMemo(() => cookingSessions(settings), [settings]);
  const plan = useMemo(
    () => planIds.map((id) => byId.get(id)).filter((r): r is Recipe => !!r),
    [planIds, byId],
  );

  const regenerate = useCallback(
    (next: PlannerSettings = useAppStore.getState().planner) => {
      setPlan(generatePlan(catalog, next, ctx).map((r) => r.id));
    },
    [catalog, ctx, setPlan],
  );

  // Premier affichage, ou menu sauvegardé devenu incohérent (réglages, équipement) : on (re)génère.
  const valid =
    plan.length === sessions.length &&
    plan.length === planIds.length &&
    plan.every((r) => canCook(r, equipment));
  useEffect(() => {
    if (!valid) regenerate();
  }, [valid, regenerate]);

  const update = useCallback(
    (patch: Partial<PlannerSettings>) => {
      setPlanner(patch);
      regenerate({ ...useAppStore.getState().planner });
    },
    [setPlanner, regenerate],
  );

  const swap = (index: number) =>
    setPlan(swapMeal(plan, index, catalog, settings, ctx).map((r) => r.id));

  const needs = useMemo(
    () => (valid ? planNeeds(plan, sessions) : new Map<IngredientKey, number>()),
    [valid, plan, sessions],
  );
  const total = useMemo(() => totalCost(needs, ctx), [needs, ctx]);

  return {
    settings,
    plan: valid ? plan : [],
    sessions,
    ctx,
    needs,
    total,
    update,
    regenerate,
    swap,
  };
}
