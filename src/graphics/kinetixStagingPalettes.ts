/**
 * Kinetix PropTech v6.0 — 4 Architectural Interior Staging PBR Palettes
 * Live-swapped inside the Solid-Poché 3D Cutaway floorplate (synced 1:1 with 2D CAD Studio & BOM delta).
 */

export type KinetixStagingKey =
  | 'quiet-luxury'
  | 'japandi'
  | 'modernist'
  | 'bespoke-penthouse';

export interface StagingPbrPalette {
  id: KinetixStagingKey;
  labelEn: string;
  labelVi: string;
  floorPrimaryHex: string;
  floorSecondaryHex: string;
  floorBalconyHex: string;
  floorRoughness: number;
  floorMetalness: number;
  wallPlasterHex: string;
  wallPocheCapHex: string;
  trimMetalHex: string;
  trimMetalness: number;
  trimRoughness: number;
  sofaHex: string;
  bedLinenHex: string;
  kitchenStoneHex: string;
  accentLightHex: string;
  accentLightIntensity: number;
}

export const KINETIX_STAGING_PALETTES: Record<KinetixStagingKey, StagingPbrPalette> = {
  'quiet-luxury': {
    id: 'quiet-luxury',
    labelEn: 'Quiet Luxury Travertine',
    labelVi: 'Quiet Luxury Đá Travertine',
    floorPrimaryHex: '#E7DCCB',
    floorSecondaryHex: '#CBB89D',
    floorBalconyHex: '#D8CEBE',
    floorRoughness: 0.42,
    floorMetalness: 0.06,
    wallPlasterHex: '#F3EDE3',
    wallPocheCapHex: '#1F2633',
    trimMetalHex: '#C59E57',
    trimMetalness: 0.86,
    trimRoughness: 0.24,
    sofaHex: '#EDE6DB',
    bedLinenHex: '#F5F0E8',
    kitchenStoneHex: '#F2ECE2',
    accentLightHex: '#FFCF8B',
    accentLightIntensity: 0.52,
  },
  japandi: {
    id: 'japandi',
    labelEn: 'Japandi Hinoki & Linen',
    labelVi: 'Japandi Gỗ Hinoki & Vải Lanh',
    floorPrimaryHex: '#C9A87E',
    floorSecondaryHex: '#B69168',
    floorBalconyHex: '#C5B8A5',
    floorRoughness: 0.56,
    floorMetalness: 0.03,
    wallPlasterHex: '#EFE9DE',
    wallPocheCapHex: '#2B2723',
    trimMetalHex: '#8C6C4A',
    trimMetalness: 0.52,
    trimRoughness: 0.42,
    sofaHex: '#DED5C6',
    bedLinenHex: '#EAE3D5',
    kitchenStoneHex: '#D9D0C3',
    accentLightHex: '#FFD9A3',
    accentLightIntensity: 0.46,
  },
  modernist: {
    id: 'modernist',
    labelEn: 'Architectural Modernist',
    labelVi: 'Hiện Đại Kiến Trúc Tối Giản',
    floorPrimaryHex: '#C4C8CE',
    floorSecondaryHex: '#8E96A0',
    floorBalconyHex: '#9FA6AF',
    floorRoughness: 0.34,
    floorMetalness: 0.12,
    wallPlasterHex: '#EBEEF2',
    wallPocheCapHex: '#151B26',
    trimMetalHex: '#525E70',
    trimMetalness: 0.78,
    trimRoughness: 0.28,
    sofaHex: '#465060',
    bedLinenHex: '#DCE2E9',
    kitchenStoneHex: '#2C333F',
    accentLightHex: '#D8EAFF',
    accentLightIntensity: 0.48,
  },
  'bespoke-penthouse': {
    id: 'bespoke-penthouse',
    labelEn: 'Obsidian Bespoke Penthouse',
    labelVi: 'Penthouse Obsidian Độc Bản',
    floorPrimaryHex: '#3A3E47',
    floorSecondaryHex: '#594A3E',
    floorBalconyHex: '#4A4E57',
    floorRoughness: 0.22,
    floorMetalness: 0.18,
    wallPlasterHex: '#4C4A46',
    wallPocheCapHex: '#10141D',
    trimMetalHex: '#DFB66A',
    trimMetalness: 0.92,
    trimRoughness: 0.18,
    sofaHex: '#9C8265',
    bedLinenHex: '#D8CFC2',
    kitchenStoneHex: '#1D2129',
    accentLightHex: '#FFB95C',
    accentLightIntensity: 0.72,
  },
};

export function getStagingPalette(style: string): StagingPbrPalette {
  if (style in KINETIX_STAGING_PALETTES) {
    return KINETIX_STAGING_PALETTES[style as KinetixStagingKey];
  }
  return KINETIX_STAGING_PALETTES['quiet-luxury'];
}
