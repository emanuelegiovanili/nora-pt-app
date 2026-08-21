# Nora — Coaching & Nutrition

PWA per la gestione di programmazioni di allenamento: lato **admin** (personal trainer) su desktop,
lato **cliente** su mobile.

UI implementata a partire dal file Figma *Nora Instagram post → pagina "UI app"*.

---

## Avvio rapido

```bash
npm install
npm run dev
```

Senza variabili d'ambiente l'app parte in **modalità demo** con dati di esempio:

| Ruolo   | Email             | Password   |
| ------- | ----------------- | ---------- |
| Admin   | `admin@nora.it`   | `nora1234` |
| Cliente | `cliente@nora.it` | `nora1234` |

Per collegare Supabase (progetto `Noranutrizione`, già popolato — vedi *Database*):

```bash
cp .env.example .env   # poi compila VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY
```

Lo schema esiste già lato Supabase: non c'è nessuna migration da applicare.

## Script

| Comando           | Descrizione                        |
| ----------------- | ---------------------------------- |
| `npm run dev`     | Server di sviluppo                 |
| `npm run build`   | Build di produzione (con PWA)      |
| `npm run preview` | Anteprima della build, service worker attivo |

---

## Struttura

```
src/
├── components/
│   ├── ui/         Button, Avatar, Badge, Card, TextField, Sheet/Modal
│   ├── layout/     AdminLayout (sidebar), MobileLayout (tab bar), RouteGuards
│   ├── admin/      Componenti delle schermate admin (LevelMeter, ...)
│   ├── program/    Editor programmazione (giorni, esercizi, superset, progressioni)
│   └── session/    Componenti della sessione cliente
├── pages/
│   ├── auth/       LoginPage
│   ├── admin/      Dashboard, Clienti, Programmazioni, Editor, Assegna
│   └── client/     Sessione, Allenamento, Dieta, Impostazioni
├── lib/            supabase.ts (client + persistenza), api.ts (data access), demo.ts (fixtures)
├── store/          authStore.ts (zustand)
├── hooks/          useAsync.ts
├── types/          database.ts
└── styles/         tokens.css (design tokens), global.css
```

---

## Design system

Tutti i colori, spazi, raggi e tipi vivono in `src/styles/tokens.css` come CSS custom properties,
tracciabili ai nomi delle variabili Figma. **Non è usato Tailwind**: ogni componente ha il suo
CSS Module.

| Token                   | Hex       | Uso                                   |
| ----------------------- | --------- | ------------------------------------- |
| `--color-off-white`     | `#FAF8F3` | Sfondo app                            |
| `--color-dark-grey`     | `#212124` | Sidebar, top bar, bottone primario    |
| `--color-titan-white`   | `#EEEDFE` | Header accordion, superset            |
| `--color-chetwode-blue` | `#7F77DD` | Accento (bordi, titoli, note)         |
| `--color-blue-violet`   | `#534AB7` | Set completato                        |
| `--color-westar`        | `#E0DED8` | Bordi                                 |

Font: **Roboto** per l'interfaccia, **Mina** per il wordmark "Nora".

---

## Note sulle scelte implementative

### La pagina "Storico" non esiste più

Lo storico è integrato nella home **Sessione**: il navigatore di settimana
(`‹ Settimana 4 ›`) più gli accordion per giorno permettono di sfogliare tutta la
programmazione, passata e futura. La tab bar mobile ha quindi esattamente tre voci —
**Sessione**, **Dieta**, **Impostazioni** — come da Figma.

### "Ricordami su questo dispositivo"

Il bug per cui bisognava rifare il login a ogni accesso aveva due cause, entrambe risolte:

1. **Dove finivano i token.** `src/lib/supabase.ts` installa uno *storage adapter*
   `remember`-aware: il flag `nora.auth.remember` vive sempre in `localStorage` (deve
   sopravvivere alla chiusura della tab, altrimenti a freddo non sappiamo dove cercare),
   mentre i token vanno in `localStorage` se "ricordami" è attivo o in `sessionStorage`
   se non lo è. Le letture ricadono sull'altro store, così cambiare il flag a sessione
   aperta non la fa cadere. Sono attivi `persistSession`, `autoRefreshToken` e
   `detectSessionInUrl`.
2. **La corsa al primo render.** `authStore` espone `initialized`, che diventa `true` solo
   dopo che `getSession()` ha risolto. `RequireAuth` mostra uno splash finché è `false`:
   prima il guard girava sul primo paint, quando la sessione non era ancora stata
   ripristinata, e rimandava a `/login` un utente perfettamente valido.

Il default è "ricordami attivo": una PWA installata sul telefono non deve chiedere la
password a ogni avvio.

### Superset e progressioni

- Gli esercizi che condividono `program_exercises.superset_group` formano un superset,
  ordinati per `superset_order`.
- Le **progressioni sono le colonne-settimana** dell'editor: ogni pill scrive una riga
  `progressions` con `{ week_number, sets, reps, load_percent }`. Il terzo campo è una
  percentuale di incremento del carico, non i kg (come da design).

### Parti aggiunte oltre al Figma

Segnalate nel codice con un commento `// NOTE:`:

- **Modal di feedback** a fine sessione: i frame Figma non la contengono, ma le tabelle
  `session_feedbacks` / `feedback_tags` e le chip nella dashboard admin la richiedono.
  Raccoglie energia, recupero e i cinque tag già presenti nel database.
- **Grafico "Andamento sessioni"** nella dashboard.
- **Pagine Clienti e Programmazioni**: non disegnate, costruite coerentemente con le
  card della dashboard.
- **Pulsante "Esci"** nella sidebar admin: assente nel Figma.

---

## Database

Lo schema **non è creato dall'app**: esiste già nel progetto Supabase `Noranutrizione`
ed è popolato con dati reali. L'app è stata adattata ad esso, non viceversa. Non ci
sono migration in questo repository: qualsiasi modifica allo schema va fatta a monte.

Il modello è su tre livelli:

```
TEMPLATE    programs → program_days → exercise_templates → week_progressions
                                    ↘ superset_groups
ISTANZA     program_instances → instance_days → exercise_instances
            (una istanza = un programma assegnato a un cliente; ogni colonna
             *_override permette di personalizzarlo per quel cliente)
ESECUZIONE  sessions → session_exercises
                     ↘ session_feedbacks → session_feedback_tags
```

Più `users` (che rispecchia `auth.users` per id), `client_diets` e
`client_notifications`.

Punti da conoscere prima di toccare il layer dati:

- **`effective_exercises`** è una vista che fa `COALESCE(override, template)`. Le
  schermate cliente leggono da lì; l'editor admin scrive sulle tabelle template.
- **Non esiste un catalogo esercizi.** `exercise_templates.name` è testo libero, quindi
  l'editor fa inserire il nome invece di sceglierlo da una lista.
- **`session_exercises` ha una riga per esercizio, non per serie.** Le ripetizioni delle
  singole serie sono codificate in `reps_actual` come lista separata da virgole
  (`'8,8,7'`) e il carico è un unico valore per esercizio. La codifica è isolata in
  `parseSetReps` / `formatSetReps` (`src/components/session/sets.ts`).
- **Il carico è testo** (`'120 kg'`) e la progressione è una percentuale
  (`week_progressions.load_increase_pct`), non un valore assoluto.
- **Le sessioni non hanno stato "pending"**: un giorno senza riga in `sessions` è il
  giorno non ancora iniziato.

### Sicurezza: da sistemare a monte

Il linter di Supabase segnala 16 errori `rls_references_user_metadata`. Le policy admin
usano `auth.jwt() -> 'user_metadata' ->> 'role' = 'admin'`, ma `user_metadata` è
scrivibile dal client: un cliente può chiamare `updateUser({ data: { role: 'admin' } })`
e ottenere i permessi di admin. La correzione è usare `app_metadata` (scrivibile solo
lato server) oppure un `SECURITY DEFINER` che legga `public.users.role`.

Inoltre `public.create_user_profile(...)` è `SECURITY DEFINER` ed eseguibile dal ruolo
`anon`, quindi consente di creare profili arbitrari — incluso uno con ruolo admin.

Nessuna delle due cose è stata modificata da questo repository.

---

## PWA

`vite-plugin-pwa` con `registerType: 'autoUpdate'`, manifest in italiano, icone 192/512 +
maskable, e runtime caching: font Google in `CacheFirst`, GET verso `/rest/v1` in
`NetworkFirst` con timeout di 5s (le scritture vanno sempre in rete).

Per provare l'installazione serve una build: `npm run build && npm run preview`.
