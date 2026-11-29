// Font choices shared by the visitor page and the admin panel.
// Built-in keys are listed here; uploaded fonts are referenced as "custom:<id>".

export const BUILTIN_FONT_STACKS = {
  anton: "Anton, Impact, 'Arial Narrow', sans-serif",
  bebas: "'Bebas Neue', Impact, sans-serif",
  oswald: "Oswald, 'Arial Narrow', sans-serif",
  inter: 'Inter, system-ui, sans-serif',
  montserrat: 'Montserrat, Arial, sans-serif',
  playfair: "'Playfair Display', Georgia, serif",
  pacifico: 'Pacifico, cursive',
  courier: "'Courier Prime', 'Courier New', monospace",
};

export const BUILTIN_FONT_LABELS = [
  ['anton', 'Anton (bold)'],
  ['bebas', 'Bebas Neue'],
  ['oswald', 'Oswald'],
  ['inter', 'Inter (clean sans)'],
  ['montserrat', 'Montserrat'],
  ['playfair', 'Playfair Display (serif)'],
  ['pacifico', 'Pacifico (script)'],
  ['courier', 'Courier Prime (typewriter)'],
];

// Name of the @font-face family for an uploaded font.
export function customFamily(id) {
  return `sv-${id}`;
}

// CSS for every uploaded font. Only /uploads/ addresses are used, and ids are plain letters and digits.
export function customFontCss(customFonts = []) {
  return customFonts
    .filter((font) => /^\/uploads\/[\w.-]+$/.test(font.url) && /^[a-z0-9]+$/i.test(font.id))
    .map((font) => `@font-face{font-family:'${customFamily(font.id)}';src:url('${font.url}');font-display:swap;}`)
    .join('\n');
}

// The CSS font-family list for a font key.
export function fontStack(key, customFonts = []) {
  if (typeof key === 'string' && key.startsWith('custom:')) {
    const id = key.slice('custom:'.length);
    if (customFonts.some((font) => font.id === id)) return `'${customFamily(id)}', sans-serif`;
    return BUILTIN_FONT_STACKS.inter;
  }
  return BUILTIN_FONT_STACKS[key] || BUILTIN_FONT_STACKS.inter;
}

// Inline style for a text style (font, size, weight, alignment, case).
export function textStyleCss(style, customFonts = []) {
  if (!style) return {};
  return {
    fontFamily: fontStack(style.font, customFonts),
    fontSize: `${style.size}px`,
    fontWeight: String(style.weight),
    textAlign: style.align,
    textTransform: style.transform,
  };
}

// The text style with this id, or the first one, or null.
export function findTextStyle(styles = [], id) {
  return styles.find((style) => style.id === id) || styles[0] || null;
}
