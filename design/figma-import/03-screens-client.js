// Corpo delle schermate client rimanenti: Allenamento, Dieta, Impostazioni e
// il modale di feedback. Richiede `_prelude.js` concatenato in testa.
//
// Idempotente: ricostruisce solo le quattro schermate qui sotto.

const NAMES = [
  'Allenamento — /app/allenamento/:id',
  'Dieta — /app/dieta',
  'Impostazioni — /app/impostazioni',
  'Feedback — fine sessione',
];
for (const child of [...section.children]) {
  if (NAMES.includes(child.name)) child.remove();
}

/* ============================================================ Allenamento ===
 * WorkoutPage: schermo intero, senza tab bar, con il pulsante flottante
 * "Concludi sessione". Due card: un esercizio singolo e un superset.
 */
const workout = device(NAMES[0], 510);
await topBar(workout);

const wCol = AL('VERTICAL', 'Content', V.s12);
pad(wCol, V.s12, V.s20, null, V.s20);
workout.appendChild(wCol);
wCol.layoutSizingHorizontal = 'FIXED';
wCol.resize(390, wCol.height);
wCol.x = 0;
wCol.y = 56;

/* --------------------------------------------------------------- breadcrumb */
const crumb = AL('HORIZONTAL', 'Breadcrumb', V.s8);
crumb.primaryAxisAlignItems = 'SPACE_BETWEEN';
wCol.appendChild(crumb);
crumb.layoutSizingHorizontal = 'FILL';
crumb.layoutSizingVertical = 'FIXED';
crumb.resize(crumb.width, 32);

const crumbLeft = AL('HORIZONTAL', 'Crumb left', V.s8);
crumb.appendChild(crumbLeft);
crumbLeft.appendChild(iconButton('chevron-left', V.textSecondary, 24));

// LabelPair: etichetta normale + valore in 12 muted, come in WorkoutPage.
async function labelPair(label, value) {
  const p = AL('HORIZONTAL', `${label} ${value}`, V.s4, 'BASELINE');
  p.appendChild(await txt(label, 'Nora/Body/13', V.textPrimary, 'Label'));
  p.appendChild(await txt(value, 'Nora/Label/12', V.textMuted, 'Value'));
  return p;
}
crumbLeft.appendChild(await labelPair('Settimana', '4'));
crumbLeft.appendChild(await labelPair('Giorno', 'C'));
crumb.appendChild(await txt('3 Esercizi', 'Nora/Label/12', V.textMuted, 'Count'));

/* ------------------------------------------------------------ WorkoutBlock */
function setPill(n, current) {
  const p = AL('HORIZONTAL', `Set ${n}`, null, 'CENTER');
  p.fills = [paint(current ? V.blueViolet : V.titanWhite)];
  radius(p, V.r2);
  p.primaryAxisAlignItems = 'CENTER';
  p.primaryAxisSizingMode = 'FIXED';
  p.counterAxisSizingMode = 'FIXED';
  p.resize(24, 24);
  return p;
}

/** `.input` — 64x37, off-white on a westar hairline, value centred at 16. */
async function setInput(value, placeholder) {
  const box = AL('HORIZONTAL', 'Input', null, 'CENTER');
  box.fills = [paint(V.offWhite)];
  box.strokes = [paint(V.westar)];
  box.setBoundVariable('strokeWeight', V.stroke1);
  radius(box, V.r6);
  box.primaryAxisAlignItems = 'CENTER';
  box.primaryAxisSizingMode = 'FIXED';
  box.counterAxisSizingMode = 'FIXED';
  box.resize(64, 37);
  box.appendChild(await txt(value ?? placeholder, 'Nora/Heading/16',
    value ? V.darkGrey : V.grey, value ? 'Value' : 'Placeholder'));
  return box;
}

/** done → tick verde su trasparente; current → scuro; pending → westar. */
function confirmButton(state) {
  const b = AL('HORIZONTAL', `Confirm ${state}`, null, 'CENTER');
  b.primaryAxisAlignItems = 'CENTER';
  radius(b, V.r8);
  b.fills = state === 'done' ? []
    : [paint(state === 'current' ? V.darkGrey : V.westar)];
  b.primaryAxisSizingMode = 'FIXED';
  b.counterAxisSizingMode = 'FIXED';
  b.resize(32, 32);
  b.appendChild(icon('check', state === 'done' ? V.dell : V.offWhite));
  return b;
}

/**
 * Una card del workout. `members` è la lista dei nomi: uno solo per un
 * esercizio normale, due o più per un superset (che condivide pill e conferma
 * e impila un input per membro).
 */
async function workoutCard(opts) {
  const card = AL('VERTICAL', opts.title, V.s8);
  card.fills = [paint(V.bgSurface)];
  radius(card, V.r8);
  wCol.appendChild(card);
  card.layoutSizingHorizontal = 'FILL';

  if (opts.members.length > 1) {
    const head = AL('VERTICAL', 'Superset header', V.s4);
    pad(head, V.s8, V.s12);
    card.appendChild(head);
    head.layoutSizingHorizontal = 'FILL';
    head.appendChild(await txt(opts.title, 'Nora/Heading/16', V.darkGrey, 'Title'));

    const chips = AL('HORIZONTAL', 'Chips', V.s4);
    head.appendChild(chips);
    for (let i = 0; i < opts.members.length; i += 1) {
      if (i > 0) chips.appendChild(await txt('+', 'Nora/Caption/11', V.grey, 'Plus'));
      const chip = AL('HORIZONTAL', 'Chip', null, 'CENTER');
      chip.fills = [paint(V.offWhite)];
      radius(chip, V.r6);
      pad(chip, V.s4, V.s6);
      chips.appendChild(chip);
      chip.appendChild(await txt(opts.members[i], 'Nora/Caption/11', V.chicago, 'Name'));
    }
  } else {
    const head = AL('HORIZONTAL', 'Header', V.s8);
    head.primaryAxisAlignItems = 'SPACE_BETWEEN';
    pad(head, V.s8, V.s12);
    card.appendChild(head);
    head.layoutSizingHorizontal = 'FILL';
    head.layoutSizingVertical = 'FIXED';
    head.resize(head.width, 35);
    head.appendChild(await txt(opts.members[0], 'Nora/Heading/16', V.darkGrey, 'Title'));
    head.appendChild(await txt(opts.ordinal, 'Nora/Label/12', V.grey, 'Ordinal'));
  }

  const bodyCol = AL('VERTICAL', 'Body', V.s8);
  pad(bodyCol, null, V.s12, V.s12, V.s12);
  card.appendChild(bodyCol);
  bodyCol.layoutSizingHorizontal = 'FILL';

  if (opts.notes) {
    const bar = AL('HORIZONTAL', 'Notes', V.s8);
    bar.fills = [paint(V.titanWhite)];
    radius(bar, V.r8);
    bar.primaryAxisAlignItems = 'SPACE_BETWEEN';
    pad(bar, V.s8, V.s12, V.s8, V.s8);
    bodyCol.appendChild(bar);
    bar.layoutSizingHorizontal = 'FILL';
    bar.layoutSizingVertical = 'FIXED';
    bar.resize(bar.width, 32);

    const left = AL('HORIZONTAL', 'Left', V.s8);
    bar.appendChild(left);
    left.appendChild(icon('sticky-note', V.textAccent));
    left.appendChild(await txt('Note', 'Nora/Body Strong/13', V.textAccent, 'Label'));
    bar.appendChild(await txt('Visualizza', 'Nora/Body Strong/13', V.textAccent, 'Action'));
  }

  const table = AL('VERTICAL', 'Table', V.s8);
  bodyCol.appendChild(table);
  table.layoutSizingHorizontal = 'FILL';

  // Intestazione: Set 24 / Ripetizioni 64 / Peso 64 / colonna azione 32.
  const headRow = AL('HORIZONTAL', 'Head row', V.s8);
  headRow.primaryAxisAlignItems = 'SPACE_BETWEEN';
  table.appendChild(headRow);
  headRow.layoutSizingHorizontal = 'FILL';
  headRow.layoutSizingVertical = 'FIXED';
  headRow.resize(headRow.width, 24);
  for (const [label, width] of [['Set', 24], ['Ripetizioni', 64], ['Peso', 64], ['', 32]]) {
    const cell = AL('HORIZONTAL', label || 'Action', null, 'CENTER');
    cell.primaryAxisAlignItems = 'CENTER';
    headRow.appendChild(cell);
    cell.layoutSizingHorizontal = 'FIXED';
    cell.layoutSizingVertical = 'FIXED';
    cell.resize(width, 24);
    if (label) cell.appendChild(await txt(label, 'Nora/Label Strong/12', V.grey, 'Label'));
  }

  for (const round of opts.rounds) {
    const row = AL('HORIZONTAL', `Serie ${round.n}`, V.s8);
    row.primaryAxisAlignItems = 'SPACE_BETWEEN';
    table.appendChild(row);
    row.layoutSizingHorizontal = 'FILL';

    const pill = setPill(round.n, round.state === 'current');
    row.appendChild(pill);
    pill.appendChild(await txt(String(round.n), 'Nora/Label Strong/12',
      round.state === 'current' ? V.titanWhite : V.textAccent, 'n'));

    for (const field of ['reps', 'load']) {
      const stack = AL('VERTICAL', field === 'reps' ? 'Ripetizioni' : 'Peso', V.s4);
      row.appendChild(stack);
      stack.layoutSizingHorizontal = 'FIXED';
      stack.resize(64, stack.height);
      for (const cell of round[field]) {
        stack.appendChild(await setInput(cell.value, cell.placeholder));
      }
    }

    row.appendChild(confirmButton(round.state));
  }

  return card;
}

await workoutCard({
  title: 'Panca piana bilanciere',
  ordinal: 'Esercizio 1',
  members: ['Panca piana bilanciere'],
  notes: true,
  rounds: [
    { n: 1, state: 'done', reps: [{ value: '6' }], load: [{ value: '131' }] },
    { n: 2, state: 'current', reps: [{ value: '6' }], load: [{ value: '131' }] },
    { n: 3, state: 'pending', reps: [{ placeholder: '6' }], load: [{ placeholder: '130' }] },
  ],
});

await workoutCard({
  title: 'Superset A',
  members: ['Curl bilanciere EZ', 'French press'],
  notes: false,
  rounds: [
    {
      n: 1, state: 'done',
      reps: [{ value: '12' }, { value: '12' }],
      load: [{ value: '32.5' }, { value: '25' }],
    },
    {
      n: 2, state: 'current',
      reps: [{ value: '12' }, { placeholder: '12' }],
      load: [{ value: '32.5' }, { placeholder: '25' }],
    },
    {
      n: 3, state: 'pending',
      reps: [{ placeholder: '10' }, { placeholder: '10' }],
      load: [{ placeholder: '32.5' }, { placeholder: '25' }],
    },
  ],
});

/* ------------------------------------------------------------------- FAB */
const fab = AL('HORIZONTAL', 'Concludi sessione', V.s8, 'CENTER');
fab.fills = [paint(V.darkGrey)];
fab.primaryAxisAlignItems = 'CENTER';
radius(fab, V.r8);
workout.appendChild(fab);
fab.layoutSizingHorizontal = 'FIXED';
fab.layoutSizingVertical = 'FIXED';
fab.resize(350, 44);
fab.x = 20;
fab.y = 844 - 20 - 44;
const floatShadow = (await figma.getLocalEffectStylesAsync())
  .find((s) => s.name === 'Nora/Shadow/Float');
if (floatShadow) await fab.setEffectStyleIdAsync(floatShadow.id);
fab.appendChild(icon('dumbbell', V.textOnChrome));
fab.appendChild(await txt('Concludi sessione', 'Nora/Button/14', V.textOnChrome, 'Label'));

/* ================================================================== Dieta ===
 * Segnaposto onesto: la tab esiste, il piano alimentare non è ancora in app.
 */
const diet = device(NAMES[1], 960);
await topBar(diet);
await tabBar(diet, 'Dieta');

const dCol = contentColumn(diet, V.s12);
dCol.counterAxisAlignItems = 'CENTER';
pad(dCol, V.s40, V.s20);

const dIcon = AL('HORIZONTAL', 'Icon', null, 'CENTER');
dIcon.fills = [paint(V.bgAccentSubtle)];
dIcon.primaryAxisAlignItems = 'CENTER';
dIcon.cornerRadius = 32;
dCol.appendChild(dIcon);
dIcon.layoutSizingHorizontal = 'FIXED';
dIcon.layoutSizingVertical = 'FIXED';
dIcon.resize(64, 64);
dIcon.appendChild(icon('apple', V.blueViolet, 28));

dCol.appendChild(await txt('Dieta', 'Nora/Title/20', V.textPrimary, 'Title'));

const dBody = await txt(
  'Il tuo piano alimentare non è ancora disponibile in app. Appena Nora lo pubblica lo trovi qui, con i pasti della giornata e le quantità.',
  'Nora/Body/13', V.textMuted, 'Body',
);
dCol.appendChild(dBody);
dBody.textAlignHorizontal = 'CENTER';
dBody.layoutSizingHorizontal = 'FIXED';
dBody.resize(260, dBody.height);
dBody.layoutSizingVertical = 'HUG';

/* =========================================================== Impostazioni ===*/
const settings = device(NAMES[2], 1410);
await topBar(settings);
await tabBar(settings, 'Impostazioni');

const sCol = contentColumn(settings, V.s20);

const profile = AL('HORIZONTAL', 'Profilo', V.s12);
profile.fills = [paint(V.bgSurface)];
profile.strokes = [paint(V.borderDefault)];
profile.setBoundVariable('strokeWeight', V.stroke1);
radius(profile, V.r8);
pad(profile, V.s16);
sCol.appendChild(profile);
profile.layoutSizingHorizontal = 'FILL';

const bigAvatar = AL('HORIZONTAL', 'Avatar', null, 'CENTER');
bigAvatar.fills = [paint(V.tuna)];
bigAvatar.primaryAxisAlignItems = 'CENTER';
radius(bigAvatar, V.rPill);
profile.appendChild(bigAvatar);
bigAvatar.layoutSizingHorizontal = 'FIXED';
bigAvatar.layoutSizingVertical = 'FIXED';
bigAvatar.resize(34, 34);
bigAvatar.appendChild(await txt('MR', 'Nora/Button/14', V.offWhite, 'Initials'));

const profileText = AL('VERTICAL', 'Testo', V.s2);
profile.appendChild(profileText);
profileText.appendChild(await txt('Martina Rossi', 'Nora/Button/14', V.textPrimary, 'Name'));
profileText.appendChild(await txt('martina.rossi@example.com', 'Nora/Label/12', V.textFaint, 'Email'));

async function settingsGroup(title) {
  const group = AL('VERTICAL', title, V.s8);
  sCol.appendChild(group);
  group.layoutSizingHorizontal = 'FILL';
  const heading = await txt(title.toUpperCase(), 'Nora/Caption/11', V.textMuted, 'Title');
  group.appendChild(heading);
  // --letter-spacing-wide sul titolo di gruppo; se lo stile di testo lo blocca
  // non è un motivo per far fallire l'intera schermata.
  try { heading.letterSpacing = { unit: 'PIXELS', value: 0.4 }; } catch { /* ignore */ }
  return group;
}

const access = await settingsGroup('Accesso');
const rememberRow = AL('HORIZONTAL', 'Ricordami', V.s12, 'MIN');
rememberRow.fills = [paint(V.bgSurface)];
rememberRow.strokes = [paint(V.borderDefault)];
rememberRow.setBoundVariable('strokeWeight', V.stroke1);
radius(rememberRow, V.r8);
rememberRow.primaryAxisAlignItems = 'SPACE_BETWEEN';
pad(rememberRow, V.s12);
access.appendChild(rememberRow);
rememberRow.layoutSizingHorizontal = 'FILL';

const rowText = AL('VERTICAL', 'Testo', V.s4);
rememberRow.appendChild(rowText);
rowText.layoutSizingHorizontal = 'FILL';
rowText.appendChild(await txt('Ricordami su questo dispositivo', 'Nora/Body Strong/13', V.textPrimary, 'Label'));
const hint = await txt(
  'Resti collegato anche dopo aver chiuso l’app. Disattivalo su dispositivi condivisi.',
  'Nora/Caption/11', V.textMuted, 'Hint',
);
rowText.appendChild(hint);
hint.layoutSizingHorizontal = 'FILL';

// Switch acceso: pista blue-violet, pomello bianco a destra (left 3 + 18).
const sw = figma.createFrame();
sw.name = 'Switch on';
sw.resize(44, 26);
sw.fills = [paint(V.blueViolet)];
sw.setBoundVariable('topLeftRadius', V.rPill);
sw.setBoundVariable('topRightRadius', V.rPill);
sw.setBoundVariable('bottomLeftRadius', V.rPill);
sw.setBoundVariable('bottomRightRadius', V.rPill);
rememberRow.appendChild(sw);
sw.layoutSizingHorizontal = 'FIXED';
sw.layoutSizingVertical = 'FIXED';
const knob = figma.createEllipse();
knob.name = 'Knob';
knob.resize(20, 20);
knob.x = 21;
knob.y = 3;
knob.fills = [paint(V.white)];
sw.appendChild(knob);

const account = await settingsGroup('Account');
const signOut = await button('Esci', 'secondary', 'log-out');
account.appendChild(signOut);
signOut.layoutSizingHorizontal = 'FILL';

/* ================================================== Feedback (fine sessione) */
const modalScreen = device(NAMES[3], 1860);
await topBar(modalScreen);

// Sfondo: la schermata di allenamento sfocata dietro allo scrim.
const ghost = AL('VERTICAL', 'Allenamento (dietro)', V.s12);
pad(ghost, V.s12, V.s20);
modalScreen.appendChild(ghost);
ghost.layoutSizingHorizontal = 'FIXED';
ghost.resize(390, ghost.height);
ghost.x = 0;
ghost.y = 56;
for (const label of ['Panca piana bilanciere', 'Superset A']) {
  const stub = AL('VERTICAL', label, V.s8);
  stub.fills = [paint(V.bgSurface)];
  radius(stub, V.r8);
  pad(stub, V.s8, V.s12, V.s20, V.s12);
  ghost.appendChild(stub);
  stub.layoutSizingHorizontal = 'FILL';
  stub.appendChild(await txt(label, 'Nora/Heading/16', V.darkGrey, 'Title'));
  const line = figma.createRectangle();
  line.name = 'Righe';
  line.resize(200, 8);
  line.fills = [paint(V.westar)];
  line.cornerRadius = 4;
  stub.appendChild(line);
}

const scrim = figma.createRectangle();
scrim.name = 'Scrim';
scrim.resize(390, 844);
scrim.x = 0;
scrim.y = 0;
scrim.fills = [rgba(0, 0, 0, 0.2)];
modalScreen.appendChild(scrim);

// Dialog centrato: 390 - 2x24 di padding dello scrim = 342.
const dialog = AL('VERTICAL', 'Dialog', V.s16);
dialog.fills = [paint(V.bgSurface)];
dialog.cornerRadius = 12;
pad(dialog, V.s20);
modalScreen.appendChild(dialog);
dialog.layoutSizingHorizontal = 'FIXED';
dialog.resize(342, dialog.height);
const modalShadow = (await figma.getLocalEffectStylesAsync())
  .find((s) => s.name === 'Nora/Shadow/Modal');
if (modalShadow) await dialog.setEffectStyleIdAsync(modalShadow.id);

const dHeader = AL('HORIZONTAL', 'Header', V.s12);
dHeader.primaryAxisAlignItems = 'SPACE_BETWEEN';
dialog.appendChild(dHeader);
dHeader.layoutSizingHorizontal = 'FILL';
const titles = AL('HORIZONTAL', 'Titoli', V.s8, 'BASELINE');
dHeader.appendChild(titles);
titles.appendChild(await txt('Come è andata?', 'Nora/Heading/16', V.textPrimary, 'Title'));
titles.appendChild(await txt('Facoltativo', 'Nora/Label Strong/12', V.grey, 'Subtitle'));
dHeader.appendChild(iconButton('x', V.textPrimary, 24));

/** Un gruppo di scelte segmentate: ogni pillola occupa la stessa frazione. */
async function choiceGroup(legend, options, activeIndex) {
  const group = AL('VERTICAL', legend, V.s8);
  dialog.appendChild(group);
  group.layoutSizingHorizontal = 'FILL';
  group.appendChild(await txt(legend, 'Nora/Label Strong/12', V.grey, 'Legend'));

  const choices = AL('HORIZONTAL', 'Choices', V.s4);
  group.appendChild(choices);
  choices.layoutSizingHorizontal = 'FILL';

  for (let i = 0; i < options.length; i += 1) {
    const active = i === activeIndex;
    const chip = AL('HORIZONTAL', options[i], null, 'CENTER');
    chip.fills = [paint(active ? V.blueViolet : V.offWhite)];
    chip.strokes = [paint(active ? V.blueViolet : V.borderDefault)];
    chip.setBoundVariable('strokeWeight', V.stroke1);
    radius(chip, V.r6);
    chip.primaryAxisAlignItems = 'CENTER';
    pad(chip, V.s8, V.s12);
    choices.appendChild(chip);
    chip.layoutSizingHorizontal = 'FILL';
    chip.appendChild(await txt(options[i], 'Nora/Label Strong/12',
      active ? V.titanWhite : V.chicago, 'Label'));
  }
  return group;
}

await choiceGroup('Livello di energia', ['Bassa', 'Media', 'Alta'], 1);
await choiceGroup('Recupero', ['Completo', 'Parziale', 'Assente'], -1);

const tagGroup = AL('VERTICAL', 'Come ti sei sentita?', V.s8);
dialog.appendChild(tagGroup);
tagGroup.layoutSizingHorizontal = 'FILL';
tagGroup.appendChild(await txt('Come ti sei sentita?', 'Nora/Label Strong/12', V.grey, 'Legend'));

// Le etichette sono quelle vere di `feedback_tags`.
const TAGS = [
  ['💪', 'Gambe/braccia distrutte', false],
  ['✨', 'Mi sono sentita bene', true],
  ['🩹', 'Qualcosa mi faceva male', false],
];
for (const [emoji, label, selected] of TAGS) {
  const option = AL('HORIZONTAL', label, V.s10);
  option.fills = [paint(selected ? V.titanWhite : V.bgSurface)];
  option.strokes = [paint(selected ? V.chetwodeBlue : V.borderDefault)];
  option.setBoundVariable('strokeWeight', V.stroke1);
  radius(option, V.r8);
  pad(option, V.s10, V.s12);
  tagGroup.appendChild(option);
  option.layoutSizingHorizontal = 'FILL';

  const box = figma.createFrame();
  box.name = selected ? 'Checkbox on' : 'Checkbox off';
  box.resize(14, 14);
  box.cornerRadius = 3;
  box.fills = selected ? [paint(V.blueViolet)] : [paint(V.white)];
  box.strokes = [paint(selected ? V.blueViolet : V.westar)];
  box.strokeWeight = 1;
  option.appendChild(box);
  box.layoutSizingHorizontal = 'FIXED';
  box.layoutSizingVertical = 'FIXED';

  option.appendChild(await txt(emoji, 'Nora/Body/13', V.textPrimary, 'Emoji'));
  option.appendChild(await txt(label, 'Nora/Body/13', V.textPrimary, 'Label'));
}

const footer = AL('HORIZONTAL', 'Footer', V.s8);
footer.primaryAxisAlignItems = 'MAX';
dialog.appendChild(footer);
footer.layoutSizingHorizontal = 'FILL';
footer.appendChild(await button('Concludi sessione', 'primary', 'dumbbell'));

// Centrato sullo scrim solo dopo che l'altezza è nota.
dialog.x = 24;
dialog.y = Math.round((844 - dialog.height) / 2);

/* -------------------------------------------------------------- pulizia --- */
// Stili di testo orfani di un tentativo precedente: solo i "Nora/..." sono i nostri.
let removed = 0;
for (const style of await figma.getLocalTextStylesAsync()) {
  if (!style.name.startsWith('Nora/')) { style.remove(); removed += 1; }
}

section.resizeWithoutConstraints(2310, 1024);

return {
  workout: workout.id,
  workoutContentBottom: wCol.y + wCol.height,
  diet: diet.id,
  settings: settings.id,
  feedback: modalScreen.id,
  dialogHeight: dialog.height,
  strayTextStylesRemoved: removed,
};
