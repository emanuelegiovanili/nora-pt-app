// Prelude condiviso dagli script delle schermate.
//
// Non si esegue da solo: va concatenato in testa al corpo di una schermata e
// passato a use_figma. `npm run figma:screen <nome>` fa la concatenazione.
//
// Espone: V (variabili), S (stili di testo), paint/txt/radius/pad, i costruttori
// AL/icon/iconButton e le due cromature mobile (topBar, tabBar).

const page = await figma.getNodeByIdAsync('210:40');
await figma.setCurrentPageAsync(page);
const section = await figma.getNodeByIdAsync('218:5');

await figma.loadFontAsync({ family: 'Mina', style: 'Regular' });
await figma.loadFontAsync({ family: 'Roboto', style: 'Regular' });
await figma.loadFontAsync({ family: 'Roboto', style: 'Medium' });
await figma.loadFontAsync({ family: 'Roboto', style: 'Italic' });

const gv = (id) => figma.variables.getVariableByIdAsync('VariableID:' + id);
const V = {
  // primitives
  offWhite: await gv('212:7'), white: await gv('212:8'), black: await gv('212:9'),
  pampas: await gv('212:10'), westar: await gv('212:11'), cloud: await gv('212:12'),
  friarGray: await gv('212:13'), chicago: await gv('212:14'), darkGrey: await gv('212:15'),
  tuna: await gv('212:16'), grey: await gv('212:18'), titanWhite: await gv('212:19'),
  chetwodeBlue: await gv('212:20'), blueViolet: await gv('212:21'), loafer: await gv('212:22'),
  dell: await gv('212:23'),
  // semantic colour
  bgApp: await gv('213:3'), bgSurface: await gv('213:4'), bgSurfaceMuted: await gv('213:5'),
  bgAccentSubtle: await gv('213:6'), bgChrome: await gv('213:7'),
  textPrimary: await gv('213:8'), textSecondary: await gv('213:9'), textMuted: await gv('213:10'),
  textFaint: await gv('213:11'), textOnChrome: await gv('213:12'), textAccent: await gv('213:13'),
  textOnAccent: await gv('213:14'),
  borderDefault: await gv('213:15'), borderSubtle: await gv('213:16'),
  borderStrong: await gv('213:17'), borderAccent: await gv('213:18'),
  dangerFg: await gv('213:23'), painFg: await gv('213:28'), painBg: await gv('213:29'),
  // spacing / stroke
  s2: await gv('214:2'), s4: await gv('214:3'), s5: await gv('214:4'), s6: await gv('214:5'),
  s7: await gv('214:6'), s8: await gv('214:7'), s10: await gv('214:8'), s12: await gv('214:9'),
  s16: await gv('214:10'), s20: await gv('214:11'), s24: await gv('214:12'),
  s32: await gv('214:13'), s40: await gv('214:14'),
  stroke1: await gv('214:15'), stroke2: await gv('214:16'),
  // radius
  r2: await gv('214:17'), r6: await gv('214:18'), r8: await gv('214:19'),
  r16: await gv('214:20'), rPill: await gv('214:21'),
};

const S = {};
for (const s of await figma.getLocalTextStylesAsync()) S[s.name] = s;

const paint = (v) => figma.variables.setBoundVariableForPaint(
  { type: 'SOLID', color: { r: 0, g: 0, b: 0 } }, 'color', v);

/** Flat colour that has no token behind it — only the modal scrim needs one. */
const rgba = (r, g, b, a) => ({ type: 'SOLID', color: { r, g, b }, opacity: a });

async function txt(chars, styleName, colorVar, name) {
  const t = figma.createText();
  t.fontName = styleName.includes('Brand') ? { family: 'Mina', style: 'Regular' }
    : styleName.includes('Italic') ? { family: 'Roboto', style: 'Italic' }
    : { family: 'Roboto', style: 'Regular' };
  t.characters = chars;
  t.name = name || chars;
  if (S[styleName]) await t.setTextStyleIdAsync(S[styleName].id);
  t.fills = [paint(colorVar)];
  return t;
}

function radius(node, v) {
  for (const c of ['topLeftRadius', 'topRightRadius', 'bottomLeftRadius', 'bottomRightRadius']) {
    node.setBoundVariable(c, v);
  }
}

/** pad(node, all) | pad(node, y, x) | pad(node, top, right, bottom, left) */
function pad(node, a, b, c, d) {
  const [t, r, bt, l] = c === undefined
    ? (b === undefined ? [a, a, a, a] : [a, b, a, b])
    : [a, b, c, d];
  if (t) node.setBoundVariable('paddingTop', t);
  if (r) node.setBoundVariable('paddingRight', r);
  if (bt) node.setBoundVariable('paddingBottom', bt);
  if (l) node.setBoundVariable('paddingLeft', l);
}

/** Transparent auto-layout with the alignment defaults every row/column wants. */
function AL(dir, name, gap, align) {
  const f = figma.createAutoLayout(dir, { name });
  f.fills = [];
  if (gap) f.setBoundVariable('itemSpacing', gap);
  f.counterAxisAlignItems = align || (dir === 'HORIZONTAL' ? 'CENTER' : 'MIN');
  return f;
}

// Placeholder icon: the layer name is the key back to the lucide import.
function icon(name, colorVar, size) {
  const f = figma.createFrame();
  f.name = `icon/${name}`;
  f.resize(size || 16, size || 16);
  f.fills = [];
  f.strokes = [paint(colorVar)];
  f.strokeWeight = 1;
  f.dashPattern = [2, 2];
  f.cornerRadius = 2;
  return f;
}

/** A glyph inside its tap target, e.g. `.weekArrow` or `.back`. */
function iconButton(name, colorVar, box, glyph) {
  const btn = AL('HORIZONTAL', `Button ${name}`);
  btn.primaryAxisAlignItems = 'CENTER';
  radius(btn, V.r6);
  btn.primaryAxisSizingMode = 'FIXED';
  btn.counterAxisSizingMode = 'FIXED';
  btn.resize(box || 32, box || 32);
  btn.appendChild(icon(name, colorVar, glyph));
  return btn;
}

/** 390x844 device frame on the app background, dropped into the client section. */
function device(name, x) {
  const screen = figma.createFrame();
  screen.name = name;
  screen.resize(390, 844);
  screen.fills = [paint(V.bgApp)];
  screen.clipsContent = true;
  section.appendChild(screen);
  screen.x = x;
  screen.y = 90;
  return screen;
}

/** MobileTopBar — shared by the tabbed shell and the full-screen workout. */
async function topBar(screen) {
  const bar = AL('HORIZONTAL', 'Top bar');
  bar.fills = [paint(V.bgChrome)];
  bar.primaryAxisAlignItems = 'SPACE_BETWEEN';
  pad(bar, null, V.s12, null, V.s8);
  screen.appendChild(bar);
  bar.layoutSizingHorizontal = 'FIXED';
  bar.layoutSizingVertical = 'FIXED';
  bar.resize(390, 56);

  const brand = AL('VERTICAL', 'Brand', V.s4);
  bar.appendChild(brand);
  brand.appendChild(await txt('Nora', 'Nora/Brand/Wordmark', V.textOnChrome, 'Wordmark'));
  brand.appendChild(await txt('Coaching & Nutrition', 'Nora/Body/13', V.textFaint, 'Tagline'));

  const account = AL('HORIZONTAL', 'Account', V.s10);
  bar.appendChild(account);

  const avatar = AL('HORIZONTAL', 'Avatar');
  avatar.fills = [paint(V.tuna)];
  avatar.primaryAxisAlignItems = 'CENTER';
  radius(avatar, V.r16);
  account.appendChild(avatar);
  avatar.layoutSizingHorizontal = 'FIXED';
  avatar.layoutSizingVertical = 'FIXED';
  avatar.resize(32, 32);
  avatar.appendChild(await txt('MR', 'Nora/Body Strong/13', V.textOnChrome, 'Initials'));
  account.appendChild(await txt('Esci', 'Nora/Label/12', V.textFaint, 'Esci'));

  return bar;
}

/**
 * The three-tab bar. 72 tall, not the 64 of --tabbar-height: that token only
 * reserves space at the bottom of the content; the bar itself hugs its content
 * (16 icon + 10 gap + 10 label + 8/8 padding) plus the 20 bottom inset.
 */
async function tabBar(screen, activeLabel) {
  const bar = AL('HORIZONTAL', 'Tab bar');
  bar.fills = [paint(V.white)];
  bar.primaryAxisAlignItems = 'SPACE_BETWEEN';
  pad(bar, null, V.s40, V.s20, V.s40);
  screen.appendChild(bar);
  bar.layoutSizingHorizontal = 'FIXED';
  bar.layoutSizingVertical = 'FIXED';
  bar.resize(390, 72);
  bar.x = 0;
  bar.y = 844 - 72;

  const shadow = (await figma.getLocalEffectStylesAsync()).find((s) => s.name === 'Nora/Shadow/Nav');
  if (shadow) await bar.setEffectStyleIdAsync(shadow.id);

  // Sessione, Dieta, Impostazioni. There is no Storico.
  for (const [iconName, label] of [
    ['dumbbell', 'Sessione'], ['apple', 'Dieta'], ['settings', 'Impostazioni'],
  ]) {
    const active = label === activeLabel;
    const tab = AL('VERTICAL', label, V.s10, 'CENTER');
    tab.primaryAxisAlignItems = 'CENTER';
    pad(tab, V.s8, null, V.s8, null);
    if (active) {
      tab.strokes = [paint(V.black)];
      tab.setBoundVariable('strokeWeight', V.stroke2);
      tab.strokeTopWeight = 2;
      tab.strokeBottomWeight = 0;
      tab.strokeLeftWeight = 0;
      tab.strokeRightWeight = 0;
    }
    bar.appendChild(tab);
    tab.layoutSizingHorizontal = 'FIXED';
    tab.resize(44, tab.height);
    // `.tab` is 44 wide but the label runs past it — clipping cuts "Impostazioni".
    tab.clipsContent = false;
    tab.appendChild(icon(iconName, active ? V.textPrimary : V.textFaint));
    tab.appendChild(await txt(label, 'Nora/Micro/10', active ? V.textPrimary : V.textFaint, 'Label'));
  }

  return bar;
}

/**
 * The tabbed shell's content column: 350 wide (--mobile-content-width), centred,
 * 16 below the top bar.
 */
function contentColumn(screen, gap) {
  const col = AL('VERTICAL', 'Content', gap);
  screen.appendChild(col);
  col.layoutSizingHorizontal = 'FIXED';
  col.resize(350, col.height);
  col.x = 20;
  col.y = 72;
  return col;
}

/** Button — height 35, radius 8, 20 of horizontal padding, optional leading icon. */
async function button(label, variant, iconName) {
  const b = AL('HORIZONTAL', label, V.s8, 'CENTER');
  b.primaryAxisAlignItems = 'CENTER';
  radius(b, V.r8);
  pad(b, null, V.s20);
  b.setBoundVariable('strokeWeight', V.stroke1);
  const fg = variant === 'primary' ? V.offWhite : V.darkGrey;
  b.fills = variant === 'primary' ? [paint(V.darkGrey)] : [];
  b.strokes = [paint(V.darkGrey)];
  if (iconName) b.appendChild(icon(iconName, fg));
  b.appendChild(await txt(label, 'Nora/Button/14', fg, 'Label'));
  b.primaryAxisSizingMode = 'AUTO';
  b.counterAxisSizingMode = 'FIXED';
  b.resize(b.width, 35);
  return b;
}
