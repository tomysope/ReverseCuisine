import { Minus, Moon, Plus, Shuffle, Sun, SunMoon } from "lucide-react";
import { useEffect, useState } from "react";
import { Button, Panel, Segmented, Switch } from "@/components/ui";
import { plural } from "@/lib/text";
import type { PlannerSettings } from "./planner";
import styles from "./PlannerForm.module.css";

const PRESETS = [20, 30, 40, 50];

interface PlannerFormProps {
  settings: PlannerSettings;
  fridgeCount: number;
  onChange: (patch: Partial<PlannerSettings>) => void;
  onShuffle: () => void;
}

/** Champ du budget : le menu est recalculé une fois la saisie terminée, pas à chaque touche. */
function BudgetInput({ value, onCommit }: { value: number; onCommit: (v: number) => void }) {
  const [text, setText] = useState(String(value));
  useEffect(() => {
    const parsed = parseFloat(text.replace(",", "."));
    if (!(parsed >= 5) || parsed === value) return;
    const t = setTimeout(() => onCommit(parsed), 450);
    return () => clearTimeout(t);
  }, [text, value, onCommit]);
  return (
    <input
      id="budget"
      inputMode="decimal"
      value={text}
      onChange={(e) => setText(e.target.value)}
      className="mono"
    />
  );
}

export function PlannerForm({ settings, fridgeCount, onChange, onShuffle }: PlannerFormProps) {
  return (
    <Panel title="Ma semaine">
      <div className={styles.field}>
        <label htmlFor="budget" className="eyebrow">
          Budget courses
        </label>
        <div className={styles.money}>
          <BudgetInput
            key={settings.budget}
            value={settings.budget}
            onCommit={(budget) => onChange({ budget })}
          />
          <span>€</span>
        </div>
        <div className={styles.presets}>
          {PRESETS.map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={settings.budget === v}
              onClick={() => onChange({ budget: v })}
            >
              {v} €
            </button>
          ))}
        </div>
      </div>

      <div className={styles.field}>
        <span className="eyebrow">Repas</span>
        <Segmented
          stretch
          label="Repas à prévoir"
          value={settings.meals}
          onChange={(meals) => onChange({ meals })}
          options={[
            {
              value: "lunch",
              label: (
                <>
                  <Sun aria-hidden="true" /> Midi
                </>
              ),
            },
            {
              value: "dinner",
              label: (
                <>
                  <Moon aria-hidden="true" /> Soir
                </>
              ),
            },
            {
              value: "both",
              label: (
                <>
                  <SunMoon aria-hidden="true" /> Les deux
                </>
              ),
            },
          ]}
        />
      </div>

      <div className={`${styles.field} ${styles.row}`}>
        <div>
          <span className="eyebrow">Personnes</span>
          <div className={styles.stepper}>
            <button
              type="button"
              aria-label="Une personne de moins"
              disabled={settings.people <= 1}
              onClick={() => onChange({ people: settings.people - 1 })}
            >
              <Minus />
            </button>
            <output className="mono" aria-live="polite">
              {settings.people}
            </output>
            <button
              type="button"
              aria-label="Une personne de plus"
              disabled={settings.people >= 8}
              onClick={() => onChange({ people: settings.people + 1 })}
            >
              <Plus />
            </button>
          </div>
        </div>
        <div>
          <span className="eyebrow">Jours</span>
          <Segmented
            label="Nombre de jours"
            value={settings.days}
            onChange={(days) => onChange({ days })}
            options={[3, 5, 7].map((d) => ({ value: d, label: d }))}
          />
        </div>
      </div>

      <div className={styles.switches}>
        <Switch
          checked={settings.batchCooking}
          onChange={(batchCooking) => onChange({ batchCooking })}
          label="Cuisiner en double"
          hint="Les restes font le repas suivant"
        />
        <Switch
          checked={settings.useFridge}
          onChange={(useFridge) => onChange({ useFridge })}
          label="Utiliser mon frigo"
          hint={
            fridgeCount
              ? `${plural(fridgeCount, "ingrédient", "ingrédients")} non comptés`
              : "Ton frigo est vide"
          }
        />
        <Switch
          checked={settings.quickOnly}
          onChange={(quickOnly) => onChange({ quickOnly })}
          label="Recettes rapides"
          hint="30 minutes maximum"
        />
        <Switch
          checked={settings.includeLightMeals}
          onChange={(includeLightMeals) => onChange({ includeLightMeals })}
          label="Soupes et salades"
          hint="Comme repas légers"
        />
      </div>

      <Button block icon={<Shuffle />} onClick={onShuffle} className={styles.shuffle}>
        Proposer un autre menu
      </Button>
    </Panel>
  );
}
