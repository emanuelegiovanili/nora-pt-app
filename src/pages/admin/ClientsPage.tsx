import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import { AdminContent, AdminHeader } from '../../components/layout/AdminLayout';
import { ClientList, ClientRow } from '../../components/admin/ClientRow';
import { filterInsights, loadClientInsights } from '../../components/admin/clientInsights';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { TextField } from '../../components/ui/TextField';
import { useAsync } from '../../hooks/useAsync';
import { useAuthStore } from '../../store/authStore';
import styles from './ClientsPage.module.css';

export default function ClientsPage() {
  const profile = useAuthStore((s) => s.profile);
  const navigate = useNavigate();
  const [query, setQuery] = useState('');

  const insights = useAsync(() => loadClientInsights(profile?.id ?? ''), [profile?.id]);
  const rows = useMemo(() => filterInsights(insights.data ?? [], query), [insights.data, query]);

  return (
    <>
      <AdminHeader
        title="Clienti"
        actions={
          <Button onClick={() => navigate('/admin/assegna')}>Assegna programmazione</Button>
        }
      />

      <AdminContent>
        <Card
          title="Tutti i clienti"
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
                  name={insight.client.full_name}
                  tone={insight.tone}
                  meta={insight.meta}
                  warning={insight.warning}
                  level={insight.level}
                  chip={
                    insight.isNew ? (
                      <Badge tone="neutral">Nuovo</Badge>
                    ) : insight.feedbackLabel ? (
                      <Badge tone="neutral">{insight.feedbackLabel}</Badge>
                    ) : null
                  }
                  action={
                    <Button
                      variant="secondary"
                      onClick={() => navigate('/admin/assegna')}
                    >
                      Assegna
                    </Button>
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
