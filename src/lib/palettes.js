// Named color palettes for wheels. Hex only (text contrast is computed from them).

export const WHEEL_PALETTES = {
  classic: {
    name: 'Classic',
    colors: ['#e63946', '#f1faee', '#457b9d', '#ffb703', '#2a9d8f', '#8338ec', '#fb8500', '#219ebc'],
  },
  pastel: {
    name: 'Pastel',
    colors: ['#ffadad', '#ffd6a5', '#fdffb6', '#caffbf', '#9bf6ff', '#a0c4ff', '#bdb2ff', '#ffc6ff'],
  },
  neon: {
    name: 'Neon',
    colors: ['#ff006e', '#fb5607', '#ffbe0b', '#8338ec', '#3a86ff', '#00f5d4', '#06ffa5', '#ff00ff'],
  },
  ocean: {
    name: 'Ocean',
    colors: ['#03045e', '#023e8a', '#0077b6', '#0096c7', '#00b4d8', '#48cae4', '#90e0ef', '#ade8f4'],
  },
  sunset: {
    name: 'Sunset',
    colors: ['#370617', '#6a040f', '#9d0208', '#d00000', '#dc2f02', '#e85d04', '#f48c06', '#faa307'],
  },
  mono: {
    name: 'Monochrome',
    colors: ['#212529', '#495057', '#6c757d', '#adb5bd', '#343a40', '#868e96', '#ced4da', '#495057'],
  },
};

export const PALETTE_KEYS = Object.keys(WHEEL_PALETTES);
