/**
 * Quality-of-life options (Generate page and Class Builder), from the d2modgen gap list:
 *
 * - statPoints: stat points per level, 5 (vanilla) / 7 / 10 → charstats.txt StatPerLevel.
 * - townSkills: every class skill can be used in town → skills.txt InTown=1.
 * - leftClick: every class skill that isn't an aura or a passive can go on left click,
 *   also on its own class. Shuffled skills already get this on another class
 *   (skills-writer.ts); auras stay off left click because forcing them there broke the
 *   controller aura toggle.
 *
 * None of these consume RNG, so a seed keeps its exact trees whatever the settings. The
 * defaults add nothing to any request, share link or cache key, so every existing mod
 * stays byte-for-byte the same. Challenges, Forgotten Arts and Archipelago always use
 * the defaults.
 *
 * Browser-safe: the forms and routes share these.
 */
export interface QolOptions {
  statPoints: number;
  townSkills: boolean;
  leftClick: boolean;
}

export const STAT_POINT_CHOICES = [5, 7, 10] as const;
export const DEFAULT_QOL: QolOptions = { statPoints: 5, townSkills: false, leftClick: false };

/** Anything but 7 or 10 is vanilla 5. */
export function normalizeStatPoints(value: unknown): number {
  const n = Math.trunc(Number(value));
  return n === 7 || n === 10 ? n : 5;
}

/** From an /api/randomize body: anything but an explicit true is off. */
export function normalizeQol(body: { statPoints?: unknown; townSkills?: unknown; leftClick?: unknown } | null | undefined): QolOptions {
  return {
    statPoints: normalizeStatPoints(body?.statPoints),
    townSkills: body?.townSkills === true,
    leftClick: body?.leftClick === true,
  };
}

/** From a query string (/api/download, share links). */
export function qolFromParams(get: (name: string) => string | null): QolOptions {
  return {
    statPoints: normalizeStatPoints(get('statPoints')),
    townSkills: get('townSkills') === '1',
    leftClick: get('leftClick') === '1',
  };
}

/** Query params without leading '&', default values omitted. */
export function qolParams(q: QolOptions): string[] {
  return [
    q.statPoints !== 5 && `statPoints=${q.statPoints}`,
    q.townSkills && 'townSkills=1',
    q.leftClick && 'leftClick=1',
  ].filter((p): p is string => !!p);
}

/** Cache-key segment: empty at the defaults so every existing key is unchanged. */
export const qolCacheSegment = (q: QolOptions): string =>
  `${q.statPoints !== 5 ? `:stat${q.statPoints}` : ''}${q.townSkills ? ':town' : ''}${q.leftClick ? ':lclick' : ''}`;

export const qolFeatureKeys = (q: QolOptions): string[] =>
  [q.statPoints !== 5 && `stat-points:${q.statPoints}`, q.townSkills && 'town-skills', q.leftClick && 'left-click']
    .filter((k): k is string => !!k);

/** Set StatPerLevel on every class row (skips the Expansion separator). */
export function applyStatPoints(headers: string[], rows: string[][], n: number): void {
  if (n === 5) return;
  const col = headers.indexOf('StatPerLevel');
  if (col === -1) throw new Error('charstats.txt has no StatPerLevel column');
  for (const row of rows) {
    if (!row[0] || row[0] === 'Expansion') continue;
    row[col] = String(n);
  }
}

/** InTown=1 on every class skill row (a charclass); monster and mercenary rows keep theirs. */
export function applyTownSkills(headers: string[], rows: string[][]): void {
  const classCol = headers.indexOf('charclass');
  const townCol = headers.indexOf('InTown');
  if (classCol === -1 || townCol === -1) throw new Error('skills.txt has no charclass/InTown column');
  for (const row of rows) {
    if (row[classCol]) row[townCol] = '1';
  }
}
