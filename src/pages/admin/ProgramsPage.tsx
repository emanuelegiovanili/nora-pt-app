import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import { AdminContent, AdminHeader } from '../../components/layout/AdminLayout';
import { ProgramList, ProgramRow } from '../../components/admin/ProgramRow';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { TextField } from '../../components/ui/TextField';
import { useAsync } from '../../hooks/useAsync';
import { listPrograms } from '../../lib/api';
import { useAuthStore } from '../../store/authStore';
import styles from './ProgramsPage.module.css';

/** "4 settimane · 3 clienti" — the row's secondary line. */
function metaFor(weeks: number, assigned: number): string {
  const weekLabel = `${weeks} ${weeks === 1 ? 'settimana' : 'settimane'}`;
  const clientLabel =
    assigned === 0 ? 'nessun cliente' : `${assigned} ${assigned === 1 ? 'cliente' : 'clienti'}`;
  return `${weekLabel} · ${clientLabel}`;
}

export default function ProgramsPage() {
  const profile = useAuthStore((s) => s.profile);
  const navigate = useNavigate();
  const [query, setQuery] = useState('');

  const programs = useAsync(() => listPrograms(profile?.id ?? ''), [profile?.id]);

  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const all = programs.data ?? [];
    if (!needle) return all;
    return all.filter((program) => program.name.toLowerCase().includes(needle));
  }, [programs.data, query]);

  return (
    <>
      <AdminHeader
        title="Programmazioni"
        actions={
          <Button onClick={() => navigate('/admin/programmazioni/nuova')}>
            Nuova programmazione
          </Button>
        }
      />

      <AdminContent>
        <Card
          title="Le tue programmazioni"
          actions={
            <TextField
              placeholder="Cerca programmazione"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              icon={<Search size={16} />}
              aria-label="Cerca programmazione"
            />
          }
          flush
        >
          {programs.loading ? (
            <p className={styles.empty}>Caricamento programmazioni…</p>
          ) : rows.length === 0 ? (
            <p className={styles.empty}>
              {query
                ? `Nessuna programmazione trovata per “${query}”.`
                : 'Nessuna programmazione: creane una per iniziare.'}
            </p>
          ) : (
            <ProgramList>
              {rows.map((program) => (
                <ProgramRow
                  key={program.id}
                  name={program.name}
                  meta={metaFor(program.weeks, program.assigned_clients_count)}
                  badge={
                    program.is_template ? (
                      <Badge tone="neutral">Template</Badge>
                    ) : (
                      <Badge tone="neutral">Personalizzata</Badge>
                    )
                  }
                  onEdit={() => navigate(`/admin/programmazioni/${program.id}`)}
                  onDuplicate={() => navigate(`/admin/programmazioni/${program.id}/assegna`)}
                />
              ))}
            </ProgramList>
          )}
        </Card>
      </AdminContent>
    </>
  );
}
