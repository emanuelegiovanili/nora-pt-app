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
| Sezione `03 Screens — Admin` | `218:4` — vuota |
| Sezione `04 Screens — Client` | `218:5` — vuota |

Tutte le variabili hanno scope espliciti e code syntax WEB che punta ai nomi di
`src/styles/tokens.css`.

## Da fare

Componenti: Avatar, Badge, SetPill, InlineInput, LevelMeter, TextField,
NavItem, TabBarItem, Card, KpiCard, WeekPill, FeedbackChip, ClientRow,
ProgramRow, DayAccordion, SupersetGroup.

Schermate: Login, Dashboard, Clienti, Programmazioni, Editor, Assegna,
Sessione, Allenamento, Dieta, Impostazioni.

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
