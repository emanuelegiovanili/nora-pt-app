import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AdminContent, AdminHeader } from '../../components/layout/AdminLayout';
import { ClientList, ClientRow } from '../../components/admin/ClientRow';
import { KpiCard, KpiGrid, KpiSkeleton } from '../../components/admin/KpiCard';
import {
  expiringSoon,
  loadClientInsights,
  sessionsTrend,
  weeklySessions,
} from '../../components/admin/clientInsights';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { useAsync } from '../../hooks/useAsync';
import { getDashboardStats } from '../../lib/api';
import { useAuthStore } from '../../store/authStore';
import styles from './DashboardPage.module.css';

const RECENT_LIMIT = 6;

export default function DashboardPage() {
  const profile = useAuthStore((s) => s.profile);
  const navigate = useNavigate();
  const trainerId = profile?.id ?? '';

  const stats = useAsync(() => getDashboardStats(trainerId), [trainerId]);
  const insights = useAsync(() => loadClientInsights(trainerId), [trainerId]);

  // Memoised so the derived chart/trend don't recompute on every render.
  const rows = useMemo(() => insights.data ?? [], [insights.data]);
  const chart = useMemo(() => weeklySessions(rows), [rows]);
  const trend = useMemo(() => sessionsTrend(chart), [chart]);
  const expiring = useMemo(() => expiringSoon(rows), [rows]);

  return (
    <>
      <AdminHeader
        title="Dashboard"
        actions={
          <Button onClick={() => navigate('/admin/programmazioni/nuova')}>
            Nuova programmazione
          </Button>
        }
      />

      <AdminContent>
        {stats.loading ? (
          <KpiGrid>
            <KpiSkeleton />
            <KpiSkeleton />
            <KpiSkeleton />
            <KpiSkeleton />
          </KpiGrid>
        ) : (
          <KpiGrid>
            <KpiCard
              label="Clienti attivi"
              value={stats.data?.activeClients ?? 0}
              caption="con una programmazione in corso"
            />
            <KpiCard
              label="Programmazioni attive"
              value={stats.data?.activePrograms ?? 0}
              caption="assegnate ad almeno un cliente"
            />
            <KpiCard
              label="Sessioni questa settimana"
              value={stats.data?.sessionsThisWeek ?? 0}
              caption={
                trend === null
                  ? 'completate dai tuoi clienti'
                  : `${trend >= 0 ? '+' : ''}${trend}% rispetto alla settimana scorsa`
              }
              tone={trend === null ? 'neutral' : trend >= 0 ? 'positive' : 'negative'}
            />
            <KpiCard
              label="Schede in scadenza"
              value={expiring}
              caption="entro i prossimi 7 giorni"
              tone={expiring > 0 ? 'negative' : 'neutral'}
            />
          </KpiGrid>
        )}

        <div className={styles.split}>
          <Card
            title="Andamento sessioni"
            actions={<span className={styles.cardMeta}>per settimana di programmazione</span>}
          >
            {chart.length === 0 ? (
              <p className={styles.empty}>
                Nessuna sessione completata: il grafico comparirà appena i clienti si allenano.
              </p>
            ) : (
              <div className={styles.chart}>
                <ResponsiveContainer width="100%" height={220}>
                  <LineChart data={chart} margin={{ top: 8, right: 8, bottom: 0, left: -24 }}>
                    <CartesianGrid stroke="var(--border-subtle)" vertical={false} />
                    <XAxis
                      dataKey="label"
                      stroke="var(--text-faint)"
                      tickLine={false}
                      axisLine={false}
                      fontSize={11}
                    />
                    <YAxis
                      allowDecimals={false}
                      stroke="var(--text-faint)"
                      tickLine={false}
                      axisLine={false}
                      fontSize={11}
                    />
                    <Tooltip
                      cursor={{ stroke: 'var(--border-strong)' }}
                      contentStyle={{
                        border: '1px solid var(--border-default)',
                        borderRadius: 'var(--radius-8)',
                        background: 'var(--bg-surface)',
                        fontSize: 12,
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="completate"
                      stroke="var(--color-blue-violet)"
                      strokeWidth={2}
                      dot={{ r: 3, fill: 'var(--color-blue-violet)' }}
                      activeDot={{ r: 5 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>

          <Card
            title="Clienti recenti"
            actions={
              <Button variant="secondary" onClick={() => navigate('/admin/clienti')}>
                Vedi tutti
              </Button>
            }
            flush
          >
            {insights.loading ? (
              <p className={styles.empty}>Caricamento clienti…</p>
            ) : rows.length === 0 ? (
              <p className={styles.empty}>Non hai ancora clienti collegati.</p>
            ) : (
              <ClientList>
                {rows.slice(0, RECENT_LIMIT).map((insight) => (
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
                    onSelect={() => navigate('/admin/clienti')}
                  />
                ))}
              </ClientList>
            )}
          </Card>
        </div>
      </AdminContent>
    </>
  );
}
