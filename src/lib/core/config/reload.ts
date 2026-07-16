// Külső config-változás eldöntése. Mivel a helyi módosításokat azonnal mentjük
// (nincs lebegő szerkesztés), a saját írásunk visszhangját el kell dobni, minden
// mást külső módosításként alkalmazunk. A tényleges validálást a parseConfig végzi;
// érvénytelen tartalomnál az utolsó érvényes állapot marad.

export type ReloadDecision = "apply-external" | "ignore-self";

/**
 * @param incomingText a lemezről most beolvasott config.toml
 * @param knownText amiről tudjuk, hogy legutóbb mi került lemezre (mentés vagy betöltés)
 */
export function classifyReload(incomingText: string, knownText: string | null): ReloadDecision {
  return knownText !== null && incomingText === knownText ? "ignore-self" : "apply-external";
}
