// Schermata "Sessione" (/app) — 390x844, sezione "04 Screens — Client".
//
// È la home del cliente: da qui si naviga tutta la programmazione, perché la
// pagina Storico non esiste più. Contiene navigatore settimane, card della
// prossima sessione e una fisarmonica per giorno.
//
// Ogni riempimento, testo, raggio, padding e gap è agganciato alle variabili
// Nora: cambiando un token, la schermata segue.
//
// Pass this body to use_figma as-is. Lo script è idempotente: rimuove la
// versione precedente della schermata prima di ricostruirla.

const page = await figma.getNodeByIdAsync('210:40');
await figma.setCurrentPageAsync(page);
const section = await figma.getNodeByIdAsync('218:5');

for (const child of [...section.children]) {
  if (child.name === 'Sessione — /app') child.remove();
}

await figma.loadFontAsync({ family: 'Mina', style: 'Regular' });
await figma.loadFontAsync({ family: 'Roboto', style: 'Regular' });
await figma.loadFontAsync({ family: 'Roboto', style: 'Medium' });
await figma.loadFontAsync({ family: 'Roboto', style: 'Italic' });

const gv = (id) => figma.variables.getVariableByIdAsync(id);
const V = {
  bgApp: await gv('VariableID:213:3'), bgSurface: await gv('VariableID:213:4'),
  bgAccentSubtle: await gv('VariableID:213:6'), bgChrome: await gv('VariableID:213:7'),
  textPrimary: await gv('VariableID:213:8'), textSecondary: await gv('VariableID:213:9'),
  textMuted: await gv('VariableID:213:10'), textFaint: await gv('VariableID:213:11'),
  textOnChrome: await gv('VariableID:213:12'), textAccent: await gv('VariableID:213:13'),
  textOnAccent: await gv('VariableID:213:14'),
  borderDefault: await gv('VariableID:213:15'), borderSubtle: await gv('VariableID:213:16'),
  borderAccent: await gv('VariableID:213:18'),
  tuna: await gv('VariableID:212:16'), darkGrey: await gv('VariableID:212:15'),
  blueViolet: await gv('VariableID:212:21'), titanWhite: await gv('VariableID:212:19'),
  white: await gv('VariableID:212:8'), black: await gv('VariableID:212:9'),
  r2: await gv('VariableID:214:17'), r6: await gv('VariableID:214:18'),
  r8: await gv('VariableID:214:19'), r16: await gv('VariableID:214:20'),
  s4: await gv('VariableID:214:3'), s6: await gv('VariableID:214:5'),
  s8: await gv('VariableID:214:7'), s10: await gv('VariableID:214:8'),
  s12: await gv('VariableID:214:9'), s20: await gv('VariableID:214:11'),
  s40: await gv('VariableID:214:14'),
  stroke1: await gv('VariableID:214:15'), stroke2: await gv('VariableID:214:16'),
};

const S = {};
for (const s of await figma.getLocalTextStylesAsync()) S[s.name] = s;

const paint = (v) => figma.variables.setBoundVariableForPaint(
  { type: 'SOLID', color: { r: 0, g: 0, b: 0 } }, 'color', v);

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

// Placeholder icon: the layer name is the key back to the lucide import.
function icon(name, colorVar) {
  const f = figma.createFrame();
  f.name = `icon/${name}`;
  f.resize(16, 16);
  f.fills = [];
  f.strokes = [paint(colorVar)];
  f.strokeWeight = 1;
  f.dashPattern = [2, 2];
  f.cornerRadius = 2;
  return f;
}

// `.weekArrow` is a 32x32 tap target around a 16px glyph — the box is
// transparent at rest, but it is what puts the chevrons where the app has them.
function iconButton(name, colorVar) {
  const btn = figma.createAutoLayout('HORIZONTAL', { name: `Arrow ${name}` });
  btn.fills = [];
  btn.primaryAxisAlignItems = 'CENTER';
  btn.counterAxisAlignItems = 'CENTER';
  radius(btn, V.r6);
  btn.primaryAxisSizingMode = 'FIXED';
  btn.counterAxisSizingMode = 'FIXED';
  btn.resize(32, 32);
  btn.appendChild(icon(name, colorVar));
  return btn;
}

/* ------------------------------------------------------------ device frame */
const screen = figma.createFrame();
screen.name = 'Sessione — /app';
screen.resize(390, 844);
screen.fills = [paint(V.bgApp)];
screen.clipsContent = true;
section.appendChild(screen);
screen.x = 60;
screen.y = 90;

/* ----------------------------------------------------------------- top bar */
const topBar = figma.createAutoLayout('HORIZONTAL', { name: 'Top bar' });
topBar.fills = [paint(V.bgChrome)];
topBar.counterAxisAlignItems = 'CENTER';
topBar.primaryAxisAlignItems = 'SPACE_BETWEEN';
topBar.setBoundVariable('paddingLeft', V.s8);
topBar.setBoundVariable('paddingRight', V.s12);
screen.appendChild(topBar);
topBar.layoutSizingHorizontal = 'FIXED';
topBar.layoutSizingVertical = 'FIXED';
topBar.resize(390, 56);

const brand = figma.createAutoLayout('VERTICAL', { name: 'Brand' });
brand.fills = [];
brand.setBoundVariable('itemSpacing', V.s4);
topBar.appendChild(brand);
brand.appendChild(await txt('Nora', 'Nora/Brand/Wordmark', V.textOnChrome, 'Wordmark'));
brand.appendChild(await txt('Coaching & Nutrition', 'Nora/Body/13', V.textFaint, 'Tagline'));

const account = figma.createAutoLayout('HORIZONTAL', { name: 'Account' });
account.fills = [];
account.counterAxisAlignItems = 'CENTER';
account.setBoundVariable('itemSpacing', V.s10);
topBar.appendChild(account);

const avatar = figma.createAutoLayout('HORIZONTAL', { name: 'Avatar' });
avatar.fills = [paint(V.tuna)];
avatar.primaryAxisAlignItems = 'CENTER';
avatar.counterAxisAlignItems = 'CENTER';
radius(avatar, V.r16);
account.appendChild(avatar);
avatar.layoutSizingHorizontal = 'FIXED';
avatar.layoutSizingVertical = 'FIXED';
avatar.resize(32, 32);
avatar.appendChild(await txt('MR', 'Nora/Body Strong/13', V.textOnChrome, 'Initials'));
account.appendChild(await txt('Esci', 'Nora/Label/12', V.textFaint, 'Esci'));

/* ---------------------------------------------------------- content column */
// 350px wide and centred (--mobile-content-width), with the 12px inset that
// SessionePage adds on top of it, and the layout's 16px top padding.
const content = figma.createAutoLayout('VERTICAL', { name: 'Content' });
content.fills = [];
content.setBoundVariable('itemSpacing', V.s12);
content.setBoundVariable('paddingLeft', V.s12);
content.setBoundVariable('paddingRight', V.s12);
screen.appendChild(content);
content.layoutSizingHorizontal = 'FIXED';
content.resize(350, content.height);
content.x = 20;
content.y = 72;

const header = figma.createAutoLayout('VERTICAL', { name: 'Programme header' });
header.fills = [];
header.counterAxisAlignItems = 'CENTER';
header.setBoundVariable('itemSpacing', V.s12);
content.appendChild(header);
header.layoutSizingHorizontal = 'FILL';
header.appendChild(await txt('Fase Forza — Template', 'Nora/Heading/15', V.textSecondary, 'Programme'));

const weekNav = figma.createAutoLayout('HORIZONTAL', { name: 'Week navigator' });
weekNav.fills = [];
weekNav.counterAxisAlignItems = 'CENTER';
weekNav.primaryAxisAlignItems = 'SPACE_BETWEEN';
header.appendChild(weekNav);
weekNav.layoutSizingHorizontal = 'FILL';
weekNav.layoutSizingVertical = 'FIXED';
weekNav.resize(weekNav.width, 32);
weekNav.appendChild(iconButton('chevron-left', V.textMuted));
weekNav.appendChild(await txt('Settimana 4', 'Nora/Label/12', V.textMuted, 'Week'));
weekNav.appendChild(iconButton('chevron-right', V.textMuted));

/* -------------------------------------------------- "Prossima sessione" card */
const nextCard = figma.createAutoLayout('VERTICAL', { name: 'Prossima sessione' });
nextCard.fills = [paint(V.bgSurface)];
nextCard.strokes = [paint(V.borderAccent)];
nextCard.setBoundVariable('strokeWeight', V.stroke1);
radius(nextCard, V.r8);
nextCard.setBoundVariable('paddingLeft', V.s20);
nextCard.setBoundVariable('paddingRight', V.s20);
nextCard.setBoundVariable('paddingTop', V.s12);
nextCard.setBoundVariable('paddingBottom', V.s12);
nextCard.setBoundVariable('itemSpacing', V.s10);
content.appendChild(nextCard);
nextCard.layoutSizingHorizontal = 'FILL';
nextCard.appendChild(await txt('Prossima sessione', 'Nora/Title/20', V.textAccent, 'Title'));
nextCard.appendChild(await txt('Giorno C', 'Nora/Body Strong/13', V.textPrimary, 'Day'));

const cta = figma.createAutoLayout('HORIZONTAL', { name: 'Inizia allenamento' });
cta.fills = [paint(V.darkGrey)];
cta.counterAxisAlignItems = 'CENTER';
cta.primaryAxisAlignItems = 'CENTER';
radius(cta, V.r8);
cta.setBoundVariable('paddingLeft', V.s20);
cta.setBoundVariable('paddingRight', V.s20);
cta.setBoundVariable('itemSpacing', V.s8);
nextCard.appendChild(cta);
cta.layoutSizingVertical = 'FIXED';
cta.resize(cta.width, 35);
cta.appendChild(icon('dumbbell', V.textOnChrome));
cta.appendChild(await txt('Inizia allenamento', 'Nora/Button/14', V.textOnChrome, 'Label'));

/* ------------------------------------------------------------- day accordions */
// Collapsed header. `tone` picks the resting surface: completed and in-progress
// days sit on the accent tint, untouched days on plain white.
async function dayHeader(label, status, tone, rounded) {
  const row = figma.createAutoLayout('HORIZONTAL', { name: `Giorno ${label}` });
  row.fills = [paint(tone === 'accent' ? V.bgAccentSubtle : V.bgSurface)];
  if (tone !== 'accent') {
    row.strokes = [paint(V.borderDefault)];
    row.setBoundVariable('strokeWeight', V.stroke1);
  }
  if (rounded === 'top') {
    row.setBoundVariable('topLeftRadius', V.r8);
    row.setBoundVariable('topRightRadius', V.r8);
  } else {
    radius(row, V.r8);
  }
  row.counterAxisAlignItems = 'CENTER';
  row.primaryAxisAlignItems = 'SPACE_BETWEEN';
  row.setBoundVariable('paddingLeft', V.s12);
  row.setBoundVariable('paddingRight', V.s12);
  row.setBoundVariable('paddingTop', V.s12);
  row.setBoundVariable('paddingBottom', V.s12);

  const left = figma.createAutoLayout('HORIZONTAL', { name: 'Label' });
  left.fills = [];
  left.counterAxisAlignItems = 'CENTER';
  left.setBoundVariable('itemSpacing', V.s20);
  row.appendChild(left);
  left.appendChild(await txt(`Giorno ${label}`, 'Nora/Body Strong/13', V.textPrimary, 'Day'));

  if (status) {
    const st = figma.createAutoLayout('HORIZONTAL', { name: 'Status' });
    st.fills = [];
    st.counterAxisAlignItems = 'CENTER';
    st.setBoundVariable('itemSpacing', V.s8);
    left.appendChild(st);
    st.appendChild(await txt(
      status,
      'Nora/Label Italic/12',
      status === 'Completato' ? V.textAccent : V.textSecondary,
      'Status',
    ));
    if (status === 'Completato') st.appendChild(icon('check', V.textAccent));
  }

  row.appendChild(icon(rounded === 'top' ? 'chevron-up' : 'chevron-down', V.textSecondary));
  return row;
}

// One logged exercise inside the expanded day.
async function exerciseRow(ordinal, name, sets, doneUpTo, reps, load) {
  const wrap = figma.createAutoLayout('VERTICAL', { name: `Esercizio ${ordinal}` });
  wrap.fills = [];
  wrap.setBoundVariable('itemSpacing', V.s8);

  wrap.appendChild(await txt(`Esercizio ${ordinal}`, 'Nora/Micro/10', V.textSecondary, 'Ordinal'));
  wrap.appendChild(await txt(name, 'Nora/Body Strong/13', V.textPrimary, 'Name'));

  const row = figma.createAutoLayout('HORIZONTAL', { name: 'Sets' });
  row.fills = [];
  row.counterAxisAlignItems = 'CENTER';
  row.primaryAxisAlignItems = 'SPACE_BETWEEN';
  wrap.appendChild(row);

  const pills = figma.createAutoLayout('HORIZONTAL', { name: 'Pills' });
  pills.fills = [];
  pills.setBoundVariable('itemSpacing', V.s8);
  row.appendChild(pills);

  for (let i = 1; i <= sets; i += 1) {
    const done = i <= doneUpTo;
    const pill = figma.createAutoLayout('HORIZONTAL', { name: `Set ${i}` });
    pill.fills = [paint(done ? V.blueViolet : V.titanWhite)];
    radius(pill, V.r2);
    pill.primaryAxisAlignItems = 'CENTER';
    pill.counterAxisAlignItems = 'CENTER';
    pills.appendChild(pill);
    pill.layoutSizingHorizontal = 'FIXED';
    pill.layoutSizingVertical = 'FIXED';
    pill.resize(24, 24);
    pill.appendChild(await txt(String(i), 'Nora/Label Strong/12',
      done ? V.textOnAccent : V.textAccent, 'n'));
  }

  const inputs = figma.createAutoLayout('HORIZONTAL', { name: 'Values' });
  inputs.fills = [];
  inputs.setBoundVariable('itemSpacing', V.s8);
  row.appendChild(inputs);

  for (const [value, unit] of [[reps, 'Ripetizioni'], [load, 'Kg']]) {
    const box = figma.createAutoLayout('HORIZONTAL', { name: unit });
    box.fills = [paint(V.bgApp)];
    radius(box, V.r6);
    box.counterAxisAlignItems = 'CENTER';
    box.setBoundVariable('paddingLeft', V.s6);
    box.setBoundVariable('paddingRight', V.s6);
    box.setBoundVariable('paddingTop', V.s4);
    box.setBoundVariable('paddingBottom', V.s4);
    box.setBoundVariable('itemSpacing', V.s4);
    inputs.appendChild(box);
    box.appendChild(await txt(value, 'Nora/Label/12', V.textPrimary, 'Value'));
    box.appendChild(await txt(unit, 'Nora/Caption/11', V.textFaint, 'Unit'));
  }

  return wrap;
}

content.appendChild(await dayHeader('A', 'Completato', 'accent'));
content.appendChild(await dayHeader('B', 'Completato', 'accent'));

// Giorno C is the day in progress: header + expanded body.
const openDay = figma.createAutoLayout('VERTICAL', { name: 'Giorno C — aperto' });
openDay.fills = [];
content.appendChild(openDay);
openDay.layoutSizingHorizontal = 'FILL';

const openHeader = await dayHeader('C', 'In corso', 'accent', 'top');
openDay.appendChild(openHeader);
openHeader.layoutSizingHorizontal = 'FILL';

const body = figma.createAutoLayout('VERTICAL', { name: 'Esercizi' });
body.fills = [paint(V.bgSurface)];
body.strokes = [paint(V.borderSubtle)];
body.setBoundVariable('strokeWeight', V.stroke1);
body.setBoundVariable('bottomLeftRadius', V.r8);
body.setBoundVariable('bottomRightRadius', V.r8);
body.setBoundVariable('paddingLeft', V.s8);
body.setBoundVariable('paddingRight', V.s8);
body.setBoundVariable('paddingTop', V.s8);
body.setBoundVariable('paddingBottom', V.s8);
body.setBoundVariable('itemSpacing', V.s10);
openDay.appendChild(body);
body.layoutSizingHorizontal = 'FILL';

// Quattro esercizi: è quanto entra nel viewport insieme a Giorno D, così la
// schermata mostra anche lo stato "giorno non iniziato" senza tagliarlo.
const EXERCISES = [
  ['1', 'Panca piana bilanciere', 5, 2, '6', '131'],
  ['2', 'Lat machine presa larga', 4, 2, '10', '61.5'],
  ['3', 'Military press manubri', 4, 2, '10', '17'],
  ['4', 'Curl bilanciere EZ', 3, 2, '12', '32.5'],
];
for (const e of EXERCISES) {
  const row = await exerciseRow(...e);
  body.appendChild(row);
  row.layoutSizingHorizontal = 'FILL';
}

const dayD = await dayHeader('D', null, 'surface');
content.appendChild(dayD);
dayD.layoutSizingHorizontal = 'FILL';

for (const child of content.children) {
  if (child.layoutSizingHorizontal !== 'FILL') child.layoutSizingHorizontal = 'FILL';
}

/* ----------------------------------------------------------------- tab bar */
const tabBar = figma.createAutoLayout('HORIZONTAL', { name: 'Tab bar' });
tabBar.fills = [paint(V.white)];
tabBar.primaryAxisAlignItems = 'SPACE_BETWEEN';
tabBar.counterAxisAlignItems = 'CENTER';
tabBar.setBoundVariable('paddingLeft', V.s40);
tabBar.setBoundVariable('paddingRight', V.s40);
tabBar.setBoundVariable('paddingBottom', V.s20);
screen.appendChild(tabBar);
tabBar.layoutSizingHorizontal = 'FIXED';
tabBar.layoutSizingVertical = 'FIXED';
// 72, non il token --tabbar-height (64): quello riserva solo lo spazio in fondo
// al contenuto. La barra vera è alta quanto il suo contenuto — icona 16 + gap 10
// + etichetta 10 + 8/8 di padding = 52 — più i 20 di inset inferiore.
tabBar.resize(390, 72);
tabBar.x = 0;
tabBar.y = 844 - 72;

const navShadow = (await figma.getLocalEffectStylesAsync()).find(s => s.name === 'Nora/Shadow/Nav');
if (navShadow) await tabBar.setEffectStyleIdAsync(navShadow.id);

// Only three tabs: Sessione, Dieta, Impostazioni. There is no Storico.
for (const [iconName, label, active] of [
  ['dumbbell', 'Sessione', true],
  ['apple', 'Dieta', false],
  ['settings', 'Impostazioni', false],
]) {
  const tab = figma.createAutoLayout('VERTICAL', { name: label });
  tab.fills = [];
  tab.counterAxisAlignItems = 'CENTER';
  tab.primaryAxisAlignItems = 'CENTER';
  tab.setBoundVariable('itemSpacing', V.s10);
  tab.setBoundVariable('paddingTop', V.s8);
  tab.setBoundVariable('paddingBottom', V.s8);
  if (active) {
    tab.strokes = [paint(V.black)];
    tab.setBoundVariable('strokeWeight', V.stroke2);
    tab.strokeTopWeight = 2;
    tab.strokeBottomWeight = 0;
    tab.strokeLeftWeight = 0;
    tab.strokeRightWeight = 0;
  }
  tabBar.appendChild(tab);
  tab.layoutSizingHorizontal = 'FIXED';
  tab.resize(44, tab.height);
  // `.tab` is 44px wide but the label is allowed to run past it — clipping is
  // what cut "Impostazioni" in half.
  tab.clipsContent = false;
  tab.appendChild(icon(iconName, active ? V.textPrimary : V.textFaint));
  tab.appendChild(await txt(label, 'Nora/Micro/10', active ? V.textPrimary : V.textFaint, 'Label'));
}

// contentBottom deve restare sopra la tab bar (780), altrimenti Giorno D si taglia.
return {
  screenId: screen.id,
  exercises: EXERCISES.length,
  contentBottom: content.y + content.height,
};
