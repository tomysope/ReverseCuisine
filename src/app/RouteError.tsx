import { TriangleAlert } from "lucide-react";
import { Button, EmptyState } from "@/components/ui";

/** Affiché si une page plante : l'utilisateur peut recharger sans perdre ses données (localStorage). */
export function RouteError() {
  return (
    <div className="container" style={{ paddingTop: 48 }}>
      <EmptyState
        icon={<TriangleAlert />}
        title="Oups, quelque chose s'est mal passé"
        action={
          <Button variant="primary" onClick={() => window.location.reload()}>
            Recharger la page
          </Button>
        }
      >
        Ton frigo et ta liste de courses sont conservés.
      </EmptyState>
    </div>
  );
}
