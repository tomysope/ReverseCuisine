import { SearchX } from "lucide-react";
import { ButtonLink, EmptyState } from "@/components/ui";

export function NotFoundPage() {
  return (
    <div className="container">
      <EmptyState
        icon={<SearchX />}
        title="Page introuvable"
        action={
          <ButtonLink to="/" variant="primary">
            Retour à l'accueil
          </ButtonLink>
        }
      >
        Ce lien ne mène nulle part.
      </EmptyState>
    </div>
  );
}
