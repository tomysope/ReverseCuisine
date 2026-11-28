import { Check, ListChecks, Plus, Refrigerator, Smartphone, Wallet, X } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { Button, ButtonLink, EmptyState } from "@/components/ui";
import { groupByAisle, INGREDIENT_SUGGESTIONS as SUGGESTIONS } from "@/lib/ingredients";
import { plural, uid } from "@/lib/text";
import { useAppStore } from "@/store/useAppStore";
import { toast } from "@/store/useToast";
import { ExportDialog } from "./ExportDialog";
import { decodeList } from "./share";
import styles from "./ShoppingListPage.module.css";

export function ShoppingListPage() {
  const shopping = useAppStore((s) => s.shopping);
  const { addToShopping, toggleShopping, removeShopping, setShopping, moveDoneToFridge } =
    useAppStore.getState();
  const [params, setParams] = useSearchParams();
  const [text, setText] = useState("");
  const [exporting, setExporting] = useState(false);

  // Liste reçue par QR code / lien : elle remplace celle de cet appareil (annulable).
  const incoming = params.get("l");
  useEffect(() => {
    if (!incoming) return;
    try {
      const items = decodeList(incoming);
      const before = useAppStore.getState().shopping;
      setShopping(items.map((i) => ({ ...i, id: uid(), done: false })));
      toast(
        `Liste reçue : ${plural(items.length, "article", "articles")}`,
        before.length ? () => setShopping(before) : undefined,
      );
    } catch {
      toast("Ce lien de liste est illisible");
    }
    setParams({}, { replace: true });
  }, [incoming, setParams, setShopping]);

  const left = shopping.filter((i) => !i.done);
  const done = shopping.length - left.length;
  const groups = groupByAisle(shopping, (i) => i.name);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    addToShopping(
      text
        .split(/[,;\n]+/)
        .map((name) => ({ name: name.trim() }))
        .filter((i) => i.name),
    );
    setText("");
  };

  const withUndo = (message: string, change: () => void) => {
    const before = useAppStore.getState().shopping;
    change();
    toast(message, () => setShopping(before));
  };

  return (
    <div className={`container ${styles.page}`}>
      <header className={styles.head}>
        <div>
          <h1>Liste de courses</h1>
          <p className={styles.summary}>
            {shopping.length
              ? `${plural(left.length, "article à acheter", "articles à acheter")}${done ? ` · ${done} dans le panier` : ""}`
              : "Rangée par rayon, à cocher en magasin."}
          </p>
        </div>
        <Button icon={<Smartphone />} onClick={() => setExporting(true)} disabled={!left.length}>
          Sur mon téléphone
        </Button>
      </header>

      <form className={styles.add} onSubmit={submit}>
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          list="shopping-suggestions"
          placeholder="Ajouter un article…"
          aria-label="Article à ajouter"
        />
        <Button type="submit" variant="primary" icon={<Plus />} disabled={!text.trim()}>
          Ajouter
        </Button>
        <datalist id="shopping-suggestions">
          {SUGGESTIONS.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      </form>

      {!shopping.length ? (
        <EmptyState
          icon={<ListChecks />}
          title="Ta liste est vide"
          action={
            <ButtonLink to="/menu" variant="primary" icon={<Wallet />}>
              Faire mon menu de la semaine
            </ButtonLink>
          }
        >
          Ajoute des articles ci-dessus, depuis une recette, ou génère un menu petit budget.
        </EmptyState>
      ) : (
        <div className={styles.groups}>
          {groups.map(({ aisle, items }) => {
            const sorted = [...items].sort((a, b) => Number(a.done) - Number(b.done));
            const complete = items.every((i) => i.done);
            return (
              <section key={aisle.id} className={complete ? styles.complete : undefined}>
                <h2 className="eyebrow">
                  {aisle.name}{" "}
                  <span className="mono">{items.filter((i) => !i.done).length || ""}</span>
                </h2>
                <ul className={styles.list}>
                  {sorted.map((item) => (
                    <li key={item.id} className={item.done ? styles.done : undefined}>
                      <label>
                        <input
                          type="checkbox"
                          checked={item.done}
                          onChange={() => toggleShopping(item.id)}
                        />
                        <span className={styles.box} aria-hidden="true">
                          <Check />
                        </span>
                        <span className={styles.text}>
                          {item.name}
                          {item.qty && <small>{item.qty}</small>}
                        </span>
                      </label>
                      <button
                        type="button"
                        className={styles.remove}
                        aria-label={`Retirer ${item.name}`}
                        onClick={() =>
                          withUndo(`${item.name} retiré`, () => removeShopping(item.id))
                        }
                      >
                        <X />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}

          <div className={styles.footer}>
            <Button
              variant="primary"
              icon={<Refrigerator />}
              disabled={!done}
              onClick={() =>
                toast(
                  `${plural(moveDoneToFridge(), "article rangé", "articles rangés")} dans le frigo`,
                )
              }
            >
              Ranger les articles cochés dans le frigo
            </Button>
            <div>
              <Button
                variant="ghost"
                size="sm"
                disabled={!done}
                onClick={() => withUndo("Articles cochés retirés", () => setShopping(left))}
              >
                Retirer les cochés
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => withUndo("Liste effacée", () => setShopping([]))}
              >
                Tout effacer
              </Button>
            </div>
          </div>
        </div>
      )}

      <ExportDialog open={exporting} onClose={() => setExporting(false)} items={left} />
    </div>
  );
}
