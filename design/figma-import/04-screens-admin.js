// Login e Dashboard. Richiede `_prelude-admin.js` concatenato in testa.
//
// Idempotente: ricostruisce solo queste due schermate.

const NAMES = ['Login — /login', 'Dashboard — /admin'];
for (const child of [...section.children]) {
  if (NAMES.includes(child.name)) child.remove();
}

/* ================================================================== Login ===
 * Card da 380 centrata sulla cromatura scura. È la stessa schermata anche su
 * mobile: cambia solo il viewport, non il layout.
 */
const login = frame(NAMES[0], 60);
login.fills = [paint(V.bgChrome)];

const card380 = AL('VERTICAL', 'Card', V.s20);
card380.fills = [paint(V.bgSurface)];
card380.cornerRadius = 12;
pad(card380, V.s32, V.s24);
login.appendChild(card380);
card380.layoutSizingHorizontal = 'FIXED';
card380.resize(380, card380.height);
const modalShadow = (await figma.getLocalEffectStylesAsync())
  .find((s) => s.name === 'Nora/Shadow/Modal');
if (modalShadow) await card380.setEffectStyleIdAsync(modalShadow.id);

const loginBrand = AL('VERTICAL', 'Brand', V.s2, 'CENTER');
card380.appendChild(loginBrand);
loginBrand.layoutSizingHorizontal = 'FILL';
loginBrand.appendChild(await brand('Nora', 24, V.fs24, V.textPrimary, 'Wordmark'));
loginBrand.appendChild(await txt('Coaching & Nutrition', 'Nora/Body/13', V.textMuted, 'Tagline'));

const form = AL('VERTICAL', 'Form', V.s16);
card380.appendChild(form);
form.layoutSizingHorizontal = 'FILL';

await textField(form, { label: 'Email', placeholder: 'nome@esempio.it', icon: 'mail', size: 'lg' });
await textField(form, { label: 'Password', placeholder: '••••••••', icon: 'lock', size: 'lg' });

const rememberBlock = AL('VERTICAL', 'Ricordami', V.s2);
form.appendChild(rememberBlock);
rememberBlock.layoutSizingHorizontal = 'FILL';

const rememberRow = AL('HORIZONTAL', 'Scelta', V.s8);
rememberBlock.appendChild(rememberRow);
const check = figma.createFrame();
check.name = 'Checkbox on';
check.resize(16, 16);
check.cornerRadius = 3;
check.fills = [paint(V.blueViolet)];
rememberRow.appendChild(check);
check.layoutSizingHorizontal = 'FIXED';
check.layoutSizingVertical = 'FIXED';
rememberRow.appendChild(await txt('Ricordami su questo dispositivo', 'Nora/Body/13', V.textSecondary, 'Label'));

// padding-left: 24px — il suggerimento si allinea al testo, non alla checkbox.
const hintWrap = AL('HORIZONTAL', 'Hint', null);
pad(hintWrap, null, null, null, V.s24);
rememberBlock.appendChild(hintWrap);
hintWrap.appendChild(await txt(
  'Resterai connesso anche dopo aver chiuso l’app.',
  'Nora/Caption/11', V.textMuted, 'Hint'));

const submit = await button('Accedi', 'primary', 'lg');
form.appendChild(submit);
submit.layoutSizingHorizontal = 'FILL';

card380.x = Math.round((login.width - 380) / 2);
card380.y = Math.round((login.height - card380.height) / 2);

/* ============================================================== Dashboard ===*/
const dash = frame(NAMES[1], 1488);
await sidebar(dash, 'Dashboard');
const dashMain = await mainColumn(dash, { title: 'Dashboard' });
dashMain.actions.appendChild(await button('Nuova programmazione', 'primary'));

const kpiGrid = AL('HORIZONTAL', 'KPI', V.s12, 'MIN');
dashMain.content.appendChild(kpiGrid);
kpiGrid.layoutSizingHorizontal = 'FILL';

const KPIS = [
  ['Clienti attivi', '3', 'con una programmazione in corso', 'neutral'],
  ['Programmazioni attive', '2', 'assegnate ad almeno un cliente', 'neutral'],
  ['Sessioni questa settimana', '8', '+14% rispetto alla settimana scorsa', 'positive'],
  ['Schede in scadenza', '1', 'entro i prossimi 7 giorni', 'negative'],
];
for (const [label, value, caption, tone] of KPIS) {
  const kpi = AL('VERTICAL', label, V.s4);
  kpi.fills = [paint(V.bgSurface)];
  kpi.strokes = [paint(V.borderDefault)];
  kpi.setBoundVariable('strokeWeight', V.stroke1);
  kpi.cornerRadius = 12;
  kpi.primaryAxisAlignItems = 'CENTER';
  // 17/21: la card KPI è l'unico posto del design con questi valori.
  kpi.paddingTop = 17;
  kpi.paddingBottom = 17;
  kpi.paddingLeft = 21;
  kpi.paddingRight = 21;
  kpiGrid.appendChild(kpi);
  kpi.layoutSizingHorizontal = 'FILL';
  kpi.layoutSizingVertical = 'FIXED';
  kpi.resize(kpi.width, 102);
  kpi.appendChild(await txt(label, 'Nora/Body/13', V.grey, 'Label'));
  kpi.appendChild(await txt(value, 'Nora/Display/24', V.textPrimary, 'Value'));
  kpi.appendChild(await txt(caption, 'Nora/Label/12',
    tone === 'positive' ? V.successFg : tone === 'negative' ? V.dangerFg : V.grey, 'Caption'));
}

const split = AL('HORIZONTAL', 'Split', V.s20, 'MIN');
dashMain.content.appendChild(split);
split.layoutSizingHorizontal = 'FILL';
// .split aggiunge il suo margin-top 20 ai 24 di gap di .content.
split.setBoundVariable('paddingTop', V.s20);

// Entrambe le card prima di misurare: con una sola nello split, quella occupa
// tutta la riga e il grafico verrebbe disegnato largo il doppio.
const chartCard = await card(split, 'Andamento sessioni', false);
chartCard.head.appendChild(await txt('per settimana di programmazione', 'Nora/Caption/11', V.textFaint, 'Meta'));
const clientsCard = await card(split, 'Clienti recenti', true);
clientsCard.head.appendChild(await button('Vedi tutti', 'secondary'));

/* ---------------------------------------------------------------- grafico */
// Stilizzato: stessa lettura del LineChart Recharts, senza dipendenze.
const plot = figma.createFrame();
plot.name = 'Grafico — sessioni completate';
plot.fills = [];
plot.clipsContent = false;
chartCard.body.appendChild(plot);
plot.layoutSizingHorizontal = 'FILL';
plot.layoutSizingVertical = 'FIXED';
plot.resize(plot.width, 220);

const LEFT = 28, RIGHT = plot.width - 12, TOP = 8, BOTTOM = 188, MAX = 5;
const yOf = (v) => BOTTOM - (v / MAX) * (BOTTOM - TOP);

for (let v = 0; v <= MAX; v += 1) {
  const line = figma.createRectangle();
  line.name = `Griglia ${v}`;
  line.resize(RIGHT - LEFT, 1);
  line.fills = [paint(V.borderSubtle)];
  plot.appendChild(line);
  line.x = LEFT;
  line.y = Math.round(yOf(v));

  const tick = await txt(String(v), 'Nora/Caption/11', V.textFaint, `Y ${v}`);
  plot.appendChild(tick);
  tick.x = 8;
  tick.y = Math.round(yOf(v)) - 6;
}

const SERIES = [3, 4, 2, 5, 4];
const stepX = (RIGHT - LEFT) / (SERIES.length - 1);

const curve = figma.createVector();
curve.name = 'Completate';
curve.vectorPaths = [{
  windingRule: 'NONE',
  data: SERIES.map((v, i) =>
    `${i === 0 ? 'M' : 'L'} ${(i * stepX).toFixed(1)} ${(yOf(v) - TOP).toFixed(1)}`).join(' '),
}];
curve.fills = [];
curve.strokes = [paint(V.blueViolet)];
curve.strokeWeight = 2;
curve.strokeCap = 'ROUND';
curve.strokeJoin = 'ROUND';
plot.appendChild(curve);
curve.x = LEFT;
curve.y = TOP;

for (let i = 0; i < SERIES.length; i += 1) {
  const dot = figma.createEllipse();
  dot.name = `Punto S${i + 1}`;
  dot.resize(6, 6);
  dot.fills = [paint(V.blueViolet)];
  plot.appendChild(dot);
  dot.x = Math.round(LEFT + i * stepX - 3);
  dot.y = Math.round(yOf(SERIES[i]) - 3);

  const label = await txt(`S${i + 1}`, 'Nora/Caption/11', V.textFaint, `X S${i + 1}`);
  plot.appendChild(label);
  label.x = Math.round(LEFT + i * stepX - label.width / 2);
  label.y = 198;
}

/* -------------------------------------------------------- clienti recenti */
const CLIENTS = [
  { initials: 'MR', name: 'Martina Rossi', tone: 'success', meta: 'Giorno C · oggi', level: 3, chip: 'Sessione percepita positivamente' },
  { initials: 'GC', name: 'Giulia Conti', tone: 'success', meta: 'Giorno B · ieri', warning: 'scade tra 5 gg', level: 2, chip: 'Sessione nella norma' },
  { initials: 'AF', name: 'Alessia Ferrari', tone: 'success', meta: 'Giorno A · 3 gg fa', level: 1, chip: 'Sessione percepita come faticosa' },
  { initials: 'SB', name: 'Sara Bianchi', tone: 'neutral', meta: 'Scheda assegnata ieri', chip: 'Nuovo' },
  { initials: 'EG', name: 'Elena Greco', tone: 'neutral', meta: 'Nessuna programmazione attiva', chip: 'Nuovo' },
];
for (let i = 0; i < CLIENTS.length; i += 1) {
  await clientRow(clientsCard.body, i, CLIENTS[i]);
}

section.resizeWithoutConstraints(2976, 948);

return {
  login: login.id,
  loginCardHeight: card380.height,
  dashboard: dash.id,
  plotWidth: plot.width,
};
