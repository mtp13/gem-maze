export const THEMES = [
  {
    name: "sandstone",
    bg: 0x1b141e,
    wall: {
      light: 0xc99c68,
      dark: 0x6b4b2f,
      accent: 0x9f6b3e,
      mortar: 0x38281c,
      moss: 0x4b6e35,
      mossAmount: 0.24,
      glow: [0, 0, 0],
      roughness: [0.9, 0.66],
      capTint: 0xd9b382,
    },
    floor: {
      light: 0x8a6b4c,
      dark: 0x493728,
      grout: 0x261b13,
      roughness: [0.88, 0.64],
    },
    sun: { color: 0xffe8c2, intensity: 2.45 },
    rim: { color: 0x6fa8ff, intensity: 0.78 },
    hemi: { sky: 0xffe4be, ground: 0x3b2a20, intensity: 0.58 },
    ambientMote: [1.0, 0.84, 0.48],
    fogTint: [0.06, 0.045, 0.07],
  },
  {
    name: "jungle",
    bg: 0x0d1a1a,
    wall: {
      light: 0x7f9687,
      dark: 0x33453c,
      accent: 0x3f6e40,
      mortar: 0x18251e,
      moss: 0x357c3a,
      mossAmount: 0.56,
      glow: [0, 0, 0],
      roughness: [0.88, 0.56],
      capTint: 0x91a892,
    },
    floor: {
      light: 0x4f6b63,
      dark: 0x243632,
      grout: 0x121e1c,
      roughness: [0.74, 0.4],
    },
    sun: { color: 0xfff0cc, intensity: 2.35 },
    rim: { color: 0x52cbb8, intensity: 0.82 },
    hemi: { sky: 0xbdebd5, ground: 0x18261f, intensity: 0.62 },
    ambientMote: [0.7, 1.0, 0.52],
    fogTint: [0.03, 0.06, 0.055],
  },
  {
    name: "amethyst",
    bg: 0x0b0718,
    wall: {
      light: 0x9b8bb8,
      dark: 0x342a4f,
      accent: 0x6f4eb0,
      mortar: 0x171029,
      moss: 0x6e47c2,
      mossAmount: 0.36,
      glow: [0.45, 0.2, 0.95],
      roughness: [0.82, 0.46],
      capTint: 0xbbaad8,
    },
    floor: {
      light: 0x4a3f68,
      dark: 0x1e1730,
      grout: 0x100b1c,
      roughness: [0.72, 0.38],
    },
    sun: { color: 0xb5a8ff, intensity: 1.05 },
    rim: { color: 0xa27cff, intensity: 0.72 },
    hemi: { sky: 0x6856a8, ground: 0x161028, intensity: 0.42 },
    ambientMote: [0.72, 0.5, 1.0],
    fogTint: [0.035, 0.025, 0.07],
  },
  {
    name: "obsidian",
    bg: 0x12090c,
    wall: {
      light: 0x766562,
      dark: 0x261d20,
      accent: 0x803828,
      mortar: 0x120c0d,
      moss: 0x9a4224,
      mossAmount: 0.32,
      glow: [1.6, 0.38, 0.07],
      roughness: [0.85, 0.48],
      capTint: 0x96817c,
    },
    floor: {
      light: 0x463838,
      dark: 0x1a1214,
      grout: 0x0e080a,
      roughness: [0.74, 0.4],
    },
    sun: { color: 0xffc0a0, intensity: 0.95 },
    rim: { color: 0xff8552, intensity: 0.65 },
    hemi: { sky: 0x754a42, ground: 0x180e10, intensity: 0.38 },
    ambientMote: [1.0, 0.54, 0.22],
    fogTint: [0.05, 0.025, 0.025],
  },
];

export function themeIndexForLevel(level) {
  if (level <= 2) return 0;
  if (level <= 5) return 1;
  if (level <= 8) return 2;
  if (level <= 11) return 3;
  return Math.floor((level - 12) / 3) % THEMES.length;
}
