// Clienti e Programmazioni. Richiede `_prelude-admin.js` concatenato in testa.
//
// Idempotente: ricostruisce solo queste due schermate.

const NAMES = ['Clienti — /admin/clienti', 'Programmazioni — /admin/programmazioni'];
for (const child of [...section.children]) {
  if (NAMES.includes(child.name)) child.remove();
}

/** Il campo di ricerca che vive nell'header di una Card. */
async function searchField(head, placeholder) {
  const wrap = AL('HORIZONTAL', 'Cerca', V.s8);
  wrap.fills = [paint(V.bgSurface)];
  wrap.strokes = [paint(V.friarGray)];
  wrap.setBoundVariable('strokeWeight', V.stroke1);
  radius(wrap, V.r8);
  pad(wrap, null, V.s12);
  head.appendChild(wrap);
  wrap.layoutSizingHorizontal = 'FIXED';
  wrap.layoutSizingVertical = 'FIXED';
  wrap.resize(220, 34);
  wrap.appendChild(icon('search', V.friarGray));
  wrap.appendChild(await txt(placeholder, 'Nora/Label/12', V.friarGray, 'Placeholder'));
  return wrap;
}

/* ================================================================ Clienti ===*/
const clients = frame(NAMES[0], 2976);
await sidebar(clients, 'Clienti');
const cMain = await mainColumn(clients, { title: 'Clienti' });
cMain.actions.appendChild(await button('Assegna programmazione', 'primary'));

const clientsCard = await card(cMain.content, 'Tutti i clienti', true);
await searchField(clientsCard.head, 'Cerca clienti');

const CLIENTS = [
  { initials: 'MR', name: 'Martina Rossi', tone: 'success', meta: 'Giorno C · oggi', level: 3, chip: 'Sessione percepita positivamente' },
  { initials: 'GC', name: 'Giulia Conti', tone: 'success', meta: 'Giorno B · ieri', warning: 'scade tra 5 gg', level: 2, chip: 'Sessione nella norma' },
  { initials: 'AF', name: 'Alessia Ferrari', tone: 'success', meta: 'Giorno A · 3 gg fa', level: 1, chip: 'Sessione percepita come faticosa' },
  { initials: 'SB', name: 'Sara Bianchi', tone: 'neutral', meta: 'Scheda assegnata ieri', chip: 'Nuovo' },
  { initials: 'EG', name: 'Elena Greco', tone: 'neutral', meta: 'Nessuna programmazione attiva', chip: 'Nuovo' },
  { initials: 'CM', name: 'Chiara Marino', tone: 'neutral', meta: 'Nessuna programmazione attiva', chip: 'Nuovo' },
];
for (let i = 0; i < CLIENTS.length; i += 1) {
  // Qui ogni riga porta anche il pulsante "Assegna": è la differenza con la
  // stessa lista in dashboard, dove la riga intera è cliccabile.
  await clientRow(clientsCard.body, i, {
    ...CLIENTS[i],
    action: await button('Assegna', 'secondary'),
  });
}

/* ======================================================== Programmazioni ===*/
const programs = frame(NAMES[1], 4404);
await sidebar(programs, 'Programmazioni');
const pMain = await mainColumn(programs, { title: 'Programmazioni' });
pMain.actions.appendChild(await button('Nuova programmazione', 'primary'));

const programsCard = await card(pMain.content, 'Le tue programmazioni', true);
await searchField(programsCard.head, 'Cerca programmazione');

// ProgramList è rientrata di 20 dal bordo della card, non a filo come ClientList.
const list = AL('VERTICAL', 'Lista');
pad(list, null, V.s20);
programsCard.body.appendChild(list);
list.layoutSizingHorizontal = 'FILL';

const PROGRAMS = [
  ['Fase Forza — Template', '3 clienti', 'Pubblicata', 'success'],
  ['Ipertrofia 4 giorni', '2 clienti', 'Pubblicata', 'success'],
  ['Full body principianti', '1 cliente', 'Bozza', 'warning'],
  ['Ricomposizione — inverno', 'Nessun cliente assegnato', 'Bozza', 'warning'],
  ['Prep gara 2025', 'Nessun cliente assegnato', 'Archiviata', 'neutral'],
];
for (let i = 0; i < PROGRAMS.length; i += 1) {
  const [name, meta, status, tone] = PROGRAMS[i];
  const row = AL('HORIZONTAL', name, V.s12);
  pad(row, V.s12, null);
  if (i > 0) edge(row, 'top', paint(V.pampas));
  list.appendChild(row);
  row.layoutSizingHorizontal = 'FILL';
  row.minHeight = 56;

  const text = AL('VERTICAL', 'Testo');
  row.appendChild(text);
  text.layoutSizingHorizontal = 'FILL';
  text.appendChild(await txt(name, 'Nora/Button/14', V.textPrimary, 'Name'));
  text.appendChild(await txt(meta, 'Nora/Label/12', V.grey, 'Meta'));

  // La colonna del badge è larga almeno 104 così le pillole restano incolonnate.
  const badgeCell = AL('HORIZONTAL', 'Stato', null, 'CENTER');
  badgeCell.primaryAxisAlignItems = 'CENTER';
  row.appendChild(badgeCell);
  badgeCell.minWidth = 104;
  badgeCell.appendChild(await badge(status, tone));

  const actions = AL('HORIZONTAL', 'Azioni', V.s6);
  row.appendChild(actions);
  for (const glyph of ['copy', 'pencil']) {
    const b = iconButton(glyph, V.grey, 28, 14);
    b.strokes = [paint(V.borderDefault)];
    b.setBoundVariable('strokeWeight', V.stroke1);
    actions.appendChild(b);
  }
}

section.resizeWithoutConstraints(5832, 948);

return { clients: clients.id, programs: programs.id };
