import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { AdminContent, AdminHeader } from '../../components/layout/AdminLayout';
import { ClientList, ClientRow } from '../../components/admin/ClientRow';
import { filterInsights, loadClientInsights } from '../../components/admin/clientInsights';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { TextField } from '../../components/ui/TextField';
import { useAsync } from '../../hooks/useAsync';
import { assignProgram, listPrograms } from '../../lib/api';
import { useAuthStore } from '../../store/authStore';
import styles from './AssignProgramPage.module.css';

const today = () => new Date().toISOString().slice(0, 10);

const DEFAULT_ASSIGN_WEEKS = 8;

export default function AssignProgramPage() {
  const { programId: routeProgramId } = useParams<{ programId: string }>();
  const profile = useAuthStore((s) => s.profile);
  const navigate = useNavigate();

  const [query, setQuery] = useState('');
  const [startDate, setStartDate] = useState(today);
  // program_instances.duration_weeks — the template itself carries no length.
  const [weeks] = useState(DEFAULT_ASSIGN_WEEKS);
  const [programId, setProgramId] = useState(routeProgramId ?? '');
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [done, setDone] = useState<Record<string, true>>({});
  const [error, setError] = useState<string | null>(null);

  const programs = useAsync(() => listPrograms(), []);
  const insights = useAsync(() => loadClientInsights(), []);

  const rows = useMemo(() => filterInsights(insights.data ?? [], query), [insights.data, query]);

  // Fall back to the first program once the list arrives and none is chosen.
  const selectedProgramId = programId || programs.data?.[0]?.id || '';
  const selectedProgram = programs.data?.find((p) => p.id === selectedProgramId) ?? null;

  const handleAssign = async (clientId: string) => {
    if (!profile || !selectedProgramId) return;
    setPendingId(clientId);
    setError(null);
    try {
      await assignProgram(selectedProgramId, clientId, weeks, startDate);
      setDone((current) => ({ ...current, [clientId]: true }));
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Assegnazione non riuscita. Riprova.',
      );
    } finally {
      setPendingId(null);
    }
  };

  return (
    <>
      <AdminHeader
        breadcrumb={['Programmazioni', 'Assegna programmazione']}
        actions={
          <Button variant="secondary" onClick={() => navigate('/admin')}>
            Torna alla dashboard
          </Button>
        }
      />

      <AdminContent>
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}

        <section className={styles.config}>
          <label className={styles.field}>
            <span className={styles.fieldLabel}>Programmazione</span>
            <select
              className={styles.select}
              value={selectedProgramId}
              onChange={(event) => setProgramId(event.target.value)}
            >
              {(programs.data ?? []).map((program) => (
                <option key={program.id} value={program.id}>
                  {program.name}
                </option>
              ))}
              {programs.data?.length === 0 && <option value="">Nessuna programmazione</option>}
            </select>
          </label>

          <TextField
            label="Data di inizio"
            type="date"
            value={startDate}
            onChange={(event) => setStartDate(event.target.value)}
          />

          <div className={styles.summary}>
            <span className={styles.fieldLabel}>Durata</span>
            <span className={styles.summaryValue}>
              {selectedProgram ? `${weeks} settimane` : '—'}
            </span>
          </div>
        </section>

        <Card
          title="Clienti recenti"
          actions={
            <TextField
              placeholder="Cerca clienti"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              icon={<Search size={16} />}
              aria-label="Cerca clienti"
            />
          }
          flush
        >
          {insights.loading ? (
            <p className={styles.empty}>Caricamento clienti…</p>
          ) : rows.length === 0 ? (
            <p className={styles.empty}>
              {query ? `Nessun cliente trovato per “${query}”.` : 'Non hai ancora clienti collegati.'}
            </p>
          ) : (
            <ClientList>
              {rows.map((insight) => (
                <ClientRow
                  key={insight.client.id}
                  name={insight.name}
                  tone={insight.tone}
                  meta={insight.meta}
                  warning={insight.warning}
                  level={insight.level}
                  chip={insight.isNew ? <Badge tone="neutral">Nuovo</Badge> : null}
                  action={
                    done[insight.client.id] ? (
                      <Badge tone="success">Assegnata</Badge>
                    ) : (
                      <Button
                        onClick={() => handleAssign(insight.client.id)}
                        disabled={pendingId !== null || !selectedProgramId}
                      >
                        {pendingId === insight.client.id ? 'Assegno…' : 'Assegna'}
                      </Button>
                    )
                  }
                />
              ))}
            </ClientList>
          )}
        </Card>
      </AdminContent>
    </>
  );
}
