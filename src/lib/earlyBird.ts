// Early-Bird-Angebot (3 Monate Premium gratis beim Einladen). Endet zur selben Zeit wie im Bot
// (nexus-core: systems/premium.py, EARLY_BIRD_END = 30.11.2026 22:59 UTC = 23:59 Uhr deutscher Zeit).
// Die Seiten werden bei jedem Aufruf gerendert — der Hinweis verschwindet also ohne neues Deployment.
export const EARLY_BIRD_END = new Date('2026-11-30T22:59:00Z');

export function isEarlyBirdActive(now: Date = new Date()): boolean {
  return now.getTime() < EARLY_BIRD_END.getTime();
}
