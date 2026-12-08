import { Panel, Switch } from "@/components/ui";
import { useAppStore } from "@/store/useAppStore";
import { EQUIPMENT_LABELS, type Equipment } from "./equipment";

const HINTS: Record<Equipment, string> = {
  oven: "Gratins, quiches, gâteaux…",
  microwave: "Pour fondre ou réchauffer",
  stovetop: "Gaz, vitrocéramique ou induction",
};

/** Appareils de cuisson possédés : masque les recettes impossibles à faire. */
export function EquipmentPanel() {
  const equipment = useAppStore((s) => s.equipment);
  const { setEquipment } = useAppStore.getState();

  return (
    <Panel title="Mon équipement">
      {(Object.keys(EQUIPMENT_LABELS) as Equipment[]).map((e) => (
        <Switch
          key={e}
          checked={equipment[e]}
          onChange={(v) => setEquipment({ [e]: v })}
          label={EQUIPMENT_LABELS[e]}
          hint={HINTS[e]}
        />
      ))}
    </Panel>
  );
}
