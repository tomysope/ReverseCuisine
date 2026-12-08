import { ChevronDown, Flame, Plus, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button, Panel, Switch } from "@/components/ui";
import { AISLES, INGREDIENTS } from "@/data/ingredients";
import { INGREDIENT_SUGGESTIONS as SUGGESTIONS, resolveIngredient } from "@/lib/ingredients";
import { plural } from "@/lib/text";
import { EquipmentPanel } from "@/features/recipes/EquipmentPanel";
import { selectOwnedKeys, useAppStore } from "@/store/useAppStore";
import { toast } from "@/store/useToast";
import type { IngredientKey } from "@/types";
import styles from "./FridgePanel.module.css";

export function FridgePanel() {
  const { fridge, urgent, hasBasics, onlineRecipes } = useAppStore();
  const { addToFridge, removeFromFridge, toggleUrgent, restoreFridge, setPreference } =
    useAppStore.getState();
  const [text, setText] = useState("");
  const [openAisle, setOpenAisle] = useState<string | null>(AISLES[0]!.id);
  const owned = selectOwnedKeys(fridge);

  const remove = (pred: (item: string) => boolean, message: string) => {
    const before = { fridge, urgent };
    removeFromFridge(pred);
    toast(message, () => restoreFridge(before.fridge, before.urgent));
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const added = addToFridge(text.split(/[,;\n]+/));
    setText("");
    const unknown = added.filter((a) => !resolveIngredient(a));
    if (unknown.length) toast(`« ${unknown[0]} » n'est pas reconnu, il sera ignoré`);
  };

  const pick = (key: IngredientKey) => {
    if (owned.has(key))
      remove(
        (f) => resolveIngredient(f) === key,
        `${INGREDIENTS[key as keyof typeof INGREDIENTS].label} retiré`,
      );
    else addToFridge([INGREDIENTS[key as keyof typeof INGREDIENTS].label]);
  };

  return (
    <div className={styles.stack}>
      <Panel
        title={
          <>
            Mon frigo <span className={styles.count}>{fridge.length || ""}</span>
          </>
        }
        actions={
          fridge.length > 0 && (
            <Button variant="ghost" size="sm" onClick={() => remove(() => true, "Frigo vidé")}>
              Tout vider
            </Button>
          )
        }
      >
        <form className={styles.add} onSubmit={submit}>
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            list="ingredient-suggestions"
            placeholder="Œufs, gruyère, tomates…"
            aria-label="Ingrédient à ajouter"
          />
          <Button type="submit" variant="primary" icon={<Plus />} disabled={!text.trim()}>
            Ajouter
          </Button>
        </form>
        <datalist id="ingredient-suggestions">
          {SUGGESTIONS.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>

        {fridge.length ? (
          <>
            <ul className={styles.chips}>
              {fridge.map((item) => {
                const known = !!resolveIngredient(item);
                const isUrgent = urgent.includes(item);
                return (
                  <li
                    key={item}
                    className={`${styles.chip} ${!known ? styles.unknown : ""} ${isUrgent ? styles.urgent : ""}`}
                  >
                    <button
                      type="button"
                      disabled={!known}
                      aria-pressed={isUrgent}
                      title={
                        known
                          ? isUrgent
                            ? "Retirer « à finir vite »"
                            : "Marquer « à finir vite »"
                          : "Ingrédient non reconnu"
                      }
                      onClick={() => toggleUrgent(item)}
                    >
                      {isUrgent && <Flame aria-hidden="true" />}
                      {item}
                    </button>
                    <button
                      type="button"
                      className={styles.remove}
                      aria-label={`Retirer ${item}`}
                      onClick={() => remove((f) => f === item, `${item} retiré`)}
                    >
                      <X />
                    </button>
                  </li>
                );
              })}
            </ul>
            <p className={styles.tip}>
              Touche un ingrédient pour le marquer <strong>à finir vite</strong> : ses recettes
              passent en premier.
            </p>
          </>
        ) : (
          <p className={styles.empty}>
            Ton frigo est vide. Tape un ingrédient ou choisis-en dans les rayons ci-dessous.
          </p>
        )}
      </Panel>

      <Panel title="Préférences">
        <Switch
          checked={hasBasics}
          onChange={(v) => setPreference({ hasBasics: v })}
          label="J'ai sel, poivre, huile et eau"
        />
        <Switch
          checked={onlineRecipes}
          onChange={(v) => setPreference({ onlineRecipes: v })}
          label="Recettes du monde"
          hint="En ligne via TheMealDB, en anglais"
        />
      </Panel>

      <EquipmentPanel />

      <Panel title="Ajouter par rayon" padded={false}>
        <div className={styles.aisles}>
          {AISLES.map((aisle) => {
            const n = aisle.keys.filter((k) => owned.has(k)).length;
            const open = openAisle === aisle.id;
            return (
              <div key={aisle.id} className={styles.aisle}>
                <button
                  type="button"
                  className={styles.aisleHead}
                  aria-expanded={open}
                  onClick={() => setOpenAisle(open ? null : aisle.id)}
                >
                  <span>{aisle.name}</span>
                  <span className={styles.aisleCount}>
                    {n ? plural(n, "choisi", "choisis") : aisle.keys.length}
                  </span>
                  <ChevronDown aria-hidden="true" />
                </button>
                {open && (
                  <div className={styles.picks}>
                    {aisle.keys.map((k) => (
                      <button
                        key={k}
                        type="button"
                        aria-pressed={owned.has(k)}
                        className={styles.pick}
                        onClick={() => pick(k)}
                      >
                        {INGREDIENTS[k as keyof typeof INGREDIENTS].label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </Panel>
    </div>
  );
}
