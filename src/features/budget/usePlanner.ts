import { useCallback, useEffect, useMemo } from "react";
import { CATALOG } from "@/data/catalog";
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

const byId = new Map(CATALOG.map((r) => [r.id, r]));

/** État du menu de la semaine + actions (régénérer, changer un repas, modifier les réglages). */
export function usePlanner() {
  const settings = useAppStore((s) => s.planner);
  const planIds = useAppStore((s) => s.planIds);
  const fridge = useAppStore((s) => s.fridge);
  const overrides = useAppStore((s) => s.priceOverrides);
  const { setPlanner, setPlan } = useAppStore.getState();

  const ctx: PricingContext = useMemo(
    () => ({
      owned: settings.useFridge ? selectOwnedKeys(fridge) : new Set<IngredientKey>(),
      overrides,
    }),
    [settings.useFridge, fridge, overrides],
  );
  const sessions = useMemo(() => cookingSessions(settings), [settings]);
  const plan = useMemo(
    () => planIds.map((id) => byId.get(id)).filter((r): r is Recipe => !!r),
    [planIds],
  );

  const regenerate = useCallback(
    (next: PlannerSettings = useAppStore.getState().planner) => {
      setPlan(generatePlan(CATALOG, next, ctx).map((r) => r.id));
    },
    [ctx, setPlan],
  );

  // Premier affichage, ou menu sauvegardé devenu incohérent : on (re)génère.
  const valid = plan.length === sessions.length && plan.length === planIds.length;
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
    setPlan(swapMeal(plan, index, CATALOG, settings, ctx).map((r) => r.id));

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
