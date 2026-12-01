/**
 * Catálogo oficial de fontes `.TTF` da loja para prévia e conversão vetorial DXF via `opentype.js`.
 */
export interface FontOption {
  id: 'montserrat' | 'playfair' | 'bebas' | 'cinzel' | 'caveat' | 'great-vibes';
  label: string;
  category: string;
  fileName: string;
  cssFamily: string;
}

export const STORE_FONTS: readonly FontOption[] = [
  {
    id: 'montserrat',
    label: 'Montserrat (Moderna)',
    category: 'Moderna',
    fileName: 'Montserrat-Bold.ttf',
    cssFamily: 'Montserrat',
  },
  {
    id: 'playfair',
    label: 'Playfair Display (Clássica)',
    category: 'Clássica',
    fileName: 'PlayfairDisplay-Bold.ttf',
    cssFamily: 'Playfair Display',
  },
  {
    id: 'bebas',
    label: 'Bebas Neue (Impacto)',
    category: 'Impacto',
    fileName: 'BebasNeue-Regular.ttf',
    cssFamily: 'Bebas Neue',
  },
  {
    id: 'cinzel',
    label: 'Cinzel (Luxo)',
    category: 'Luxo',
    fileName: 'Cinzel-Bold.ttf',
    cssFamily: 'Cinzel',
  },
  {
    id: 'caveat',
    label: 'Caveat (Manuscrita)',
    category: 'Manuscrita',
    fileName: 'Caveat-Bold.ttf',
    cssFamily: 'Caveat',
  },
  {
    id: 'great-vibes',
    label: 'Great Vibes (Caligrafia)',
    category: 'Caligrafia',
    fileName: 'GreatVibes-Regular.ttf',
    cssFamily: 'Great Vibes',
  },
] as const;

export type FontId = FontOption['id'];

/**
 * Busca a definição de fonte pelo identificador com fallback para a primeira fonte do catálogo.
 */
export function getFontOption(fontId: string): FontOption {
  return STORE_FONTS.find((f) => f.id === fontId) ?? STORE_FONTS[0]!;
}
