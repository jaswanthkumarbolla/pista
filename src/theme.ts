export const C = {
  ink: '#2C1746', // aubergine, all text
  inkSoft: '#65527F',
  lilac: '#C9B8F5',
  lilacPale: '#ECE5FD',
  sky: '#BFD8FF', // the gallery
  blush: '#FFD3DE', // feelings
  night: '#3A2266',
  paper: '#FFFFFF',
  pista: '#A9CF52',
  pistaDeep: '#6F9A2B',
  pistaPale: '#DDEFB2',
  cobalt: '#3350EE', // protein
  cobaltNight: '#6C86FF', // same role, readable on the night sky
  marigold: '#FFB21A', // carbs
  guava: '#F2557F', // fat
} as const;

/** Chameleon skins. Each place in the app has its own. */
export const SKINS = {
  green: { body: C.pista, deep: C.pistaDeep, pale: C.pistaPale, cheek: C.guava },
  rose: { body: C.guava, deep: '#B52C58', pale: C.blush, cheek: C.marigold },
  blue: { body: C.cobaltNight, deep: C.cobalt, pale: '#D9E1FF', cheek: C.guava },
  violet: { body: '#A98DF2', deep: '#7250CC', pale: C.lilacPale, cheek: C.guava },
  amber: { body: C.marigold, deep: '#D48300', pale: '#FFE7B3', cheek: C.guava },
} as const;
export type SkinName = keyof typeof SKINS;

export const F = {
  display: 'DelaGothicOne_400Regular',
  body: 'Gabarito_500Medium',
  bold: 'Gabarito_700Bold',
} as const;

/** Macro colours for charts on white: a deeper marigold, checked for contrast and colour-blind separation. */
export const CHART = { protein: C.cobalt, carbs: '#E59A00', fat: C.guava } as const;

export const MACROS = [
  { key: 'protein', label: 'Protein', color: C.cobalt },
  { key: 'carbs', label: 'Carbs', color: C.marigold },
  { key: 'fat', label: 'Fat', color: C.guava },
] as const;
