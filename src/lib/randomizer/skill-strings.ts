/**
 * The skill text every mod rewrites, in all the languages the game ships: the skill tab
 * names ("Skill Tree 1") and the "Usable while Shapeshifted" line. Writing only enUS left
 * other clients with vanilla text over a shuffled tree ("Dämon" on a tree with no demons).
 *
 * The item lines that name the same tabs ("+3 to Skill Tree 1") are StrSklTabItem* in
 * data/local/strings/item-modifiers.json, already translated there with the same words.
 * scripts/verify-skill-strings.mjs checks both.
 */

/** Text fields of a game string entry: everything but its identity. */
export function localesOf(entry: Record<string, unknown>): string[] {
  return Object.keys(entry).filter(field => field !== 'id' && field !== 'Key');
}

/** Tab names by language; the tab number follows. German breaks the word as vanilla does ("Elementar-\nzauber"). */
const SKILL_TREE: Record<string, string> = {
  enUS: 'Skill Tree',
  zhTW: '技能樹',
  deDE: 'Fertigkeits-\nbaum',
  esES: 'Árbol de habilidades',
  frFR: 'Arbre de compétences',
  itIT: 'Albero delle abilità',
  koKR: '기술 트리',
  plPL: 'Drzewko',
  esMX: 'Árbol de habilidades',
  jaJP: 'スキルツリー',
  ptBR: 'Árvore de habilidades',
  ruRU: 'Древо умений',
  zhCN: '技能树',
};

const USABLE_SHAPESHIFTED: Record<string, string> = {
  enUS: 'Usable while Shapeshifted',
  zhTW: '變形時可使用',
  deDE: 'Während Gestaltwandel nutzbar',
  esES: 'Se puede usar durante el cambio de forma',
  frFR: 'Utilisable en métamorphose',
  itIT: 'Utilizzabile in forma mutata',
  koKR: '변신 중 사용 가능',
  plPL: 'Można używać po zmianie kształtu',
  esMX: 'Se puede usar durante la metamorfosis',
  jaJP: '変身中に使用可能',
  ptBR: 'Pode ser usada durante a metamorfose',
  ruRU: 'Можно использовать в другом облике',
  zhCN: '变形时可使用',
};

/** Name of the Nth skill tab, left to right. A language not listed gets the English text. */
export function skillTreeLabel(locale: string, tab: number): string {
  return `${SKILL_TREE[locale] ?? SKILL_TREE.enUS} ${tab}`;
}

/** Append the shapeshift line to a long description, in every language, keeping its own text. */
export function appendShapeshiftMarker(entry: Record<string, unknown>): void {
  for (const locale of localesOf(entry)) {
    const text = entry[locale];
    const marker = `\n\n${USABLE_SHAPESHIFTED[locale] ?? USABLE_SHAPESHIFTED.enUS}`;
    if (typeof text !== 'string' || !text || text.endsWith(marker)) continue;
    entry[locale] = text + marker;
  }
}
