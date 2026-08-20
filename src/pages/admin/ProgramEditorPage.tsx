import { useCallback, useEffect, useMemo, useReducer, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { Check, Loader2 } from 'lucide-react';
import { AdminContent, AdminHeader } from '../../components/layout/AdminLayout';
import { AddAction } from '../../components/program/AddAction';
import { DayTabs } from '../../components/program/DayTabs';
import { ExerciseCard } from '../../components/program/ExerciseCard';
import { SupersetGroup } from '../../components/program/SupersetGroup';
import {
  DEFAULT_WEEKS,
  MAX_WEEKS,
  MIN_WEEKS,
  editorReducer,
  emptyDraft,
  initEditorState,
  memberDragId,
  toBlocks,
  toDraftPayload,
} from '../../components/program/programDraft';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Sheet';
import { TextField } from '../../components/ui/TextField';
import { useAsync } from '../../hooks/useAsync';
import { getProgramDetail, saveProgramDraft } from '../../lib/api';
import { useAuthStore } from '../../store/authStore';
import type { Exercise } from '../../types/database';
import styles from './ProgramEditorPage.module.css';

type PickerMode = { kind: 'exercise' } | { kind: 'superset' } | { kind: 'member'; group: string };

/** Search-and-multi-select over the trainer's exercise catalogue. */
function ExercisePicker({
  catalogue,
  mode,
  onClose,
  onConfirm,
}: {
  catalogue: Exercise[];
  mode: PickerMode;
  onClose: () => void;
  onConfirm: (selected: Exercise[]) => void;
}) {
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<string[]>([]);

  const results = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return catalogue;
    return catalogue.filter(
      (exercise) =>
        exercise.name.toLowerCase().includes(needle) ||
        (exercise.muscle_group ?? '').toLowerCase().includes(needle),
    );
  }, [catalogue, query]);

  const title =
    mode.kind === 'superset'
      ? 'Nuovo superset'
      : mode.kind === 'member'
        ? 'Aggiungi al superset'
        : 'Aggiungi esercizio';

  // A superset is only meaningful with at least two exercises.
  const minimum = mode.kind === 'superset' ? 2 : 1;

  const toggle = (id: string) =>
    setPicked((current) =>
      current.includes(id) ? current.filter((x) => x !== id) : [...current, id],
    );

  const confirm = () => {
    const selected = picked
      .map((id) => catalogue.find((exercise) => exercise.id === id))
      .filter((exercise): exercise is Exercise => Boolean(exercise));
    if (selected.length < minimum) return;
    onConfirm(selected);
  };

  return (
    <Modal open title={title} onClose={onClose}>
      <div className={styles.picker}>
        <TextField
          autoFocus
          placeholder="Cerca esercizio"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          aria-label="Cerca esercizio"
        />

        <ul className={styles.pickerList}>
          {results.map((exercise) => {
            const selected = picked.includes(exercise.id);
            return (
              <li key={exercise.id}>
                <button
                  type="button"
                  className={[styles.pickerItem, selected ? styles.pickerItemOn : '']
                    .filter(Boolean)
                    .join(' ')}
                  onClick={() => toggle(exercise.id)}
                  aria-pressed={selected}
                >
                  <span className={styles.pickerName}>{exercise.name}</span>
                  {exercise.muscle_group && (
                    <span className={styles.pickerGroup}>{exercise.muscle_group}</span>
                  )}
                  {selected && <Check size={16} className={styles.pickerCheck} />}
                </button>
              </li>
            );
          })}
          {results.length === 0 && <li className={styles.pickerEmpty}>Nessun esercizio trovato.</li>}
        </ul>

        <div className={styles.pickerActions}>
          {mode.kind === 'superset' && (
            <span className={styles.pickerHint}>Seleziona almeno due esercizi.</span>
          )}
          <Button variant="secondary" onClick={onClose}>
            Annulla
          </Button>
          <Button onClick={confirm} disabled={picked.length < minimum}>
            Aggiungi{picked.length > 0 ? ` (${picked.length})` : ''}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export default function ProgramEditorPage() {
  const { programId } = useParams<{ programId: string }>();
  const navigate = useNavigate();
  const profile = useAuthStore((s) => s.profile);

  const detail = useAsync(
    () => (programId ? getProgramDetail(programId) : Promise.resolve(null)),
    [programId],
  );

  const [state, dispatch] = useReducer(editorReducer, emptyDraft(), initEditorState);
  const [picker, setPicker] = useState<PickerMode | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedRevision, setSavedRevision] = useState(0);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Load an existing program into the draft exactly once per fetch.
  useEffect(() => {
    if (!detail.data) return;
    dispatch({ type: 'hydrate', detail: detail.data });
    setSavedRevision(0);
  }, [detail.data]);

  const { draft, selectedDayId, revision } = state;
  const catalogue = detail.data?.catalogue ?? [];
  const selectedDay = draft.days.find((day) => day.id === selectedDayId) ?? draft.days[0];
  const blocks = useMemo(() => toBlocks(selectedDay?.exercises ?? []), [selectedDay]);
  const dirty = revision !== savedRevision;

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor),
  );

  const handleDragEnd = useCallback(
    ({ active, over }: DragEndEvent) => {
      if (!over || active.id === over.id || !selectedDay) return;
      dispatch({
        type: 'move',
        dayId: selectedDay.id,
        activeDragId: String(active.id),
        overDragId: String(over.id),
      });
    },
    [selectedDay],
  );

  const handlePicked = (sources: Exercise[]) => {
    if (!picker || !selectedDay) return;

    if (picker.kind === 'superset') {
      dispatch({ type: 'create-superset', dayId: selectedDay.id, sources });
    } else {
      dispatch({
        type: 'add-exercises',
        dayId: selectedDay.id,
        sources,
        group: picker.kind === 'member' ? picker.group : null,
      });
    }
    setPicker(null);
  };

  const handleSave = async () => {
    if (!profile) return;
    setSaving(true);
    setSaveError(null);

    // Capture the revision being saved so edits made mid-flight stay dirty.
    const inFlight = revision;
    try {
      const savedId = await saveProgramDraft(toDraftPayload(draft), profile.id);
      setSavedRevision(inFlight);
      if (!programId) navigate(`/admin/programmazioni/${savedId}`, { replace: true });
    } catch (error) {
      setSaveError(
        error instanceof Error ? error.message : 'Salvataggio non riuscito. Riprova.',
      );
    } finally {
      setSaving(false);
    }
  };

  // dnd-kit needs every sortable id in the tree, blocks and superset members alike.
  const sortableIds = useMemo(
    () =>
      blocks.flatMap((block) =>
        block.kind === 'superset'
          ? [block.dragId, ...block.items.map((item) => memberDragId(item.id))]
          : [block.dragId],
      ),
    [blocks],
  );

  if (detail.loading && programId) {
    return (
      <>
        <AdminHeader breadcrumb={['Programmazioni', 'Caricamento…']} />
        <AdminContent>
          <p className={styles.muted}>Caricamento della programmazione…</p>
        </AdminContent>
      </>
    );
  }

  return (
    <>
      <AdminHeader
        breadcrumb={['Programmazioni', programId ? draft.name : 'Nuova programmazione']}
        actions={
          <>
            <span className={styles.saveState} role="status">
              {saving ? (
                <>
                  <Loader2 size={14} className={styles.spin} /> Salvataggio…
                </>
              ) : dirty ? (
                'Modifiche non salvate'
              ) : (
                <>
                  <Check size={14} /> Salvato
                </>
              )}
            </span>
            <Button variant="secondary" onClick={() => navigate('/admin/programmazioni')}>
              Torna alle programmazioni
            </Button>
            <Button onClick={handleSave} disabled={saving || !dirty}>
              Salva
            </Button>
          </>
        }
      />

      <AdminContent>
        {saveError && (
          <p className={styles.error} role="alert">
            {saveError}
          </p>
        )}

        <section className={styles.settings}>
          <TextField
            label="Nome programmazione"
            value={draft.name}
            onChange={(event) => dispatch({ type: 'set-name', name: event.target.value })}
            placeholder="Es. Fase Forza — Template"
          />
          <TextField
            label="Durata programmazione"
            type="number"
            inputMode="numeric"
            min={MIN_WEEKS}
            max={MAX_WEEKS}
            value={draft.weeks}
            adornment="settimane"
            onChange={(event) =>
              dispatch({
                type: 'set-weeks',
                weeks: Number(event.target.value) || DEFAULT_WEEKS,
              })
            }
          />
        </section>

        <DayTabs
          days={draft.days}
          selectedDayId={selectedDay?.id ?? ''}
          onSelect={(dayId) => dispatch({ type: 'select-day', dayId })}
          onAdd={() => dispatch({ type: 'add-day' })}
          onRemove={(dayId) => dispatch({ type: 'remove-day', dayId })}
          onMove={(dayId, offset) => dispatch({ type: 'move-day', dayId, offset })}
        />

        {selectedDay && (
          <section
            className={styles.day}
            id={`day-panel-${selectedDay.id}`}
            role="tabpanel"
            aria-labelledby={`day-tab-${selectedDay.id}`}
          >
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleDragEnd}
            >
              <SortableContext items={sortableIds} strategy={verticalListSortingStrategy}>
                <div className={styles.blocks}>
                  {blocks.map((block) =>
                    block.kind === 'superset' ? (
                      <SupersetGroup
                        key={block.key}
                        group={block.group}
                        dragId={block.dragId}
                        items={block.items}
                        weeks={draft.weeks}
                        note={draft.supersetNotes[block.group] ?? null}
                        onAddMember={() => setPicker({ kind: 'member', group: block.group })}
                        onUngroup={() =>
                          dispatch({ type: 'ungroup', dayId: selectedDay.id, group: block.group })
                        }
                        onNoteChange={(note) =>
                          dispatch({ type: 'set-superset-note', group: block.group, note })
                        }
                        onRenameExercise={(exerciseId, name) =>
                          dispatch({
                            type: 'rename-exercise',
                            dayId: selectedDay.id,
                            exerciseId,
                            name,
                          })
                        }
                        onRemoveExercise={(exerciseId) =>
                          dispatch({ type: 'remove-exercise', dayId: selectedDay.id, exerciseId })
                        }
                        onWeekChange={(exerciseId, week, field, value) =>
                          dispatch({
                            type: 'set-week-value',
                            dayId: selectedDay.id,
                            exerciseId,
                            week,
                            field,
                            value,
                          })
                        }
                      />
                    ) : (
                      <ExerciseCard
                        key={block.key}
                        exercise={block.exercise}
                        weeks={draft.weeks}
                        variant="standalone"
                        dragId={block.dragId}
                        onRename={(name) =>
                          dispatch({
                            type: 'rename-exercise',
                            dayId: selectedDay.id,
                            exerciseId: block.exercise.id,
                            name,
                          })
                        }
                        onRemove={() =>
                          dispatch({
                            type: 'remove-exercise',
                            dayId: selectedDay.id,
                            exerciseId: block.exercise.id,
                          })
                        }
                        onWeekChange={(week, field, value) =>
                          dispatch({
                            type: 'set-week-value',
                            dayId: selectedDay.id,
                            exerciseId: block.exercise.id,
                            week,
                            field,
                            value,
                          })
                        }
                        note={{
                          value: block.exercise.notes,
                          onChange: (note) =>
                            dispatch({
                              type: 'set-exercise-note',
                              dayId: selectedDay.id,
                              exerciseId: block.exercise.id,
                              note,
                            }),
                        }}
                      />
                    ),
                  )}
                </div>
              </SortableContext>
            </DndContext>

            {blocks.length === 0 && (
              <p className={styles.empty}>
                Nessun esercizio in {selectedDay.label}. Aggiungine uno per iniziare.
              </p>
            )}

            <div className={styles.dayActions}>
              <AddAction label="Aggiungi esercizio" onClick={() => setPicker({ kind: 'exercise' })} />
              <AddAction
                label="Aggiungi Superset"
                tone="superset"
                onClick={() => setPicker({ kind: 'superset' })}
              />
            </div>
          </section>
        )}
      </AdminContent>

      {picker && (
        <ExercisePicker
          catalogue={catalogue}
          mode={picker}
          onClose={() => setPicker(null)}
          onConfirm={handlePicked}
        />
      )}
    </>
  );
}
