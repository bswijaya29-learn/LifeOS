import { useEffect, useMemo, useState } from 'react';
import type { DaySeries, Review } from '../../shared/types';
import { addDays, startOfWeek, todayStr } from '../../shared/dates';
import { useApp } from '../app-context';
import { useAsync } from '../hooks';
import {
  addMonthKey,
  cx,
  errorText,
  fmtDateLong,
  fmtDayMonth,
  fmtMinutes,
  monthLabel,
} from '../utils';
import { Icon } from '../components/Icon';
import {
  Button,
  Card,
  CardHeader,
  EmptyState,
  ErrorBlock,
  Field,
  Loading,
  Modal,
  PageHeader,
  ProgressBar,
  Segmented,
  StatCard,
  TextArea,
} from '../components/ui';
import {
  BarChart,
  ChartLegend,
  Donut,
  StackedBarChart,
} from '../components/charts';

const REVIEW_QUESTIONS = [
  { key: 'wins', label: 'Apa yang berjalan baik minggu ini?' },
  { key: 'challenges', label: 'Apa yang tidak berjalan sesuai rencana?' },
  { key: 'time', label: 'Ke mana sebagian besar waktu pergi?' },
  { key: 'stop', label: 'Apa satu hal yang perlu dihentikan?' },
  { key: 'continue', label: 'Apa satu hal yang perlu dilanjutkan?' },
  { key: 'next', label: 'Apa prioritas utama minggu depan?' },
];

const CLASS_COLORS = {
  productive: 'var(--accent)',
  study: 'var(--cyan)',
  break: 'var(--pink)',
  leisure: 'var(--amber)',
  personal: 'var(--green)',
};

function WeeklyReviewModal({
  weekStart,
  onClose,
}: {
  weekStart: string;
  onClose: () => void;
}) {
  const { toast, refresh } = useApp();
  const review = useAsync(
    () => window.lifeos.reviews.get('weekly', weekStart),
    [weekStart],
  );
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const payload = review.data?.payload as { answers?: Record<string, string> } | undefined;
    if (payload?.answers) setAnswers(payload.answers);
  }, [review.data]);

  const save = async () => {
    setSaving(true);
    try {
      await window.lifeos.reviews.save('weekly', weekStart, { answers });
      toast('Review mingguan tersimpan.');
      refresh();
      onClose();
    } catch (error) {
      toast(errorText(error), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      size="wide"
      title="Review mingguan"
      subtitle={`Minggu mulai ${fmtDateLong(weekStart)} · enam pertanyaan, tanpa penilaian`}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Batal</Button>
          <Button variant="primary" icon="check" disabled={saving} onClick={() => void save()}>
            {saving ? 'Menyimpan…' : 'Simpan review'}
          </Button>
        </>
      }
    >
      {review.loading ? <Loading label="Memuat review…" /> : null}
      <div className="form-grid">
        {REVIEW_QUESTIONS.map((question) => (
          <Field key={question.key} label={question.label} className="full">
            <TextArea
              value={answers[question.key] ?? ''}
              placeholder="Tulis singkat saja — fokus pada pola, bukan kesempurnaan."
              style={{ minHeight: 62 }}
              onChange={(event) =>
                setAnswers((current) => ({ ...current, [question.key]: event.target.value }))
              }
            />
          </Field>
        ))}
      </div>
      <div className="tiny muted">
        Review disimpan lokal dan tidak memengaruhi streak. Kamu bisa mengosongkan jawaban dan
        mengisinya lagi kapan pun.
      </div>
    </Modal>
  );
}

function aggregateWeeks(days: DaySeries[], weekStartsOn: number): Array<{ label: string; days: DaySeries[] }> {
  const map = new Map<string, DaySeries[]>();
  for (const day of days) {
    const key = startOfWeek(day.date, weekStartsOn);
    const list = map.get(key) ?? [];
    list.push(day);
    map.set(key, list);
  }
  return [...map.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([key, list]) => ({ label: fmtDayMonth(key), days: list }));
}

function sumDays(days: DaySeries[]) {
  return days.reduce(
    (acc, day) => ({
      productiveMinutes: acc.productiveMinutes + day.productiveMinutes,
      studyMinutes: acc.studyMinutes + day.studyMinutes,
      breakMinutes: acc.breakMinutes + day.breakMinutes,
      leisureMinutes: acc.leisureMinutes + day.leisureMinutes,
      personalMinutes: acc.personalMinutes + day.personalMinutes,
      completedTasks: acc.completedTasks + day.completedTasks,
      plannedMinutes: acc.plannedMinutes + day.plannedMinutes,
      focusMinutes: acc.focusMinutes + day.focusMinutes,
      habitRate: acc.habitRate + day.habitRate,
    }),
    {
      productiveMinutes: 0,
      studyMinutes: 0,
      breakMinutes: 0,
      leisureMinutes: 0,
      personalMinutes: 0,
      completedTasks: 0,
      plannedMinutes: 0,
      focusMinutes: 0,
      habitRate: 0,
    },
  );
}

export function AnalyticsPage() {
  const { settings, refreshToken, refresh } = useApp();
  const [mode, setMode] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [rangeDays, setRangeDays] = useState<7 | 30 | 90>(30);
  const [month, setMonth] = useState(todayStr().slice(0, 7));
  const [reviewOpen, setReviewOpen] = useState(false);
  const [version, setVersion] = useState(0);

  const today = todayStr();
  const from = mode === 'weekly' ? addDays(today, -55) : addDays(today, -(rangeDays - 1));

  const range = useAsync(
    () => window.lifeos.analytics.range(from, today),
    [from, today, refreshToken, version],
  );
  const monthly = useAsync(
    () => window.lifeos.analytics.monthly(month),
    [month, refreshToken, version],
  );
  const reality = useAsync(
    () => window.lifeos.analytics.reality(30),
    [refreshToken, version],
  );
  const weekStart = startOfWeek(today, settings.weekStartsOn);
  const weeklyReview = useAsync(
    () => window.lifeos.reviews.get('weekly', weekStart),
    [weekStart, refreshToken, version],
  );

  const activeRange = mode === 'monthly' ? monthly.data?.range ?? null : range.data;
  const days = activeRange?.days ?? [];

  const chartData = useMemo(() => {
    if (mode === 'weekly') {
      return aggregateWeeks(days, settings.weekStartsOn).map(({ label, days: weekDays }) => {
        const sums = sumDays(weekDays);
        return {
          label,
          segments: [
            { label: 'Produktif', value: Math.max(0, sums.productiveMinutes - sums.studyMinutes), color: CLASS_COLORS.productive },
            { label: 'Belajar', value: sums.studyMinutes, color: CLASS_COLORS.study },
            { label: 'Istirahat', value: sums.breakMinutes, color: CLASS_COLORS.break },
            { label: 'Leisure', value: sums.leisureMinutes, color: CLASS_COLORS.leisure },
            { label: 'Pribadi', value: sums.personalMinutes, color: CLASS_COLORS.personal },
          ],
        };
      });
    }
    return days.map((day) => ({
      label: mode === 'monthly' ? day.date.slice(8, 10) : fmtDayMonth(day.date).replace(/ .*/, ''),
      segments: [
        { label: 'Produktif', value: Math.max(0, day.productiveMinutes - day.studyMinutes), color: CLASS_COLORS.productive },
        { label: 'Belajar', value: day.studyMinutes, color: CLASS_COLORS.study },
        { label: 'Istirahat', value: day.breakMinutes, color: CLASS_COLORS.break },
        { label: 'Leisure', value: day.leisureMinutes, color: CLASS_COLORS.leisure },
        { label: 'Pribadi', value: day.personalMinutes, color: CLASS_COLORS.personal },
      ],
    }));
  }, [days, mode, settings.weekStartsOn]);

  const tasksChart = useMemo(() => {
    if (mode === 'weekly') {
      return aggregateWeeks(days, settings.weekStartsOn).map(({ label, days: weekDays }) => ({
        label,
        value: weekDays.reduce((sum, day) => sum + day.completedTasks, 0),
        title: label,
      }));
    }
    return days.map((day) => ({
      label: fmtDayMonth(day.date).replace(/ .*/, ''),
      value: day.completedTasks,
      title: `${day.date}: ${day.completedTasks} tugas`,
    }));
  }, [days, mode, settings.weekStartsOn]);

  const focusChart = useMemo(() => {
    if (mode === 'weekly') {
      return aggregateWeeks(days, settings.weekStartsOn).map(({ label, days: weekDays }) => ({
        label,
        value: weekDays.reduce((sum, day) => sum + day.focusMinutes, 0),
        title: label,
      }));
    }
    return days.map((day) => ({
      label: fmtDayMonth(day.date).replace(/ .*/, ''),
      value: day.focusMinutes,
      title: `${day.date}: ${day.focusMinutes} menit`,
    }));
  }, [days, mode, settings.weekStartsOn]);

  const distribution = activeRange?.timeDistribution ?? [];
  const donutSegments = distribution.map((item) => ({
    label: item.classification,
    value: item.minutes,
    color: CLASS_COLORS[item.classification],
  }));

  const totals = activeRange?.totals;
  const previous = activeRange?.previous;
  const productiveDelta =
    totals && previous ? totals.productiveMinutes - previous.productiveMinutes : 0;
  const taskDelta = totals && previous ? totals.completedTasks - previous.completedTasks : 0;
  const spanDays = days.length || 1;

  const localInsights = useMemo(() => {
    if (!activeRange) return [];
    const list: Array<{ tone: 'positive' | 'warning' | 'neutral'; title: string; detail: string }> = [];
    if (previous && previous.productiveMinutes > 0) {
      const pct = Math.round(
        ((totals!.productiveMinutes - previous.productiveMinutes) / previous.productiveMinutes) * 100,
      );
      list.push({
        tone: pct >= 0 ? 'positive' : 'neutral',
        title:
          pct >= 0
            ? `Waktu produktif naik ${pct}% dibanding periode sebelumnya`
            : `Waktu produktif turun ${Math.abs(pct)}% dibanding periode sebelumnya`,
        detail: `${totals!.productiveMinutes} menit vs ${previous.productiveMinutes} menit. Naik-turun itu normal.`,
      });
    }
    if (activeRange.plannedVsActual.plannedMinutes > 0) {
      const ratio = activeRange.plannedVsActual.ratio;
      list.push({
        tone: ratio > 1.25 ? 'warning' : 'neutral',
        title:
          ratio > 1.25
            ? 'Estimasi tugas cenderung terlalu optimis'
            : ratio < 0.75 && ratio > 0
              ? 'Estimasi tugas cenderung terlalu longgar'
              : 'Estimasi tugas cukup realistis',
        detail: `Rencana ${activeRange.plannedVsActual.plannedMinutes} menit, aktual ${activeRange.plannedVsActual.actualMinutes} menit (rasio ${ratio || '—'}).`,
      });
    }
    if (activeRange.habitConsistency.possible > 0) {
      list.push({
        tone: activeRange.habitConsistency.rate >= 70 ? 'positive' : 'neutral',
        title: `Konsistensi habit ${activeRange.habitConsistency.rate}%`,
        detail: `${activeRange.habitConsistency.completed} dari ${activeRange.habitConsistency.possible} kemungkinan check-in tercatat.`,
      });
    }
    if (activeRange.bestDay) {
      list.push({
        tone: 'positive',
        title: `Hari paling produktif: ${fmtDateLong(activeRange.bestDay.date)}`,
        detail: `${activeRange.bestDay.productiveMinutes} menit produktif. Perhatikan kondisi hari itu, bukan hanya angkanya.`,
      });
    }
    if (totals && totals.createdTasks > totals.completedTasks) {
      list.push({
        tone: 'warning',
        title: 'Tugas baru lebih banyak daripada yang selesai',
        detail: `${totals.createdTasks} dibuat, ${totals.completedTasks} selesai. Pertimbangkan menutup beberapa komitmen sebelum menambah.`,
      });
    }
    return list.slice(0, 4);
  }, [activeRange, previous, totals]);

  const reviewPayload = weeklyReview.data?.payload as
    | { answers?: Record<string, string> }
    | undefined;
  const reviewFilled = Object.values(reviewPayload?.answers ?? {}).filter((value) =>
    value?.trim(),
  ).length;

  const loading = (mode === 'monthly' ? monthly.loading : range.loading) && !activeRange;
  const error = mode === 'monthly' ? monthly.error : range.error;

  return (
    <>
      <PageHeader
        eyebrow="Analytics & review"
        title="Analytics"
        subtitle="Lihat pola nyata dari waktu yang tercatat. Angka dipakai untuk belajar, bukan menghakimi."
        actions={
          <>
            <Button size="sm" icon="note" onClick={() => setReviewOpen(true)}>
              Review mingguan {reviewFilled > 0 ? `(${reviewFilled}/6)` : ''}
            </Button>
            <Button
              size="sm"
              icon="refresh"
              onClick={() => {
                setVersion((value) => value + 1);
                refresh();
              }}
            >
              Segarkan
            </Button>
          </>
        }
      />

      <div className="toolbar">
        <Segmented
          value={mode}
          onChange={(value) => setMode(value)}
          options={[
            { value: 'daily', label: 'Harian' },
            { value: 'weekly', label: 'Mingguan' },
            { value: 'monthly', label: 'Bulanan' },
          ]}
        />
        {mode === 'daily' ? (
          <div className="range-pills">
            {[7, 30, 90].map((value) => (
              <button
                key={value}
                className={rangeDays === value ? 'active' : ''}
                onClick={() => setRangeDays(value as 7 | 30 | 90)}
              >
                {value} hari
              </button>
            ))}
          </div>
        ) : null}
        {mode === 'weekly' ? <span className="small muted">8 minggu terakhir</span> : null}
        {mode === 'monthly' ? (
          <div className="row" style={{ gap: 5 }}>
            <Button size="sm" variant="ghost" icon="chevronLeft" onClick={() => setMonth((value) => addMonthKey(value, -1))}>
              Sebelumnya
            </Button>
            <span className="small strong nowrap" style={{ minWidth: 120, textAlign: 'center' }}>
              {monthLabel(month)}
            </span>
            <Button size="sm" variant="ghost" onClick={() => setMonth((value) => addMonthKey(value, 1))}>
              Berikutnya
              <Icon name="chevronRight" size={13} />
            </Button>
          </div>
        ) : null}
        <span className="spacer" />
        <span className="tiny muted">
          {activeRange ? `${fmtDateLong(activeRange.from)} – ${fmtDateLong(activeRange.to)}` : ''}
        </span>
      </div>

      {error ? <ErrorBlock message={error} retry={mode === 'monthly' ? monthly.reload : range.reload} /> : null}
      {loading ? <Loading label="Menghitung analitik…" /> : null}

      {activeRange && totals ? (
        <>
          <div className="grid-4">
            <StatCard
              icon="zap"
              label="Waktu produktif"
              value={fmtMinutes(totals.productiveMinutes)}
              foot={
                <span className={productiveDelta >= 0 ? 'text-green' : 'text-amber'}>
                  {productiveDelta >= 0 ? '+' : ''}
                  {productiveDelta} m vs sebelumnya
                </span>
              }
            />
            <StatCard
              icon="book"
              label="Belajar"
              value={fmtMinutes(totals.studyMinutes)}
              foot={<span>{Math.round((totals.studyMinutes / Math.max(1, totals.productiveMinutes)) * 100)}% dari waktu produktif</span>}
            />
            <StatCard
              icon="checkCircle"
              label="Tugas selesai"
              value={totals.completedTasks}
              foot={
                <span className={taskDelta >= 0 ? 'text-green' : 'text-amber'}>
                  {taskDelta >= 0 ? '+' : ''}
                  {taskDelta} vs periode lalu
                </span>
              }
            />
            <StatCard
              icon="habits"
              label="Konsistensi habit"
              value={`${activeRange.habitConsistency.rate}%`}
              foot={<span>{activeRange.habitConsistency.completed}/{activeRange.habitConsistency.possible} check-in</span>}
            />
          </div>

          <div className="grid-2 mt-16">
            <Card>
              <CardHeader
                title="Distribusi waktu"
                subtitle={
                  mode === 'weekly'
                    ? 'Total per minggu'
                    : mode === 'monthly'
                      ? monthLabel(month)
                      : `${rangeDays} hari terakhir`
                }
                icon="chart"
                action={<span className="tiny muted">{fmtMinutes(totals.trackedMinutes)} tercatat</span>}
              />
              <StackedBarChart data={chartData} height={168} formatValue={(value) => fmtMinutes(value)} />
              <div className="mt-12">
                <ChartLegend
                  items={[
                    { label: 'Produktif', color: CLASS_COLORS.productive },
                    { label: 'Belajar', color: CLASS_COLORS.study },
                    { label: 'Istirahat', color: CLASS_COLORS.break },
                    { label: 'Leisure', color: CLASS_COLORS.leisure },
                    { label: 'Pribadi', color: CLASS_COLORS.personal },
                  ]}
                />
              </div>
            </Card>

            <Card>
              <CardHeader title="Rencana vs aktual" subtitle="Estimasi tugas dan hasil nyatanya" icon="target" />
              <div className="row" style={{ gap: 18, flexWrap: 'wrap' }}>
                <div style={{ flex: 1, minWidth: 160 }}>
                  <div className="big-number">{activeRange.plannedVsActual.ratio || '—'}<small>×</small></div>
                  <div className="tiny muted">
                    rasio aktual / estimasi
                  </div>
                  <div className="mt-12">
                    <div className="row between tiny">
                      <span className="muted">Estimasi</span>
                      <span className="mono">{activeRange.plannedVsActual.plannedMinutes} m</span>
                    </div>
                    <div className="row between tiny mt-8">
                      <span className="muted">Aktual</span>
                      <span className="mono">{activeRange.plannedVsActual.actualMinutes} m</span>
                    </div>
                    <div className="row between tiny mt-8">
                      <span className="muted">Rata-rata produktif / hari</span>
                      <span className="mono">{totals.avgProductiveMinutes} m</span>
                    </div>
                  </div>
                </div>
                <div style={{ flex: 1, minWidth: 160 }}>
                  <div className="tiny muted" style={{ lineHeight: 1.55 }}>
                    {activeRange.plannedVsActual.ratio > 1.25
                      ? 'Aktual jauh lebih lama dari estimasi. Coba tambahkan buffer 25–50% saat merencanakan.'
                      : activeRange.plannedVsActual.ratio > 0 && activeRange.plannedVsActual.ratio < 0.75
                        ? 'Aktual lebih cepat dari estimasi. Mungkin kapasitasmu lebih besar dari yang kamu kira.'
                        : 'Estimasi cukup dekat dengan kenyataan. Pertahankan cara merencanakan seperti ini.'}
                  </div>
                  {reality.data ? (
                    <div className="insight-chip mt-12" style={{ border: '1px solid var(--border)' }}>
                      <div className="k">Reality check 30 hari</div>
                      <div className="v">
                        {reality.data.samples > 0
                          ? `${reality.data.avgEstimate} → ${reality.data.avgActual} m`
                          : 'Belum cukup data'}
                      </div>
                      <div className="tiny muted">
                        {reality.data.samples > 0
                          ? `${reality.data.samples} tugas selesai dengan estimasi & aktual`
                          : 'Selesaikan tugas dengan estimasi dan durasi aktual untuk melihat pola.'}
                      </div>
                    </div>
                  ) : null}
                </div>
              </div>
            </Card>
          </div>

          <div className="grid-3 mt-16">
            <Card>
              <CardHeader title="Tugas selesai" subtitle="Per hari / per minggu" icon="tasks" />
              <BarChart data={tasksChart} height={130} formatValue={(value) => `${value} tugas`} />
            </Card>
            <Card>
              <CardHeader title="Menit fokus" subtitle="Dari focus timer" icon="focus" />
              <BarChart data={focusChart} height={130} formatValue={(value) => `${value} m`} />
            </Card>
            <Card>
              <CardHeader title="Komposisi waktu" subtitle={`${fmtMinutes(totals.trackedMinutes)} tercatat`} icon="activity" />
              {donutSegments.length === 0 ? (
                <EmptyState icon="activity" title="Belum ada aktivitas" text="Catat aktivitas untuk melihat komposisi waktu." />
              ) : (
                <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>
                  <Donut
                    segments={donutSegments}
                    size={132}
                    centerValue={fmtMinutes(totals.productiveMinutes)}
                    centerLabel="produktif"
                  />
                  <div className="stack-sm" style={{ flex: 1, minWidth: 110 }}>
                    {donutSegments.map((segment) => (
                      <div className="row between tiny" key={segment.label}>
                        <span className="row" style={{ gap: 5 }}>
                          <span className="dot" style={{ background: segment.color }} />
                          {segment.label}
                        </span>
                        <span className="muted">{segment.value} m</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </Card>
          </div>

          <div className="grid-2 mt-16">
            <Card>
              <CardHeader title="Aktivitas paling banyak" subtitle="Berdasarkan waktu tercatat" icon="trendUp" />
              {activeRange.topActivities.length === 0 ? (
                <EmptyState icon="activity" title="Belum ada data" />
              ) : (
                <div className="stack-sm">
                  {activeRange.topActivities.map((item, index) => (
                    <div key={item.name}>
                      <div className="row between tiny">
                        <span className="strong">
                          {index + 1}. {item.name}
                        </span>
                        <span className="muted">
                          {fmtMinutes(item.minutes)} · {item.sessions} sesi
                        </span>
                      </div>
                      <ProgressBar
                        value={(item.minutes / Math.max(1, activeRange.topActivities[0]!.minutes)) * 100}
                        tone={index === 0 ? 'green' : undefined}
                      />
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card>
              <CardHeader title="Insight periode ini" subtitle="Pola yang bisa dipakai untuk keputusan berikutnya" icon="sparkles" />
              <div className="insight-list">
                {localInsights.map((insight, index) => (
                  <div className={cx('insight', insight.tone)} key={index}>
                    <div className="insight-icon">
                      <Icon
                        name={insight.tone === 'warning' ? 'alert' : insight.tone === 'positive' ? 'trendUp' : 'info'}
                        size={13}
                      />
                    </div>
                    <div className="insight-body">
                      <div className="insight-title">{insight.title}</div>
                      <div className="insight-detail">{insight.detail}</div>
                    </div>
                  </div>
                ))}
                {localInsights.length === 0 ? <div className="tiny muted">Belum cukup data untuk insight.</div> : null}
              </div>
            </Card>
          </div>

          {mode === 'monthly' && monthly.data ? (
            <div className="grid-3 mt-16">
              <Card className="soft">
                <div className="stat-label"><Icon name="learning" size={13} /> Learning</div>
                <div className="big-number mt-8">{monthly.data.learning.studyHours}<small> jam</small></div>
                <div className="tiny muted mt-8">
                  {monthly.data.learning.materialsStudied} materi · pemahaman rata-rata{' '}
                  {monthly.data.learning.avgUnderstanding || '—'}/5
                </div>
              </Card>
              <Card className="soft">
                <div className="stat-label"><Icon name="projects" size={13} /> Projects</div>
                <div className="big-number mt-8">{monthly.data.projects.active}<small> aktif</small></div>
                <div className="tiny muted mt-8">
                  {monthly.data.projects.completed} selesai · rata-rata progres {monthly.data.projects.avgProgress}%
                </div>
              </Card>
              <Card className="soft">
                <div className="stat-label"><Icon name="tasks" size={13} /> Status tugas</div>
                <div className="stack-sm mt-8">
                  {monthly.data.taskStatus.map((row) => (
                    <div className="row between tiny" key={row.status}>
                      <span>{row.status.replace('_', ' ')}</span>
                      <span className="mono">{row.count}</span>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          ) : null}

          <div className="grid-2 mt-16">
            <Card>
              <CardHeader
                title="Review mingguan"
                subtitle={`Minggu mulai ${fmtDateLong(weekStart)}`}
                icon="note"
                action={
                  <Button size="sm" icon="note" onClick={() => setReviewOpen(true)}>
                    {reviewFilled > 0 ? 'Lanjutkan review' : 'Isi review'}
                  </Button>
                }
              />
              <div className="row wrap" style={{ gap: 8 }}>
                {REVIEW_QUESTIONS.map((question) => {
                  const answered = Boolean(reviewPayload?.answers?.[question.key]?.trim());
                  return (
                    <span
                      className={cx('chip', answered ? 'text-green' : '')}
                      key={question.key}
                      style={{ border: '1px solid var(--border)' }}
                    >
                      <Icon name={answered ? 'checkCircle' : 'info'} size={11} />
                      {question.label}
                    </span>
                  );
                })}
              </div>
              <div className="tiny muted mt-12" style={{ lineHeight: 1.55 }}>
                {reviewFilled === 0
                  ? 'Belum diisi. Luangkan 5–10 menit untuk melihat pola minggu ini dan menentukan satu prioritas.'
                  : `${reviewFilled} dari 6 pertanyaan sudah dijawab. Kamu bisa mengubahnya kapan saja.`}
              </div>
            </Card>

            <Card>
              <CardHeader title="Cara membaca analytics" subtitle="Tanpa perbandingan sosial" icon="info" />
              <div className="stack-sm small soft" style={{ lineHeight: 1.65 }}>
                <p>
                  <strong>Waktu produktif</strong> menjumlahkan aktivitas produktif dan belajar.
                  Istirahat tidak dihitung sebagai waktu produktif, tetapi tetap bagian dari ritme.
                </p>
                <p>
                  <strong>Rencana vs aktual</strong> memakai estimasi dan durasi aktual pada tugas.
                  Semakin banyak sampel, semakin berguna angkanya.
                </p>
                <p>
                  <strong>Konsistensi habit</strong> menghitung kesempatan yang benar-benar ada,
                  bukan hari sebelum habit dibuat.
                </p>
                <p>
                  <strong>Tidak ada skor moral.</strong> Angka rendah berarti datanya belum banyak,
                  bukan berarti usahamu kurang.
                </p>
              </div>
            </Card>
          </div>
        </>
      ) : null}

      {reviewOpen ? (
        <WeeklyReviewModal weekStart={weekStart} onClose={() => setReviewOpen(false)} />
      ) : null}
      {weeklyReview.error ? <div className="tiny muted mt-8">Review belum bisa dimuat: {weeklyReview.error}</div> : null}
    </>
  );
}
