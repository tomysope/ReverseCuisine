import { Copy, Download, Mail, MessageCircle, MessageSquareText, Share2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Button, Dialog } from "@/components/ui";
import { plural } from "@/lib/text";
import { toast } from "@/store/useToast";
import type { ShoppingItem } from "@/types";
import { listAsText, shareUrl } from "./share";
import styles from "./ExportDialog.module.css";

interface ExportDialogProps {
  open: boolean;
  onClose: () => void;
  items: Pick<ShoppingItem, "name" | "qty">[];
}

/** « Sur mon téléphone » : QR code vers la liste à cocher + partage SMS / WhatsApp / e-mail. */
export function ExportDialog({ open, onClose, items }: ExportDialogProps) {
  return (
    <Dialog open={open} onClose={onClose} title="Envoyer sur mon téléphone">
      {open && <ExportContent items={items} />}
    </Dialog>
  );
}

function ExportContent({ items }: { items: ExportDialogProps["items"] }) {
  const [svg, setSvg] = useState<string | null>(null);
  const [qrError, setQrError] = useState(false);
  // Un lien vers un fichier local (file://) ne s'ouvre pas sur un autre appareil : on encode alors le texte.
  const hosted =
    /^https?:$/.test(window.location.protocol) &&
    !/^(localhost|127\.)/.test(window.location.hostname);
  const text = listAsText(items);
  const url = shareUrl(items);
  const message = hosted ? `${text}\n\nListe à cocher : ${url}` : text;
  const enc = encodeURIComponent;

  useEffect(() => {
    let cancelled = false;
    import("qrcode") // chargé seulement quand on ouvre l'export
      .then((QRCode) =>
        QRCode.toString(hosted ? url : text, { type: "svg", errorCorrectionLevel: "L", margin: 1 }),
      )
      .then((s) => !cancelled && setSvg(s))
      .catch(() => !cancelled && setQrError(true));
    return () => {
      cancelled = true;
    };
  }, [hosted, url, text]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      toast("Liste copiée");
    } catch {
      toast("Copie impossible");
    }
  };
  const download = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([message], { type: "text/plain;charset=utf-8" }));
    a.download = "liste-de-courses.txt";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  if (!items.length) return <p className={styles.help}>La liste est vide.</p>;

  return (
    <div className={styles.root}>
      <div className={styles.qr}>
        {svg ? (
          <div className={styles.code} dangerouslySetInnerHTML={{ __html: svg }} />
        ) : (
          <div className={styles.code}>
            {qrError ? <p className={styles.help}>Liste trop longue pour un QR code.</p> : null}
          </div>
        )}
        <div>
          <p className={styles.count}>{plural(items.length, "article", "articles")}</p>
          <p className={styles.help}>
            {hosted
              ? "Scanne ce QR code avec l'appareil photo de ton téléphone : la liste s'ouvre, rangée par rayon et prête à cocher."
              : "Scanne ce QR code avec ton téléphone pour récupérer la liste en texte. Une fois le site en ligne, il ouvrira directement la liste à cocher."}
          </p>
        </div>
      </div>

      <div className={styles.actions}>
        {"share" in navigator && (
          <Button
            icon={<Share2 />}
            onClick={() =>
              navigator.share({ title: "Liste de courses", text: message }).catch(() => {})
            }
          >
            Partager
          </Button>
        )}
        <a
          className={styles.action}
          href={`https://wa.me/?text=${enc(message)}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          <MessageCircle /> WhatsApp
        </a>
        <a className={styles.action} href={`sms:?&body=${enc(message)}`}>
          <MessageSquareText /> SMS
        </a>
        <a
          className={styles.action}
          href={`mailto:?subject=${enc("Liste de courses")}&body=${enc(message)}`}
        >
          <Mail /> E-mail
        </a>
        <Button icon={<Copy />} onClick={copy}>
          Copier
        </Button>
        <Button icon={<Download />} onClick={download}>
          Fichier .txt
        </Button>
      </div>
    </div>
  );
}
