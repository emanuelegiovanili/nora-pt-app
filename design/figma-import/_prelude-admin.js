// Prelude condiviso dalle schermate admin (1368x768).
//
// Non si esegue da solo: va concatenato in testa al corpo di una schermata e
// passato a use_figma.
//
//   cat design/figma-import/_prelude-admin.js design/figma-import/04-screens-admin.js
//
// Rispetto a `_prelude.js` (mobile) cambia la cromatura: qui ci sono sidebar,
// header sticky e Card, non top bar e tab bar.

const page = await figma.getNodeByIdAsync('210:40');
await figma.setCurrentPageAsync(page);
const section = await figma.getNodeByIdAsync('218:4');

await figma.loadFontAsync({ family: 'Mina', style: 'Regular' });
await figma.loadFontAsync({ family: 'Roboto', style: 'Regular' });
await figma.loadFontAsync({ family: 'Roboto', style: 'Medium' });

const gv = (id) => figma.variables.getVariableByIdAsync('VariableID:' + id);
const V = {
  offWhite: await gv('212:7'), white: await gv('212:8'), black: await gv('212:9'),
  pampas: await gv('212:10'), westar: await gv('212:11'), cloud: await gv('212:12'),
  friarGray: await gv('212:13'), chicago: await gv('212:14'), darkGrey: await gv('212:15'),
  tuna: await gv('212:16'), boulder: await gv('212:17'), grey: await gv('212:18'),
  titanWhite: await gv('212:19'), chetwodeBlue: await gv('212:20'),
  blueViolet: await gv('212:21'), loafer: await gv('212:22'), dell: await gv('212:23'),
  sazerac: await gv('212:24'), rustyNail: await gv('212:25'), red: await gv('212:26'),
  bgApp: await gv('213:3'), bgSurface: await gv('213:4'), bgSurfaceMuted: await gv('213:5'),
  bgAccentSubtle: await gv('213:6'), bgChrome: await gv('213:7'),
  textPrimary: await gv('213:8'), textSecondary: await gv('213:9'), textMuted: await gv('213:10'),
  textFaint: await gv('213:11'), textAccent: await gv('213:13'), textOnAccent: await gv('213:14'),
  borderDefault: await gv('213:15'), borderSubtle: await gv('213:16'),
  borderStrong: await gv('213:17'), borderAccent: await gv('213:18'),
  successFg: await gv('213:19'), successBg: await gv('213:20'),
  warningFg: await gv('213:21'), warningBg: await gv('213:22'), dangerFg: await gv('213:23'),
  s2: await gv('214:2'), s4: await gv('214:3'), s6: await gv('214:5'),
  s8: await gv('214:7'), s10: await gv('214:8'), s12: await gv('214:9'),
  s16: await gv('214:10'), s20: await gv('214:11'), s24: await gv('214:12'),
  s32: await gv('214:13'), s40: await gv('214:14'),
  stroke1: await gv('214:15'), stroke2: await gv('214:16'),
  r2: await gv('214:17'), r6: await gv('214:18'), r8: await gv('214:19'),
  r16: await gv('214:20'), rPill: await gv('214:21'),
  fs20: await gv('214:29'), fs24: await gv('214:30'),
};

const S = {};
for (const s of await figma.getLocalTextStylesAsync()) S[s.name] = s;

const paint = (v) => figma.variables.setBoundVariableForPaint(
  { type: 'SOLID', color: { r: 0, g: 0, b: 0 } }, 'color', v);

/** --color-white-10 / --color-white-8: bianco translucido sulla cromatura scura. */
const whiteAlpha = (a) => ({ type: 'SOLID', color: { r: 1, g: 1, b: 1 }, opacity: a });

async function txt(chars, styleName, colorVar, name) {
  const t = figma.createText();
  t.fontName = { family: 'Roboto', style: 'Regular' };
  t.characters = chars;
  t.name = name || chars;
  if (S[styleName]) await t.setTextStyleIdAsync(S[styleName].id);
  t.fills = [paint(colorVar)];
  return t;
}

/** Mina a una dimensione esplicita: sopra al wordmark non c'è uno stile brand. */
async function brand(chars, size, sizeVar, colorVar, name) {
  const t = figma.createText();
  t.fontName = { family: 'Mina', style: 'Regular' };
  t.characters = chars;
  t.name = name || chars;
  t.fontSize = size;
  t.setBoundVariable('fontSize', sizeVar);
  t.letterSpacing = { unit: 'PIXELS', value: -0.3 };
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

function AL(dir, name, gap, align) {
  const f = figma.createAutoLayout(dir, { name });
  f.fills = [];
  if (gap) f.setBoundVariable('itemSpacing', gap);
  f.counterAxisAlignItems = align || (dir === 'HORIZONTAL' ? 'CENTER' : 'MIN');
  return f;
}

/** Un solo bordo, come `border-bottom` / `border-top` in CSS. */
function edge(node, side, colorPaint) {
  node.strokes = [colorPaint];
  node.strokeTopWeight = side === 'top' ? 1 : 0;
  node.strokeBottomWeight = side === 'bottom' ? 1 : 0;
  node.strokeLeftWeight = 0;
  node.strokeRightWeight = 0;
}

// Segnaposto icona: il nome del layer è la chiave verso l'import lucide.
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

/** Button: 35 di default, 44 in taglia lg, 28 in taglia sm. */
async function button(label, variant, size, iconName) {
  const b = AL('HORIZONTAL', label, V.s8, 'CENTER');
  b.primaryAxisAlignItems = 'CENTER';
  radius(b, V.r8);
  pad(b, null, size === 'lg' ? V.s24 : size === 'sm' ? V.s12 : V.s20);
  b.setBoundVariable('strokeWeight', V.stroke1);
  const accent = variant === 'accent';
  const fg = variant === 'secondary' ? V.darkGrey : accent ? V.titanWhite : V.offWhite;
  const bg = accent ? V.blueViolet : V.darkGrey;
  b.fills = variant === 'secondary' ? [] : [paint(bg)];
  b.strokes = [paint(bg)];
  if (iconName) b.appendChild(icon(iconName, fg));
  b.appendChild(await txt(label, size === 'sm' ? 'Nora/Label Strong/12' : 'Nora/Button/14', fg, 'Label'));
  b.counterAxisSizingMode = 'FIXED';
  b.resize(b.width, size === 'lg' ? 44 : size === 'sm' ? 28 : 35);
  return b;
}

/** Badge: pillola 11px. */
async function badge(label, tone) {
  const b = AL('HORIZONTAL', 'Badge', V.s4, 'CENTER');
  const map = {
    neutral: [V.offWhite, V.chicago, V.borderDefault],
    success: [V.successBg, V.successFg, null],
    warning: [V.warningBg, V.warningFg, null],
    accent: [V.titanWhite, V.blueViolet, null],
  };
  const [bg, fg, border] = map[tone || 'neutral'];
  b.fills = [paint(bg)];
  if (border) {
    b.strokes = [paint(border)];
    b.setBoundVariable('strokeWeight', V.stroke1);
  }
  radius(b, V.rPill);
  pad(b, V.s4, V.s10);
  b.appendChild(await txt(label, 'Nora/Caption/11', fg, 'Label'));
  return b;
}

/** Il telaio 1368x768 della vista desktop. */
function frame(name, x, w, h) {
  const f = figma.createFrame();
  f.name = name;
  f.resize(w || 1368, h || 768);
  f.fills = [paint(V.bgApp)];
  f.clipsContent = true;
  section.appendChild(f);
  f.x = x;
  f.y = 90;
  return f;
}

const NAV = [
  ['layout-dashboard', 'Dashboard'],
  ['users', 'Clienti'],
  ['calendar-days', 'Programmazioni'],
];

/** AdminLayout: sidebar 220 a tutta altezza, con la voce attiva evidenziata. */
async function sidebar(screen, activeLabel) {
  const bar = AL('VERTICAL', 'Sidebar');
  bar.fills = [paint(V.bgChrome)];
  screen.appendChild(bar);
  bar.layoutSizingHorizontal = 'FIXED';
  bar.layoutSizingVertical = 'FIXED';
  bar.resize(220, screen.height);

  const head = AL('VERTICAL', 'Brand', V.s2);
  pad(head, V.s16, V.s16, V.s20, V.s16);
  edge(head, 'bottom', whiteAlpha(0.1));
  bar.appendChild(head);
  head.layoutSizingHorizontal = 'FILL';
  head.appendChild(await brand('Nora', 20, V.fs20, V.offWhite, 'Wordmark'));
  head.appendChild(await txt('Coaching & Nutrition', 'Nora/Body/13', V.grey, 'Tagline'));

  const group = AL('VERTICAL', 'Nav group');
  pad(group, V.s16, V.s8);
  edge(group, 'bottom', whiteAlpha(0.1));
  bar.appendChild(group);
  group.layoutSizingHorizontal = 'FILL';
  group.layoutSizingVertical = 'FILL';

  const labelWrap = AL('HORIZONTAL', 'Group label', null);
  pad(labelWrap, null, V.s12, V.s8, V.s12);
  group.appendChild(labelWrap);
  const groupLabel = await txt('GESTIONALE', 'Nora/Caption/11', V.grey, 'Label');
  groupLabel.opacity = 0.6;
  labelWrap.appendChild(groupLabel);

  const nav = AL('VERTICAL', 'Nav', V.s2);
  group.appendChild(nav);
  nav.layoutSizingHorizontal = 'FILL';
  for (const [iconName, label] of NAV) {
    const active = label === activeLabel;
    const item = AL('HORIZONTAL', label, V.s10);
    item.fills = active ? [whiteAlpha(0.08)] : [];
    radius(item, V.r8);
    pad(item, null, V.s12);
    if (!active) item.opacity = 0.6;
    nav.appendChild(item);
    item.layoutSizingHorizontal = 'FILL';
    item.layoutSizingVertical = 'FIXED';
    item.resize(item.width, 34);
    item.appendChild(icon(iconName, active ? V.offWhite : V.grey));
    item.appendChild(await txt(label, 'Nora/Body/13', active ? V.offWhite : V.grey, 'Label'));
  }

  const user = AL('HORIZONTAL', 'Utente', V.s10);
  pad(user, V.s12, V.s12, V.s20, V.s12);
  bar.appendChild(user);
  user.layoutSizingHorizontal = 'FILL';

  const avatar = AL('HORIZONTAL', 'Avatar', null, 'CENTER');
  avatar.fills = [paint(V.tuna)];
  avatar.primaryAxisAlignItems = 'CENTER';
  radius(avatar, V.rPill);
  user.appendChild(avatar);
  avatar.layoutSizingHorizontal = 'FIXED';
  avatar.layoutSizingVertical = 'FIXED';
  avatar.resize(32, 32);
  avatar.appendChild(await txt('NB', 'Nora/Body Strong/13', V.offWhite, 'Initials'));

  const text = AL('VERTICAL', 'Testo');
  user.appendChild(text);
  text.layoutSizingHorizontal = 'FILL';
  text.appendChild(await txt('Nora Bianchi', 'Nora/Button/14', V.offWhite, 'Name'));
  text.appendChild(await txt('Admin', 'Nora/Label/12', V.grey, 'Role'));

  const out = AL('HORIZONTAL', 'Esci', null, 'CENTER');
  out.primaryAxisAlignItems = 'CENTER';
  radius(out, V.r6);
  user.appendChild(out);
  out.layoutSizingHorizontal = 'FIXED';
  out.layoutSizingVertical = 'FIXED';
  out.resize(28, 28);
  out.appendChild(icon('log-out', V.grey));

  return bar;
}

/**
 * La colonna a destra della sidebar: header alto 61 (titolo o breadcrumb, più
 * le azioni) e il corpo con 28/32 di padding.
 * `crumbs` è un array: l'ultimo elemento è quello corrente.
 */
async function mainColumn(screen, opts) {
  const main = AL('VERTICAL', 'Main');
  screen.appendChild(main);
  main.layoutSizingHorizontal = 'FIXED';
  main.resize(screen.width - 220, main.height);
  main.x = 220;
  main.y = 0;

  const header = AL('HORIZONTAL', 'Header', V.s16);
  header.fills = [paint(V.bgApp)];
  header.primaryAxisAlignItems = 'SPACE_BETWEEN';
  pad(header, null, V.s32);
  edge(header, 'bottom', paint(V.borderDefault));
  main.appendChild(header);
  header.layoutSizingHorizontal = 'FILL';
  header.layoutSizingVertical = 'FIXED';
  header.resize(header.width, 61);

  if (opts.crumbs) {
    const nav = AL('HORIZONTAL', 'Breadcrumb', V.s6);
    header.appendChild(nav);
    for (let i = 0; i < opts.crumbs.length; i += 1) {
      const last = i === opts.crumbs.length - 1;
      nav.appendChild(await txt(
        last ? opts.crumbs[i] : `${opts.crumbs[i]} ›`,
        last ? 'Nora/Body Strong/13' : 'Nora/Body/13',
        last ? V.textPrimary : V.textMuted,
        opts.crumbs[i]));
    }
  } else {
    header.appendChild(await txt(opts.title, 'Nora/Title/20', V.textPrimary, 'Title'));
  }

  const actions = AL('HORIZONTAL', 'Azioni', V.s8);
  header.appendChild(actions);

  const content = AL('VERTICAL', 'Content', V.s24);
  content.setBoundVariable('paddingLeft', V.s32);
  content.setBoundVariable('paddingRight', V.s32);
  content.paddingTop = 28;
  content.paddingBottom = 28;
  main.appendChild(content);
  content.layoutSizingHorizontal = 'FILL';

  return { main, header, actions, content };
}

/** Card: bordo, raggio 12, header separato da una riga e corpo con 20 di padding. */
async function card(parent, title, flush) {
  const c = AL('VERTICAL', title);
  c.fills = [paint(V.bgSurface)];
  c.strokes = [paint(V.borderDefault)];
  c.setBoundVariable('strokeWeight', V.stroke1);
  c.cornerRadius = 12;
  c.clipsContent = true;
  parent.appendChild(c);
  c.layoutSizingHorizontal = 'FILL';

  const head = AL('HORIZONTAL', 'Header', V.s16);
  head.primaryAxisAlignItems = 'SPACE_BETWEEN';
  pad(head, V.s16, V.s20);
  edge(head, 'bottom', paint(V.borderDefault));
  c.appendChild(head);
  head.layoutSizingHorizontal = 'FILL';
  head.appendChild(await txt(title, 'Nora/Heading/15', V.textPrimary, 'Title'));

  const body = AL('VERTICAL', 'Body');
  if (!flush) pad(body, V.s20);
  c.appendChild(body);
  body.layoutSizingHorizontal = 'FILL';

  return { card: c, head, body };
}

/**
 * Una riga di ClientList. `index > 0` disegna il separatore superiore, come
 * `.list > li + li`.
 */
async function clientRow(list, index, opts) {
  const row = AL('HORIZONTAL', opts.name, V.s12);
  pad(row, V.s12, V.s20);
  if (index > 0) edge(row, 'top', paint(V.pampas));
  list.appendChild(row);
  row.layoutSizingHorizontal = 'FILL';
  row.minHeight = 60;

  const av = AL('HORIZONTAL', 'Avatar', null, 'CENTER');
  av.fills = [paint(opts.tone === 'success' ? V.loafer : V.pampas)];
  av.primaryAxisAlignItems = 'CENTER';
  radius(av, V.rPill);
  row.appendChild(av);
  av.layoutSizingHorizontal = 'FIXED';
  av.layoutSizingVertical = 'FIXED';
  av.resize(34, 34);
  av.appendChild(await txt(opts.initials, 'Nora/Button/14',
    opts.tone === 'success' ? V.dell : V.grey, 'Initials'));

  const text = AL('VERTICAL', 'Testo');
  row.appendChild(text);
  text.layoutSizingHorizontal = 'FILL';
  text.appendChild(await txt(opts.name, 'Nora/Button/14', V.textPrimary, 'Name'));
  const meta = AL('HORIZONTAL', 'Meta', V.s8);
  text.appendChild(meta);
  meta.appendChild(await txt(opts.meta, 'Nora/Label/12', V.grey, 'Meta'));
  if (opts.warning) meta.appendChild(await txt(opts.warning, 'Nora/Label/12', V.warningFg, 'Warning'));

  if (opts.level != null) row.appendChild(levelMeter(opts.level));
  if (opts.chip) row.appendChild(await badge(opts.chip, 'neutral'));
  if (opts.action) row.appendChild(opts.action);

  return row;
}

/** LevelMeter: tre barre crescenti, tutte del colore del livello raggiunto. */
function levelMeter(level) {
  const meter = AL('HORIZONTAL', `Livello ${level}`, V.s4, 'MAX');
  pad(meter, null, V.s2);
  meter.primaryAxisSizingMode = 'AUTO';
  meter.counterAxisSizingMode = 'FIXED';
  meter.resize(meter.width, 24);
  const lit = level === 3 ? V.dell : level === 2 ? V.rustyNail : V.red;
  for (const [n, h] of [[1, 10], [2, 14], [3, 18]]) {
    const bar = figma.createRectangle();
    bar.name = `Barra ${n}`;
    bar.resize(4, h);
    bar.cornerRadius = 4;
    bar.fills = [paint(n <= level ? lit : V.cloud)];
    meter.appendChild(bar);
  }
  return meter;
}

/** TextField: 34 di default, 44 in taglia lg (form di accesso). */
async function textField(parent, opts) {
  const field = AL('VERTICAL', opts.label, V.s6);
  parent.appendChild(field);
  field.layoutSizingHorizontal = 'FILL';
  if (opts.label) field.appendChild(await txt(opts.label, 'Nora/Label Strong/12', V.textSecondary, 'Label'));

  const wrap = AL('HORIZONTAL', 'Input', V.s8);
  wrap.fills = [paint(V.bgSurface)];
  wrap.strokes = [paint(V.friarGray)];
  wrap.setBoundVariable('strokeWeight', V.stroke1);
  radius(wrap, V.r8);
  pad(wrap, null, V.s12);
  field.appendChild(wrap);
  wrap.layoutSizingHorizontal = 'FILL';
  wrap.layoutSizingVertical = 'FIXED';
  wrap.resize(wrap.width, opts.size === 'lg' ? 44 : 34);
  if (opts.icon) wrap.appendChild(icon(opts.icon, V.friarGray));
  const value = await txt(opts.value || opts.placeholder,
    opts.size === 'lg' ? 'Nora/Button/14' : 'Nora/Label/12',
    opts.value ? V.textPrimary : V.friarGray,
    opts.value ? 'Value' : 'Placeholder');
  wrap.appendChild(value);
  value.layoutSizingHorizontal = 'FILL';
  return field;
}
