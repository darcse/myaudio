const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

export interface HslColor {
  hue: number;
  saturation: number;
  lightness: number;
  chroma: number;
}

export function isHexColor(value: unknown): value is string {
  return typeof value === 'string' && HEX_COLOR.test(value);
}

export function validHexColors(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter(isHexColor);
}

export function hexToRgb(hex: string): [number, number, number] {
  return [
    Number.parseInt(hex.slice(1, 3), 16),
    Number.parseInt(hex.slice(3, 5), 16),
    Number.parseInt(hex.slice(5, 7), 16),
  ];
}

export function hexToHsl(hex: string): HslColor {
  const [r, g, b] = hexToRgb(hex).map((value) => value / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const chroma = max - min;
  const lightness = (max + min) / 2;
  let hue = 0;
  if (chroma) {
    if (max === r) hue = ((g - b) / chroma + 6) % 6;
    else if (max === g) hue = (b - r) / chroma + 2;
    else hue = (r - g) / chroma + 4;
  }
  return {
    hue: hue * 60,
    saturation: chroma ? chroma / (1 - Math.abs(2 * lightness - 1)) : 0,
    lightness,
    chroma,
  };
}

export function hslToHex(hue: number, saturation: number, lightness: number): string {
  const amount = saturation * Math.min(lightness, 1 - lightness);
  const channel = (offset: number) => {
    const k = (offset + hue / 30) % 12;
    const value = lightness - amount * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(255 * value).toString(16).padStart(2, '0');
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`;
}

// 어두운 표지도 밤 배경에서 보이게 밝기만 올린다
export function liftColor(hex: string): string {
  const hsl = hexToHsl(hex);
  return hslToHex(hsl.hue, hsl.saturation, Math.max(hsl.lightness, 0.42));
}

// 밝은 배경에서 너무 옅은 색이 묻히지 않게 밝기만 내린다
export function deepenColor(hex: string): string {
  const hsl = hexToHsl(hex);
  if (hsl.lightness <= 0.6) return hex;
  return hslToHex(hsl.hue, hsl.saturation, 0.6);
}

export function mostColorful(colors: readonly string[]): string | null {
  let best: string | null = null;
  let bestChroma = -1;
  for (const color of colors) {
    const { chroma } = hexToHsl(color);
    if (chroma > bestChroma) {
      bestChroma = chroma;
      best = color;
    }
  }
  return best;
}

export function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((value) => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
