// Editor programmazione e Assegna programmazione.
// Richiede `_prelude-admin.js` concatenato in testa.
//
// Idempotente: ricostruisce solo queste due schermate.

const NAMES = [
  'Editor programmazione — /admin/programmazioni/:id',
  'Assegna programmazione — /admin/assegna',
];
for (const child of [...section.children]) {
  if (NAMES.includes(child.name)) child.remove();
}

/* =============================================================== Editor ===*/
const editor = frame(NAMES[0], 5832);
const editorSidebar = await sidebar(editor, 'Programmazioni');
const eMain = await mainColumn(editor, { crumbs: ['Programmazioni', 'Fase Forza — Template'] });

const saveState = AL('HORIZONTAL', 'Stato salvataggio', V.s6);
pad(saveState, null, V.s8, null, null);
eMain.actions.appendChild(saveState);
saveState.appendChild(icon('check', V.textMuted, 14));
saveState.appendChild(await txt('Salvato', 'Nora/Label/12', V.textMuted, 'Label'));
eMain.actions.appendChild(await button('Torna alle programmazioni', 'secondary'));
eMain.actions.appendChild(await button('Salva', 'primary'));

// L'editor non usa il gap 24 di .content: impila le sezioni con margini propri.
eMain.content.setBoundVariable('itemSpacing', V.s20);

/* ---------------------------------------------------------- impostazioni */
const settings = AL('HORIZONTAL', 'Impostazioni', V.s16, 'MIN');
settings.fills = [paint(V.bgSurface)];
settings.strokes = [paint(V.borderDefault)];
settings.setBoundVariable('strokeWeight', V.stroke1);
radius(settings, V.r8);
pad(settings, V.s20);
eMain.content.appendChild(settings);
settings.layoutSizingHorizontal = 'FILL';

// grid 2fr / 1fr: il nome prende due terzi, la durata uno.
const nameCol = AL('VERTICAL', 'Nome', null);
settings.appendChild(nameCol);
nameCol.layoutSizingHorizontal = 'FILL';
await textField(nameCol, { label: 'Nome programmazione', value: 'Fase Forza — Template' });

const weeksCol = AL('VERTICAL', 'Durata', null);
settings.appendChild(weeksCol);
weeksCol.layoutSizingHorizontal = 'FIXED';
weeksCol.resize(Math.round((settings.width - 40 - 16) / 3), weeksCol.height);
await textField(weeksCol, { label: 'Durata programmazione', value: '8', adornment: 'settimane' });

/* -------------------------------------------------------------- day tabs */
const tabs = AL('HORIZONTAL', 'Giorni', V.s8);
pad(tabs, null, null, V.s4, null);
eMain.content.appendChild(tabs);
tabs.layoutSizingHorizontal = 'FILL';

for (const [label, active] of [
  ['Giorno A', false], ['Giorno B', false], ['Giorno C', true], ['Giorno D', false],
]) {
  const wrap = AL('HORIZONTAL', label, null);
  tabs.appendChild(wrap);

  const tab = AL('HORIZONTAL', 'Tab', null, 'CENTER');
  tab.primaryAxisAlignItems = 'CENTER';
  tab.fills = [paint(active ? V.darkGrey : V.bgSurface)];
  tab.strokes = [paint(active ? V.darkGrey : V.borderDefault)];
  tab.setBoundVariable('strokeWeight', V.stroke1);
  radius(tab, V.r8);
  pad(tab, null, V.s16);
  wrap.appendChild(tab);
  tab.layoutSizingVertical = 'FIXED';
  tab.resize(tab.width, 34);
  tab.appendChild(await txt(label, 'Nora/Body Strong/13',
    active ? V.textOnChrome : V.textSecondary, 'Label'));

  // Il pulsante di rimozione esiste solo sul giorno selezionato.
  if (active) {
    const remove = AL('HORIZONTAL', 'Rimuovi', null, 'CENTER');
    remove.fills = [paint(V.tuna)];
    remove.primaryAxisAlignItems = 'CENTER';
    remove.cornerRadius = 9;
    wrap.appendChild(remove);
    remove.layoutSizingHorizontal = 'FIXED';
    remove.layoutSizingVertical = 'FIXED';
    remove.resize(18, 18);
    remove.x = remove.x - 6;
    remove.appendChild(icon('x', V.textOnChrome, 10));
  }
}

const addDay = AL('HORIZONTAL', 'Aggiungi giorno', null, 'CENTER');
addDay.primaryAxisAlignItems = 'CENTER';
addDay.strokes = [paint(V.borderStrong)];
addDay.setBoundVariable('strokeWeight', V.stroke1);
addDay.dashPattern = [4, 4];
radius(addDay, V.r8);
pad(addDay, null, V.s12);
tabs.appendChild(addDay);
addDay.layoutSizingVertical = 'FIXED';
addDay.resize(addDay.width, 34);
addDay.appendChild(await txt('+ Giorno', 'Nora/Body Strong/13', V.textMuted, 'Label'));

/* --------------------------------------------------------------- blocchi */
const blocks = AL('VERTICAL', 'Blocchi', V.s12);
eMain.content.appendChild(blocks);
blocks.layoutSizingHorizontal = 'FILL';

/** WeekStrip: una pillola 143x48 per settimana, "serie x reps x +carico%". */
async function weekStrip(parent, weeks) {
  const strip = AL('HORIZONTAL', 'Settimane', V.s4);
  parent.appendChild(strip);
  strip.layoutSizingHorizontal = 'FILL';
  strip.clipsContent = true;

  for (const [n, sets, reps, load] of weeks) {
    const pill = AL('VERTICAL', `Sett. ${n}`, V.s2, 'CENTER');
    pill.primaryAxisAlignItems = 'CENTER';
    pill.fills = [paint(V.white)];
    pill.strokes = [paint(V.westar)];
    pill.setBoundVariable('strokeWeight', V.stroke1);
    radius(pill, V.r6);
    pad(pill, V.s5, V.s7);
    strip.appendChild(pill);
    pill.layoutSizingHorizontal = 'FIXED';
    pill.layoutSizingVertical = 'FIXED';
    pill.resize(143, 48);
    pill.appendChild(await txt(`Sett. ${n}`, 'Nora/Label/12', V.grey, 'Week'));

    const values = AL('HORIZONTAL', 'Valori', V.s2, 'CENTER');
    values.primaryAxisAlignItems = 'CENTER';
    pill.appendChild(values);
    values.layoutSizingVertical = 'FIXED';
    values.resize(values.width, 24);

    for (let i = 0; i < 3; i += 1) {
      if (i > 0) values.appendChild(await txt('x', 'Nora/Caption/11', V.grey, 'x'));
      const box = AL('HORIZONTAL', ['Serie', 'Ripetizioni', 'Carico'][i], V.s2, 'CENTER');
      box.primaryAxisAlignItems = 'CENTER';
      // Il campo carico è bianco perché è composito: "+" più il numero.
      box.fills = [paint(i === 2 ? V.white : V.offWhite)];
      box.strokes = [paint(V.westar)];
      box.setBoundVariable('strokeWeight', V.stroke1);
      radius(box, V.r6);
      values.appendChild(box);
      box.layoutSizingHorizontal = 'FIXED';
      box.layoutSizingVertical = 'FIXED';
      box.resize(36, 24);
      if (i === 2) box.appendChild(await txt('+', 'Nora/Caption/11', V.grey, 'Affix'));
      box.appendChild(await txt([sets, reps, load][i], 'Nora/Label/12', V.darkGrey, 'Value'));
    }
  }
  return strip;
}

/** ExerciseCard: grip, nome, carico base, rimozione, nota e strip settimane. */
async function exerciseCard(parent, opts) {
  const c = AL('VERTICAL', opts.name, V.s7);
  // Dentro un superset la card è bianca, così stacca dal tinto violetto.
  c.fills = [paint(opts.nested ? V.white : V.offWhite)];
  c.strokes = [paint(V.westar)];
  c.setBoundVariable('strokeWeight', V.stroke1);
  radius(c, V.r8);
  // 9/11: valori propri della card esercizio, fuori dalla scala di spacing.
  c.paddingTop = 9;
  c.paddingBottom = 9;
  c.paddingLeft = 11;
  c.paddingRight = 11;
  parent.appendChild(c);
  c.layoutSizingHorizontal = 'FILL';

  const head = AL('HORIZONTAL', 'Header', V.s8);
  head.primaryAxisAlignItems = 'SPACE_BETWEEN';
  c.appendChild(head);
  head.layoutSizingHorizontal = 'FILL';
  head.layoutSizingVertical = 'FIXED';
  head.resize(head.width, 20);

  const left = AL('HORIZONTAL', 'Sinistra', V.s8);
  head.appendChild(left);
  left.layoutSizingHorizontal = 'FILL';
  left.appendChild(icon('grip-vertical', V.cloud));
  left.appendChild(await txt(opts.name, 'Nora/Body Strong/13', V.darkGrey, 'Name'));

  const load = AL('HORIZONTAL', 'Carico', null, 'CENTER');
  load.primaryAxisAlignItems = 'CENTER';
  load.fills = [paint(V.white)];
  load.strokes = [paint(V.westar)];
  load.setBoundVariable('strokeWeight', V.stroke1);
  radius(load, V.r6);
  head.appendChild(load);
  load.layoutSizingHorizontal = 'FIXED';
  load.layoutSizingVertical = 'FIXED';
  load.resize(72, 20);
  load.appendChild(await txt(opts.load, 'Nora/Label/12',
    opts.load === 'Carico' ? V.grey : V.darkGrey, 'Value'));

  head.appendChild(iconButton('trash-2', V.friarGray, 20, 14));

  if (opts.note) {
    const noteRow = AL('HORIZONTAL', 'Nota', null);
    pad(noteRow, V.s4, null);
    c.appendChild(noteRow);
    noteRow.layoutSizingHorizontal = 'FILL';

    const note = AL('HORIZONTAL', 'Testo', null);
    note.fills = [paint(V.white)];
    note.strokes = [paint(V.westar)];
    note.setBoundVariable('strokeWeight', V.stroke1);
    radius(note, V.r6);
    pad(note, V.s6, V.s8);
    noteRow.appendChild(note);
    note.layoutSizingHorizontal = 'FILL';
    note.appendChild(await txt(opts.note, 'Nora/Label/12',
      opts.note === 'Note per il cliente…' ? V.grey : V.darkGrey, 'Value'));
  }

  await weekStrip(c, opts.weeks);
  return c;
}

await exerciseCard(blocks, {
  name: 'Panca piana bilanciere',
  load: '120 kg',
  note: 'Fermo di un secondo al petto.',
  weeks: [[1, '5', '6', '0'], [2, '5', '6', '2'], [3, '5', '5', '4'], [4, '5', '5', '6']],
});
await exerciseCard(blocks, {
  name: 'Lat machine presa larga',
  load: 'Carico',
  weeks: [[1, '4', '10', '0'], [2, '4', '10', '2'], [3, '4', '8', '4'], [4, '4', '8', '6']],
});

/* ------------------------------------------------------------- superset */
const superset = AL('VERTICAL', 'Superset A', V.s5);
superset.fills = [paint(V.titanWhite)];
radius(superset, V.r8);
superset.clipsContent = true;
edge(superset, 'left', paint(V.chetwodeBlue), 2);
blocks.appendChild(superset);
superset.layoutSizingHorizontal = 'FILL';

const ssHead = AL('HORIZONTAL', 'Header', V.s8);
ssHead.primaryAxisAlignItems = 'SPACE_BETWEEN';
pad(ssHead, V.s8, V.s8, null, V.s8);
superset.appendChild(ssHead);
ssHead.layoutSizingHorizontal = 'FILL';

const ssLeft = AL('HORIZONTAL', 'Sinistra', V.s8);
ssHead.appendChild(ssLeft);
ssLeft.appendChild(icon('grip-vertical', V.chetwodeBlue));
ssLeft.appendChild(await txt('Superset A', 'Nora/Label Strong/12', V.blueViolet, 'Title'));
ssHead.appendChild(iconButton('x', V.blueViolet, 20, 14));

const ssBody = AL('VERTICAL', 'Body', V.s4);
pad(ssBody, V.s8, V.s8, V.s8, V.s10);
edge(ssBody, 'left', paint(V.chetwodeBlue), 2);
superset.appendChild(ssBody);
ssBody.layoutSizingHorizontal = 'FILL';

await exerciseCard(ssBody, {
  name: 'Curl bilanciere EZ',
  load: '30 kg',
  nested: true,
  weeks: [[1, '3', '12', '0'], [2, '3', '12', '2'], [3, '3', '10', '4'], [4, '3', '10', '6']],
});
await exerciseCard(ssBody, {
  name: 'French press',
  load: '25 kg',
  nested: true,
  weeks: [[1, '3', '12', '0'], [2, '3', '12', '2'], [3, '3', '10', '4'], [4, '3', '10', '6']],
});

/* --------------------------------------------------------------- azioni */
const dayActions = AL('HORIZONTAL', 'Azioni giorno', V.s10);
pad(dayActions, V.s16, null, null, null);
eMain.content.appendChild(dayActions);
dayActions.layoutSizingHorizontal = 'FILL';

for (const [label, tone] of [['Aggiungi esercizio', 'neutral'], ['Aggiungi Superset', 'superset']]) {
  const action = AL('HORIZONTAL', label, V.s6);
  dayActions.appendChild(action);
  action.layoutSizingVertical = 'FIXED';
  action.resize(action.width, 20);

  const chip = AL('HORIZONTAL', 'Chip', null, 'CENTER');
  chip.fills = [paint(tone === 'superset' ? V.titanWhite : V.pampas)];
  chip.primaryAxisAlignItems = 'CENTER';
  chip.cornerRadius = 5;
  action.appendChild(chip);
  chip.layoutSizingHorizontal = 'FIXED';
  chip.layoutSizingVertical = 'FIXED';
  chip.resize(20, 20);
  chip.appendChild(icon('plus', tone === 'superset' ? V.chetwodeBlue : V.grey, 12));

  action.appendChild(await txt(label, 'Nora/Label/12',
    tone === 'superset' ? V.blueViolet : V.grey, 'Label'));
}

// L'editor è l'unica pagina admin più alta del viewport: il telaio prende
// l'altezza reale del contenuto invece di tagliare superset e azioni.
const editorHeight = Math.ceil(eMain.main.height);
editor.resize(1368, editorHeight);
editorSidebar.resize(220, editorHeight);

/* ============================================================== Assegna ===*/
const assign = frame(NAMES[1], 7260);
await sidebar(assign, 'Programmazioni');
const aMain = await mainColumn(assign, { crumbs: ['Programmazioni', 'Assegna programmazione'] });
aMain.actions.appendChild(await button('Torna alla dashboard', 'secondary'));
aMain.content.setBoundVariable('itemSpacing', V.s20);

// grid 2fr / 1fr / 1fr, allineata in basso: le tre colonne chiudono alla stessa
// linea di base anche se "Durata" non ha un campo ma solo un valore.
const config = AL('HORIZONTAL', 'Configurazione', V.s16, 'MAX');
config.fills = [paint(V.bgSurface)];
config.strokes = [paint(V.borderDefault)];
config.setBoundVariable('strokeWeight', V.stroke1);
radius(config, V.r8);
pad(config, V.s20);
aMain.content.appendChild(config);
config.layoutSizingHorizontal = 'FILL';

const quarter = Math.round((config.width - 40 - 32) / 4);

const programField = AL('VERTICAL', 'Programmazione', V.s6);
config.appendChild(programField);
programField.layoutSizingHorizontal = 'FILL';
programField.appendChild(await txt('Programmazione', 'Nora/Caption/11', V.textMuted, 'Label'));

const select = AL('HORIZONTAL', 'Select', V.s8);
select.fills = [paint(V.bgSurface)];
select.strokes = [paint(V.friarGray)];
select.setBoundVariable('strokeWeight', V.stroke1);
select.primaryAxisAlignItems = 'SPACE_BETWEEN';
radius(select, V.r8);
pad(select, null, V.s10);
programField.appendChild(select);
select.layoutSizingHorizontal = 'FILL';
select.layoutSizingVertical = 'FIXED';
select.resize(select.width, 35);
select.appendChild(await txt('Fase Forza — Template', 'Nora/Body/13', V.textPrimary, 'Value'));
select.appendChild(icon('chevron-down', V.friarGray));

const dateCol = AL('VERTICAL', 'Data di inizio', null);
config.appendChild(dateCol);
dateCol.layoutSizingHorizontal = 'FIXED';
dateCol.resize(quarter, dateCol.height);
await textField(dateCol, { label: 'Data di inizio', value: '01/09/2026' });

const summary = AL('VERTICAL', 'Durata', V.s6);
pad(summary, null, null, V.s8, null);
config.appendChild(summary);
summary.layoutSizingHorizontal = 'FIXED';
summary.resize(quarter, summary.height);
summary.appendChild(await txt('Durata', 'Nora/Caption/11', V.textMuted, 'Label'));
summary.appendChild(await txt('8 settimane', 'Nora/Body Strong/13', V.textPrimary, 'Value'));

const assignCard = await card(aMain.content, 'Clienti recenti', true);

const search = AL('HORIZONTAL', 'Cerca', V.s8);
search.fills = [paint(V.bgSurface)];
search.strokes = [paint(V.friarGray)];
search.setBoundVariable('strokeWeight', V.stroke1);
radius(search, V.r8);
pad(search, null, V.s12);
assignCard.head.appendChild(search);
search.layoutSizingHorizontal = 'FIXED';
search.layoutSizingVertical = 'FIXED';
search.resize(220, 34);
search.appendChild(icon('search', V.friarGray));
search.appendChild(await txt('Cerca clienti', 'Nora/Label/12', V.friarGray, 'Placeholder'));

const ASSIGN_ROWS = [
  { initials: 'MR', name: 'Martina Rossi', tone: 'success', meta: 'Giorno C · oggi', level: 3, done: true },
  { initials: 'GC', name: 'Giulia Conti', tone: 'success', meta: 'Giorno B · ieri', warning: 'scade tra 5 gg', level: 2 },
  { initials: 'AF', name: 'Alessia Ferrari', tone: 'success', meta: 'Giorno A · 3 gg fa', level: 1 },
  { initials: 'SB', name: 'Sara Bianchi', tone: 'neutral', meta: 'Scheda assegnata ieri', chip: 'Nuovo' },
  { initials: 'EG', name: 'Elena Greco', tone: 'neutral', meta: 'Nessuna programmazione attiva', chip: 'Nuovo' },
];
for (let i = 0; i < ASSIGN_ROWS.length; i += 1) {
  const r = ASSIGN_ROWS[i];
  await clientRow(assignCard.body, i, {
    ...r,
    // Una volta assegnata, il pulsante lascia il posto alla conferma.
    action: r.done ? await badge('Assegnata', 'success') : await button('Assegna', 'primary'),
  });
}

section.resizeWithoutConstraints(8688, 948);

return { editor: editor.id, editorHeight, assign: assign.id };
