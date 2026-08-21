import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import { AdminContent, AdminHeader } from '../../components/layout/AdminLayout';
import { ProgramList, ProgramRow } from '../../components/admin/ProgramRow';
import { Badge, type BadgeProps } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { TextField } from '../../components/ui/TextField';
import { useAsync } from '../../hooks/useAsync';
import { listPrograms } from '../../lib/api';
import type { ProgramStatus } from '../../types/database';
import styles from './ProgramsPage.module.css';

const STATUS_BADGE: Record<ProgramStatus, { label: string; tone: BadgeProps['tone'] }> = {
  draft: { label: 'Bozza', tone: 'warning' },
  published: { label: 'Pubblicata', tone: 'success' },
  archived: { label: 'Archiviata', tone: 'neutral' },
};

/** "3 clienti" — the row's secondary line. */
function metaFor(assigned: number): string {
  if (assigned === 0) return 'Nessun cliente assegnato';
  return `${assigned} ${assigned === 1 ? 'cliente' : 'clienti'}`;
}

export default function ProgramsPage() {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');

  const programs = useAsync(() => listPrograms(), []);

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
                  meta={metaFor(program.assigned_clients_count)}
                  badge={
                    <Badge tone={STATUS_BADGE[program.status].tone}>
                      {STATUS_BADGE[program.status].label}
                    </Badge>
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
