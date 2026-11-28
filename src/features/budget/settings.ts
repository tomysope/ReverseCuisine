export type MealTime = "lunch" | "dinner";

export interface PlannerSettings {
  budget: number;
  people: number;
  days: number;
  meals: "lunch" | "dinner" | "both";
  /** Une recette couvre deux repas consécutifs (les restes). */
  batchCooking: boolean;
  quickOnly: boolean;
  includeLightMeals: boolean;
  useFridge: boolean;
}

export const DEFAULT_SETTINGS: PlannerSettings = {
  budget: 30,
  people: 1,
  days: 7,
  meals: "dinner",
  batchCooking: false,
  quickOnly: false,
  includeLightMeals: true,
  useFridge: true,
};
