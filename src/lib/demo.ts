/**
 * Demo fixtures — used only when Supabase credentials are absent.
 * The content mirrors the Figma frames so the UI can be reviewed 1:1.
 */
import type {
  Assignment,
  Exercise,
  Profile,
  Program,
  ProgramDay,
  ProgramExercise,
  Progression,
  Session,
  SetLog,
} from '../types/database';

const now = new Date().toISOString();

export const DEMO_ADMIN: Profile = {
  id: 'demo-admin',
  role: 'admin',
  full_name: 'Eleonora Giovanili',
  email: 'admin@nora.it',
  phone: null,
  birth_date: null,
  level: null,
  notes: null,
  trainer_id: null,
  created_at: now,
  updated_at: now,
};

export const DEMO_CLIENT: Profile = {
  id: 'demo-client',
  role: 'client',
  full_name: 'Marco Rossi',
  email: 'cliente@nora.it',
  phone: '+39 340 1122334',
  birth_date: '1991-04-18',
  level: 'Intermedio',
  notes: null,
  trainer_id: 'demo-admin',
  created_at: now,
  updated_at: now,
};

export const DEMO_CREDENTIALS = [
  { email: 'admin@nora.it', password: 'nora1234', profile: DEMO_ADMIN },
  { email: 'cliente@nora.it', password: 'nora1234', profile: DEMO_CLIENT },
];

/** Extra clients for the admin dashboard / assign list. */
export const DEMO_CLIENTS: Profile[] = [
  DEMO_CLIENT,
  mkClient('demo-c2', 'Giulia Bianchi', 'giulia@esempio.it', 'Avanzato'),
  mkClient('demo-c3', 'Luca Ferrari', 'luca@esempio.it', 'Principiante'),
  mkClient('demo-c4', 'Sara Conti', 'sara@esempio.it', 'Intermedio'),
  mkClient('demo-c5', 'Davide Moretti', 'davide@esempio.it', 'Intermedio'),
  mkClient('demo-c6', 'Chiara Ricci', 'chiara@esempio.it', 'Principiante'),
  mkClient('demo-c7', 'Andrea Gallo', 'andrea@esempio.it', 'Avanzato'),
  mkClient('demo-c8', 'Federica Costa', 'federica@esempio.it', 'Intermedio'),
];

function mkClient(id: string, full_name: string, email: string, level: string): Profile {
  return {
    id,
    role: 'client',
    full_name,
    email,
    phone: null,
    birth_date: null,
    level,
    notes: null,
    trainer_id: 'demo-admin',
    created_at: now,
    updated_at: now,
  };
}

export const DEMO_EXERCISES: Exercise[] = [
  ex('e1', 'Panca piana bilanciere', 'Petto'),
  ex('e2', 'Rematore bilanciere', 'Dorso'),
  ex('e3', 'Squat bilanciere', 'Gambe'),
  ex('e4', 'Lat machine presa larga', 'Dorso'),
  ex('e5', 'Military press manubri', 'Spalle'),
  ex('e6', 'Curl bilanciere EZ', 'Bicipiti'),
  ex('e7', 'French press', 'Tricipiti'),
  ex('e8', 'Leg press 45°', 'Gambe'),
];

function ex(id: string, name: string, muscle_group: string): Exercise {
  return {
    id,
    name,
    muscle_group,
    video_url: null,
    notes: null,
    owner_id: 'demo-admin',
    is_global: true,
    created_at: now,
  };
}

export const DEMO_PROGRAM: Program = {
  id: 'demo-program',
  name: 'Fase Forza — Template',
  description: 'Blocco di forza su 8 settimane, 4 sessioni a settimana.',
  owner_id: 'demo-admin',
  is_template: true,
  weeks: 8,
  assigned_clients_count: 4,
  created_at: now,
  updated_at: now,
};

export const DEMO_PROGRAMS: Program[] = [
  DEMO_PROGRAM,
  {
    ...DEMO_PROGRAM,
    id: 'demo-program-2',
    name: 'Ipertrofia — Upper/Lower',
    is_template: false,
    weeks: 6,
    assigned_clients_count: 3,
  },
  {
    ...DEMO_PROGRAM,
    id: 'demo-program-3',
    name: 'Ricomposizione — Full body',
    is_template: false,
    weeks: 4,
    assigned_clients_count: 0,
  },
];

export const DEMO_DAYS: ProgramDay[] = ['A', 'B', 'C', 'D'].map((letter, index) => ({
  id: `demo-day-${letter}`,
  program_id: DEMO_PROGRAM.id,
  label: `Giorno ${letter}`,
  order_index: index,
  notes: null,
  created_at: now,
}));

/** Giorno A: 5 standalone exercises + one 2-exercise superset. */
export const DEMO_PROGRAM_EXERCISES: ProgramExercise[] = [
  pe('pe1', 'demo-day-A', 'e1', 0, null, 0, 5, '6', 120),
  pe('pe2', 'demo-day-A', 'e2', 1, null, 0, 5, '6', 80),
  pe('pe3', 'demo-day-A', 'e3', 2, null, 0, 5, '6', 140),
  pe('pe4', 'demo-day-A', 'e4', 3, 'ss-1', 0, 4, '10', 55),
  pe('pe5', 'demo-day-A', 'e5', 4, 'ss-1', 1, 4, '10', 16),
  pe('pe6', 'demo-day-A', 'e6', 5, null, 0, 5, '6', 30),

  pe('pe7', 'demo-day-B', 'e3', 0, null, 0, 5, '5', 150),
  pe('pe8', 'demo-day-B', 'e8', 1, null, 0, 4, '10', 200),
  pe('pe9', 'demo-day-B', 'e7', 2, null, 0, 4, '12', 25),

  pe('pe10', 'demo-day-C', 'e1', 0, null, 0, 5, '6', 122),
  pe('pe11', 'demo-day-C', 'e4', 1, null, 0, 4, '10', 57),
  pe('pe12', 'demo-day-C', 'e5', 2, null, 0, 4, '10', 16),
  pe('pe13', 'demo-day-C', 'e2', 3, null, 0, 4, '10', 82),
  pe('pe14', 'demo-day-C', 'e6', 4, null, 0, 3, '12', 30),
  pe('pe15', 'demo-day-C', 'e7', 5, null, 0, 3, '12', 25),

  pe('pe16', 'demo-day-D', 'e3', 0, null, 0, 5, '5', 145),
  pe('pe17', 'demo-day-D', 'e8', 1, null, 0, 4, '12', 190),
];

function pe(
  id: string,
  program_day_id: string,
  exercise_id: string,
  order_index: number,
  superset_group: string | null,
  superset_order: number,
  sets: number,
  reps: string,
  weight: number,
): ProgramExercise {
  return {
    id,
    program_day_id,
    exercise_id,
    order_index,
    superset_group,
    superset_order,
    sets,
    reps,
    weight,
    load_percent: 0,
    rest_seconds: 120,
    tempo: null,
    rpe: null,
    notes:
      id === 'pe1'
        ? 'Mantieni le scapole addotte e i piedi ben piantati. Se il bilanciere rallenta a metà alzata, fermati una ripetizione prima del cedimento.'
        : null,
    created_at: now,
  };
}

/** Week-by-week progressions: +2.5% load per week on the main lifts. */
export const DEMO_PROGRESSIONS: Progression[] = DEMO_PROGRAM_EXERCISES.flatMap((exercise) =>
  Array.from({ length: DEMO_PROGRAM.weeks }, (_, i) => {
    const week = i + 1;
    return {
      id: `${exercise.id}-w${week}`,
      program_exercise_id: exercise.id,
      week_number: week,
      sets: exercise.sets,
      reps: exercise.reps,
      weight: exercise.weight
        ? Math.round(exercise.weight * (1 + 0.025 * (week - 1)) * 2) / 2
        : null,
      load_percent: Math.round(2.5 * (week - 1) * 10) / 10,
      rest_seconds: exercise.rest_seconds,
      rpe: null,
      notes: null,
      created_at: now,
    };
  }),
);

export const DEMO_ASSIGNMENT: Assignment = {
  id: 'demo-assignment',
  program_id: DEMO_PROGRAM.id,
  client_id: DEMO_CLIENT.id,
  assigned_by: DEMO_ADMIN.id,
  start_date: '2026-07-27',
  end_date: null,
  status: 'active',
  current_week: 4,
  notes: null,
  created_at: now,
  updated_at: now,
};

/**
 * Weeks 1-3 fully completed; week 4 has A and B done, C in progress, D pending.
 * This is exactly the state the Figma "Sessione" frame shows.
 */
export const DEMO_SESSIONS: Session[] = (() => {
  const out: Session[] = [];
  for (let week = 1; week <= DEMO_PROGRAM.weeks; week += 1) {
    DEMO_DAYS.forEach((day) => {
      let status: Session['status'] = 'pending';
      if (week < 4) status = 'completed';
      else if (week === 4) {
        if (day.label === 'Giorno A' || day.label === 'Giorno B') status = 'completed';
        else if (day.label === 'Giorno C') status = 'in_progress';
      }

      out.push({
        id: `demo-session-w${week}-${day.label.slice(-1)}`,
        assignment_id: DEMO_ASSIGNMENT.id,
        program_day_id: day.id,
        client_id: DEMO_CLIENT.id,
        week_number: week,
        status,
        started_at: status === 'pending' ? null : now,
        completed_at: status === 'completed' ? now : null,
        duration_seconds: status === 'completed' ? 3480 : null,
        feedback: status === 'completed' ? (week % 3 === 0 ? 'pain' : 'positive') : 'none',
        feedback_note: null,
        perceived_effort: status === 'completed' ? 7 : null,
        created_at: now,
      });
    });
  }
  return out;
})();

/** Logged sets for the completed sessions, so history and charts have data. */
export const DEMO_SET_LOGS: SetLog[] = DEMO_SESSIONS.filter((s) => s.status !== 'pending').flatMap(
  (session) => {
    const dayExercises = DEMO_PROGRAM_EXERCISES.filter(
      (e) => e.program_day_id === session.program_day_id,
    );

    return dayExercises.flatMap((exercise) =>
      Array.from({ length: exercise.sets }, (_, i) => {
        const setNumber = i + 1;
        const progressed = exercise.weight
          ? Math.round(exercise.weight * (1 + 0.025 * (session.week_number - 1)) * 2) / 2
          : null;
        const done = session.status === 'completed' || setNumber <= 2;

        return {
          id: `${session.id}-${exercise.id}-${setNumber}`,
          session_id: session.id,
          program_exercise_id: exercise.id,
          set_number: setNumber,
          reps: done ? Number(exercise.reps) || 6 : null,
          weight: done ? progressed : null,
          rpe: null,
          completed: done,
          completed_at: done ? now : null,
          note: null,
        };
      }),
    );
  },
);
