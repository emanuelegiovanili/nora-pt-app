# Import della UI Nora in Figma — stato e ripresa

File Figma: `ivt8QZ0Rg9DMCh7rbxTHlB` · pagina target: `Import` (`210:40`)

## Già applicato sul file (non rifare)

| Cosa | Id / dettaglio |
|---|---|
| Collection `Nora Primitives` | `VariableCollectionId:212:2` — 21 colori grezzi, scope `[]` |
| Collection `Nora Color` | `VariableCollectionId:212:3` — 29 semantiche, tutte alias |
| Collection `Nora Spacing` | `VariableCollectionId:212:4` — 13 step + 2 stroke |
| Collection `Nora Radius` | `VariableCollectionId:212:5` — 5 step |
| Collection `Nora Typography` | `VariableCollectionId:212:6` — 9 corpi, pesi, famiglie, interlinee |
| 13 stili testo `Nora/*` | fontSize e fontFamily agganciati alle variabili |
| 4 stili effetto `Nora/Shadow/*` | Nav, Card, Float, Modal |
| Sezione `01 Foundations` | `218:2` — documentazione completa |
| Sezione `02 Components` | `218:3` — contiene `Button` (`220:92`, 30 varianti) e `Icon` (`228:62`, 20 varianti) |
| Sezione `03 Screens — Admin` | `218:4` — 6 schermate, vedi sotto |
| Sezione `04 Screens — Client` | `218:5` — 5 schermate, vedi sotto |

Tutte le variabili hanno scope espliciti e code syntax WEB che punta ai nomi di
`src/styles/tokens.css`.

## Schermate

Tutte verificate a schermo dopo l'esecuzione. Le icone sono segnaposto
tratteggiati il cui layer si chiama `icon/<nome-lucide>`: sostituendo i vettori
una volta, ogni istanza del file segue.

### Client — sezione `218:5`, telaio 390x844

| Schermata | Id | Script |
|---|---|---|
| `Sessione — /app` | `230:2` | `02-screen-sessione.js` |
| `Allenamento — /app/allenamento/:id` | `234:2` | `03-screens-client.js` |
| `Dieta — /app/dieta` | `234:142` | `03-screens-client.js` |
| `Impostazioni — /app/impostazioni` | `234:166` | `03-screens-client.js` |
| `Feedback — fine sessione` | `234:205` | `03-screens-client.js` |

### Admin — sezione `218:4`, telaio 1368x768

| Schermata | Id | Script |
|---|---|---|
| `Login — /login` | `237:2` | `04-screens-admin.js` |
| `Dashboard — /admin` | `237:26` | `04-screens-admin.js` |
| `Clienti — /admin/clienti` | `238:2` | `05-screens-admin.js` |
| `Programmazioni — /admin/programmazioni` | `238:121` | `05-screens-admin.js` |
| `Editor programmazione — /admin/programmazioni/:id` | `240:2` | `06-screens-admin.js` |
| `Assegna programmazione — /admin/assegna` | `240:324` | `06-screens-admin.js` |

L'editor è alto 831 e non 768: è l'unica pagina admin più lunga del viewport, e
il telaio prende l'altezza reale del contenuto invece di tagliare il superset e
le azioni di fondo pagina.

`Login` è la stessa schermata anche su mobile — cambia il viewport, non il
layout — quindi esiste una volta sola, nella sezione admin.

## Da fare

Componenti da promuovere a set: Avatar, Badge, SetPill, InlineInput, LevelMeter,
TextField, NavItem, TabBarItem, Card, KpiCard, WeekPill, FeedbackChip,
ClientRow, ProgramRow, DayAccordion, SupersetGroup. Le schermate li disegnano
già inline: promuoverli significa estrarre il nodo esistente, non ridisegnarlo.

## Nota sui permessi

Il connettore Figma si registra a volte con due identificativi diversi
(`mcp__Figma__*` e `mcp__<uuid>__*`). L'approvazione a scrivere è legata al
singolo identificativo: se le chiamate tornano `requires approval` mentre prima
funzionavano, è cambiato il server sotto, non lo script. Serve riapprovare —
scegliendo "consenti sempre" — per l'identificativo attivo in quel momento.

## Come riprendere

Gli script in questa cartella sono corpi da passare a `use_figma` così come sono
(JavaScript Plugin API, con `await` e `return` al livello superiore).
Vanno eseguiti in ordine, uno per chiamata.

I due prelude non si eseguono da soli: contengono le variabili risolte e i
costruttori condivisi, e vanno concatenati in testa al corpo di **una** schermata
per volta (non fra loro: dichiarano gli stessi nomi).

| Prelude | Per | Espone oltre ai comuni |
|---|---|---|
| `_prelude.js` | schermate client 390x844 | `device`, `topBar`, `tabBar`, `contentColumn` |
| `_prelude-admin.js` | schermate admin 1368 | `frame`, `sidebar`, `mainColumn`, `card`, `clientRow`, `levelMeter`, `badge`, `textField` |

Comuni a entrambi: `V` (variabili), `S` (stili di testo), `paint`, `txt`,
`radius`, `pad`, `AL`, `icon`, `iconButton`, `button`.

```sh
cat design/figma-import/_prelude.js       design/figma-import/03-screens-client.js
cat design/figma-import/_prelude-admin.js design/figma-import/06-screens-admin.js
```

Gli script che creano schermate sono idempotenti: rimuovono la versione
precedente per nome prima di ricostruirla, quindi si possono rieseguire.
