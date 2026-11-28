import robotsParser from "robots-parser";

/**
 * Client HTTP respectueux du site visité :
 * - vérifie chaque URL contre le robots.txt et refuse celles qui sont interdites ;
 * - une seule requête à la fois, avec un délai minimum entre deux requêtes ;
 * - s'identifie avec un User-Agent explicite ;
 * - recule (backoff) en cas de 429 / 5xx.
 */
export class PoliteClient {
  private robots: ReturnType<typeof robotsParser> | null = null;
  private last = 0;
  requests = 0;

  constructor(
    private readonly origin: string,
    private readonly userAgent: string,
    private readonly delayMs: number,
  ) {}

  async init() {
    const url = `${this.origin}/robots.txt`;
    const res = await fetch(url, { headers: { "User-Agent": this.userAgent } });
    this.robots = robotsParser(url, res.ok ? await res.text() : "");
  }

  isAllowed(url: string) {
    if (!this.robots) throw new Error("PoliteClient.init() doit être appelé avant toute requête");
    return this.robots.isAllowed(url, this.userAgent) !== false;
  }

  private async wait() {
    const pause = this.last + this.delayMs - Date.now();
    if (pause > 0) await new Promise((r) => setTimeout(r, pause));
    this.last = Date.now();
  }

  /** Contenu texte de l'URL. Lève une erreur si le robots.txt l'interdit ou si la requête échoue. */
  async get(url: string, attempts = 3): Promise<string> {
    if (!this.isAllowed(url)) throw new Error(`Interdit par robots.txt : ${url}`);
    for (let attempt = 1; ; attempt++) {
      await this.wait();
      this.requests++;
      const res = await fetch(url, {
        headers: { "User-Agent": this.userAgent, Accept: "text/html,application/xml;q=0.9" },
      });
      if (res.ok) return res.text();
      const retry = res.status === 429 || res.status >= 500;
      if (!retry || attempt >= attempts) throw new Error(`HTTP ${res.status} : ${url}`);
      await new Promise((r) => setTimeout(r, this.delayMs * 2 ** attempt));
    }
  }
}
