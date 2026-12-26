import type { ColorToken, ColorValue, NodeType, PresetId, Space, UINode } from "./schema";

export type Preset = {
  id: PresetId;
  name: string;
  blurb: string;
  colors: Record<ColorToken, string>;
  space: Record<Space, number>;
  radius: { none: number; sm: number; md: number; lg: number; full: number };
  /** Default corner radius for controls and cards. */
  controlRadius: "none" | "sm" | "md" | "lg" | "full";
  cardRadius: "none" | "sm" | "md" | "lg";
  headingFont: string;
  bodyFont: string;
  headingWeight: number;
};

const sans = "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif";
const serif = "'Iowan Old Style', 'Palatino Linotype', Palatino, Georgia, serif";

export const PRESETS: Record<PresetId, Preset> = {
  "quiet-minimal": {
    id: "quiet-minimal", name: "Quiet Minimal", blurb: "Cool greys, soft corners, plenty of air",
    colors: {
      background: "#f7f8f8", surface: "#ffffff", muted: "#eceeef", text: "#1b1f22", textMuted: "#596168",
      primary: "#26424d", onPrimary: "#ffffff", accent: "#2f6f73", border: "#d9dddf",
      danger: "#b3261e", success: "#1f6b45", warning: "#8a5300",
    },
    space: { none: 0, xs: 4, sm: 8, md: 16, lg: 28, xl: 48 },
    radius: { none: 0, sm: 4, md: 8, lg: 14, full: 999 },
    controlRadius: "md", cardRadius: "lg", headingFont: sans, bodyFont: sans, headingWeight: 600,
  },
  "warm-editorial": {
    id: "warm-editorial", name: "Warm Editorial", blurb: "Paper tones, serif headings, square edges",
    colors: {
      background: "#f6efe3", surface: "#fffaf1", muted: "#eadfcd", text: "#2d2018", textMuted: "#6b5545",
      primary: "#8c3a1f", onPrimary: "#fffaf1", accent: "#4f5b2a", border: "#d8c8b0",
      danger: "#9f1d1d", success: "#3f5d23", warning: "#7d4a00",
    },
    space: { none: 0, xs: 4, sm: 10, md: 18, lg: 32, xl: 56 },
    radius: { none: 0, sm: 2, md: 3, lg: 6, full: 999 },
    controlRadius: "sm", cardRadius: "sm", headingFont: serif, bodyFont: serif, headingWeight: 600,
  },
  "high-contrast": {
    id: "high-contrast", name: "High Contrast", blurb: "Black on white, strong borders, bold type",
    colors: {
      background: "#ffffff", surface: "#ffffff", muted: "#f0f0f0", text: "#000000", textMuted: "#333333",
      primary: "#0033cc", onPrimary: "#ffffff", accent: "#7a0099", border: "#000000",
      danger: "#a80000", success: "#005c1f", warning: "#6b3f00",
    },
    space: { none: 0, xs: 6, sm: 10, md: 18, lg: 28, xl: 44 },
    radius: { none: 0, sm: 2, md: 4, lg: 6, full: 999 },
    controlRadius: "sm", cardRadius: "sm", headingFont: sans, bodyFont: sans, headingWeight: 800,
  },
  "evening-ink": {
    id: "evening-ink", name: "Evening Ink", blurb: "Deep green-black with a soft lime accent",
    colors: {
      background: "#0f1714", surface: "#17221e", muted: "#22312b", text: "#e9f0ec", textMuted: "#a3b5ac",
      primary: "#c5e37a", onPrimary: "#172008", accent: "#7fd0b5", border: "#30423a",
      danger: "#ff9a8f", success: "#8fdca4", warning: "#f2c46d",
    },
    space: { none: 0, xs: 4, sm: 8, md: 16, lg: 26, xl: 44 },
    radius: { none: 0, sm: 6, md: 10, lg: 18, full: 999 },
    controlRadius: "full", cardRadius: "lg", headingFont: sans, bodyFont: sans, headingWeight: 650,
  },
};

export const hex = (preset: Preset, value: ColorValue): string =>
  value.startsWith("#") ? value.toLowerCase() : preset.colors[value as ColorToken];

function luminance(color: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(color.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio between two #rrggbb colours. */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** The preset colour (or black/white) that reads best on `background`. */
export function readableOn(preset: Preset, background: string): ColorValue {
  for (const token of ["text", "onPrimary", "background"] as const) {
    if (contrast(preset.colors[token], background) >= 4.5) return token;
  }
  return contrast("#000000", background) >= contrast("#ffffff", background) ? "#000000" : "#ffffff";
}

export type Surface = { bg: string; fg: string };

const TONE_COLOR = { neutral: "text", info: "accent", success: "success", warning: "warning", danger: "danger" } as const;
const SURFACE_TYPES: readonly NodeType[] = ["card", "input", "textarea", "select", "table"];

/**
 * The colours an element actually paints. The preview, the linter and the JSX
 * export all call this, so a contrast finding describes what is on screen.
 */
export function resolveColors(preset: Preset, node: UINode, inherited: Surface): Surface {
  const c = preset.colors;
  let { bg, fg } = inherited;
  const variant = node.props.variant ?? "primary";

  if (node.type === "page") [bg, fg] = [c.background, c.text];
  else if (SURFACE_TYPES.includes(node.type)) [bg, fg] = [c.surface, c.text];
  else if (node.type === "button" && variant === "primary") [bg, fg] = [c.primary, c.onPrimary];
  else if (node.type === "button" && variant === "danger") [bg, fg] = [c.danger, hex(preset, readableOn(preset, c.danger))];
  else if (node.type === "button" && variant === "secondary") [bg, fg] = [c.surface, c.text];
  else if (node.type === "badge" || node.type === "alert") [bg, fg] = [c.muted, c[TONE_COLOR[node.props.tone ?? "neutral"]]];
  else if (node.type === "avatar") [bg, fg] = [c.muted, c.text];
  else if (node.type === "link" && contrast(c.primary, bg) >= 4.5) fg = c.primary;

  if (node.style.background) {
    bg = hex(preset, node.style.background);
    fg = hex(preset, readableOn(preset, bg));
  }
  if (node.style.color) fg = hex(preset, node.style.color);
  return { bg, fg };
}

export const pageSurface = (preset: Preset): Surface => ({ bg: preset.colors.background, fg: preset.colors.text });
