import { ListPlus, Smartphone } from "lucide-react";
import { useState } from "react";
import { Button, Panel } from "@/components/ui";
import { PRICES } from "@/data/prices";
import { ExportDialog } from "@/features/shopping/ExportDialog";
import { aisleOf, ingredientLabel } from "@/lib/ingredients";
import { formatEuro, plural } from "@/lib/text";
import { useAppStore } from "@/store/useAppStore";
import { toast } from "@/store/useToast";
import type { IngredientKey } from "@/types";
import { shoppingLines, type ShoppingLine } from "./planner";
import { packPrice, type PricingContext } from "./pricing";
import { amountLabel, packLabel, toShoppingItems } from "./shoppingItems";
import styles from "./PlanShoppingList.module.css";

export function PlanShoppingList({
  needs,
  ctx,
}: {
  needs: Map<IngredientKey, number>;
  ctx: PricingContext;
}) {
  const [exporting, setExporting] = useState(false);
  const lines = shoppingLines(needs, ctx).sort(
    (a, b) =>
      aisleOf(ingredientLabel(a.key)).index - aisleOf(ingredientLabel(b.key)).index ||
      ingredientLabel(a.key).localeCompare(ingredientLabel(b.key), "fr"),
  );
  const groups = [
    { status: "buy", title: "À acheter", note: "paquets entiers" },
    { status: "pantry", title: "Placard", note: "épices et condiments, comptés au prorata" },
    { status: "owned", title: "Déjà dans ton frigo", note: "non comptés" },
  ] as const;
  const items = toShoppingItems(lines);

  const addAll = () => {
    const n = useAppStore.getState().addToShopping(items);
    toast(
      n
        ? `${plural(n, "article ajouté", "articles ajoutés")} à ta liste`
        : "Déjà sur ta liste, quantités mises à jour",
    );
  };

  return (
    <Panel
      title="Courses pour ce menu"
      padded={false}
      actions={
        <>
          <Button size="sm" icon={<Smartphone />} onClick={() => setExporting(true)}>
            Sur mon téléphone
          </Button>
          <Button size="sm" variant="primary" icon={<ListPlus />} onClick={addAll}>
            Ajouter à ma liste
          </Button>
        </>
      }
    >
      <table className={styles.table}>
        {groups.map(({ status, title, note }) => {
          const rows = lines.filter((l) => l.status === status);
          if (!rows.length) return null;
          return (
            <tbody key={status}>
              <tr className={styles.group}>
                <th colSpan={2} scope="colgroup">
                  {title} <span>· {note}</span>
                </th>
              </tr>
              {rows.map((line) => (
                <tr key={line.key} className={status === "owned" ? styles.muted : undefined}>
                  <td>
                    <strong>{ingredientLabel(line.key)}</strong>
                    <small>
                      {status === "buy" && `${packLabel(line)} · `}il en faut {amountLabel(line)}
                    </small>
                  </td>
                  <td className={styles.price}>
                    {status === "owned" ? (
                      <span className={styles.owned}>Au frigo</span>
                    ) : (
                      <PriceCell line={line} ctx={ctx} />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          );
        })}
      </table>
      <ExportDialog open={exporting} onClose={() => setExporting(false)} items={items} />
    </Panel>
  );
}

/** Prix cliquable : on peut saisir le prix du paquet dans son magasin. */
function PriceCell({ line, ctx }: { line: ShoppingLine; ctx: PricingContext }) {
  const [editing, setEditing] = useState(false);
  const setPriceOverride = useAppStore((s) => s.setPriceOverride);
  const custom = line.key in ctx.overrides;
  const pack = packPrice(line.key, ctx.overrides);

  if (editing) {
    return (
      <form
        className={styles.edit}
        onSubmit={(e) => {
          e.preventDefault();
          const value = parseFloat(
            String(new FormData(e.currentTarget).get("price")).replace(",", "."),
          );
          if (value >= 0) setPriceOverride(line.key, value);
          setEditing(false);
        }}
      >
        <label className="visually-hidden" htmlFor={`price-${line.key}`}>
          Prix du paquet ({PRICES[line.key]!.packLabel})
        </label>
        <input
          id={`price-${line.key}`}
          name="price"
          defaultValue={String(pack).replace(".", ",")}
          inputMode="decimal"
          autoFocus
          className="mono"
          onBlur={(e) => e.currentTarget.form?.requestSubmit()}
        />
        <span>€ / paquet</span>
        {custom && (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              setPriceOverride(line.key, null);
              setEditing(false);
            }}
          >
            Réinitialiser
          </button>
        )}
      </form>
    );
  }
  return (
    <button
      type="button"
      className={`${styles.priceButton} mono ${custom ? styles.custom : ""}`}
      title={`Paquet : ${formatEuro(pack)}${custom ? " (ton prix)" : " (prix moyen)"}. Cliquer pour modifier.`}
      onClick={() => setEditing(true)}
    >
      {formatEuro(line.cost)}
    </button>
  );
}
