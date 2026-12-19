import { useMemo, useState } from 'react';
import type { Insight, Task, TimelineItem } from '../../shared/types';
import { useApp } from '../app-context';
import { useAsync, useNow } from '../hooks';
import {
  cx,
  fmtClock,
  fmtDateLong,
  fmtMinutes,
  fmtTime,
  relativeDay,
  secondsSince,
} from '../utils';
import { Icon } from '../components/Icon';
import type { IconName } from '../components/Icon';
import {
  Button,
  Card,
  CardHeader,
  EmptyState,
  ErrorBlock,
  Field,
  Loading,
  PageHeader,
  ProgressRing,
  StatCard,
  TextArea,
} from '../components/ui';
import { Modal } from '../components/ui';
import { TaskFormModal } from '../components/modals/TaskModals';
import { ClassificationBadge } from '../components/badges';
import { HabitModal } from './Habits';

function TimelineRow({ item }: { item: TimelineItem }) {
  const icon: IconName =
    item.kind === 'activity'
      ? 'activity'
      : item.kind === 'task'
        ? 'tasks'
        : item.kind === 'class'
          ? 'graduation'
          : 'calendar';
  return (
    <div className={cx('timeline-item', item.status)}>
      <div className="timeline-time">{fmtTime(item.startAt)}</div>
      <div className="timeline-rail">
        <span className="timeline-dot" style={{ color: item.color }} />
      </div>
      <div className="timeline-body">
        <div className="row" style={{ gap: 6 }}>
          <Icon name={icon} size={12} style={{ color: item.color, flex: '0 0 auto' }} />
          <span className="timeline-title">{item.title}</span>
        </div>
        <div className="timeline-meta">
          {item.meta}
          {item.endAt ? ` · selesai ${fmtTime(item.endAt)}` : ''}
          {item.status === 'overdue' ? ' · lewat tenggat' : ''}
        </div>
      </div>
    </div>
  );
}

const TONE_ICON: Record<Insight['tone'], IconName> = {
  positive: 'trendUp',
  warning: 'alert',
  neutral: 'sparkles',
};

function DailyReviewModal({ date, onClose }: { date: string; onClose: () => void }) {
  const { toast, refresh } = useApp();
  const [wins, setWins] = useState('');
  const [challenges, setChallenges] = useState('');
  const [tomorrow, setTomorrow] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const save = async () => {
    setSaving(true);
    setError('');
    try {
      await window.lifeos.reviews.save('daily', date, {
        wins,
        challenges,
        tomorrow,
        answers: { wins, challenges, tomorrow },
      });
      toast('Review harian tersimpan.');
      refresh();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title="Review harian"
      subtitle="Tiga pertanyaan singkat, tanpa penilaian."
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Batal</Button>
          <Button variant="primary" icon="check" onClick={() => void save()} disabled={saving}>
            {saving ? 'Menyimpan…' : 'Simpan review'}
          </Button>
        </>
      }
    >
      {error ? <div className="form-error">{error}</div> : null}
      <Field label="Satu hal yang berjalan baik hari ini">
        <TextArea
          autoFocus
          value={wins}
          placeholder="Sekecil apa pun tetap berarti."
          onChange={(event) => setWins(event.target.value)}
        />
      </Field>
      <Field label="Apa yang terasa sulit?">
        <TextArea
          value={challenges}
          placeholder="Hambatan, distraksi, atau kondisi energi."
          onChange={(event) => setChallenges(event.target.value)}
        />
      </Field>
      <Field label="Satu langkah kecil untuk besok">
        <TextArea
          value={tomorrow}
          placeholder="Pilih langkah yang realistis, bukan daftar panjang."
          onChange={(event) => setTomorrow(event.target.value)}
        />
      </Field>
      <div className="tiny muted">
        Review disimpan lokal. Tidak ada streak yang bisa rusak karena melewatkan satu hari.
      </div>
    </Modal>
  );
}

function QuickAction({
  icon,
  label,
  detail,
  primary,
  wide,
  onClick,
}: {
  icon: IconName;
  label: string;
  detail: string;
  primary?: boolean;
  wide?: boolean;
  onClick: () => void;
}) {
  return (
    <button className={cx('quick-btn', primary && 'primary', wide && 'wide')} onClick={onClick}>
      <Icon name={icon} size={17} />
      <span>{label}</span>
      <small>{detail}</small>
    </button>
  );
}

export function Dashboard() {
  const { bootstrap, settings, navigate, refreshToken, refresh } = useApp();
  const [version, setVersion] = useState(0);
  const [taskModal, setTaskModal] = useState(false);
  const [habitModal, setHabitModal] = useState(false);
  const [reviewModal, setReviewModal] = useState(false);
  const [detailTask, setDetailTask] = useState<Task | null>(null);

  const { data, loading, error, reload } = useAsync(
    () => window.lifeos.dashboard.get(),
    [refreshToken, version],
  );
  const now = useNow(1000, Boolean(data?.activeFocus || data?.activeTimer));

  const bump = () => {
    setVersion((value) => value + 1);
    refresh();
  };

  const timeline = useMemo(() => data?.timeline ?? [], [data]);

  if (loading && !data) return <Loading label="Menyiapkan dashboard…" />;
  if (error) return <ErrorBlock message={error} retry={reload} />;
  if (!data) return null;

  const activeElapsed = data.activeTimer ? secondsSince(data.activeTimer.startedAt) : 0;
  const focusElapsed = data.activeFocus
    ? Math.max(0, Math.floor((now - new Date(data.activeFocus.startedAt).getTime()) / 1000))
    : 0;
  const focusRemaining =
    data.activeFocus && data.activeFocus.plannedSeconds > 0
      ? Math.max(0, data.activeFocus.plannedSeconds - focusElapsed)
      : focusElapsed;

  return (
    <>
      <PageHeader
        eyebrow={fmtDateLong(data.date)}
        title={`${data.greeting}, ${settings.profileName.split(' ')[0] || settings.profileName}`}
        subtitle="Ini bukan penilaian. Ini cermin kecil dari apa yang benar-benar kamu kerjakan hari ini."
        actions={
          <>
            <Button
              size="sm"
              icon="refresh"
              onClick={() => {
                bump();
              }}
            >
              Segarkan
            </Button>
            <Button size="sm" variant="primary" icon="plus" onClick={() => setTaskModal(true)}>
              Tugas baru
            </Button>
          </>
        }
      />

      <div className="hero">
        <Card className="hero-main">
          <div className="hero-top">
            <div>
              <div className="hero-greeting">
                {data.activeFocus
                  ? 'Satu sesi fokus sedang berjalan.'
                  : data.activeTimer
                    ? 'Aktivitas sedang dicatat.'
                    : 'Mulai dari satu hal yang penting.'}
              </div>
              <div className="hero-date">
                <Icon name="sun" size={12} />
                {data.comparison.deltaMinutes >= 0 ? '+' : ''}
                {data.comparison.deltaMinutes} menit produktif dibanding kemarin
              </div>
            </div>
            {data.activeFocus ? (
              <div className="row" style={{ gap: 10 }}>
                <Icon name="target" size={18} style={{ color: 'var(--accent)' }} />
                <div>
                  <div className="mono strong" style={{ fontSize: 20 }}>
                    {fmtClock(focusRemaining)}
                  </div>
                  <div className="tiny muted">
                    {data.activeFocus.taskTitle ?? data.activeFocus.mode.replace('_', ' ')}
                  </div>
                </div>
              </div>
            ) : data.activeTimer ? (
              <div className="row" style={{ gap: 10 }}>
                <Icon name="activity" size={18} style={{ color: 'var(--green)' }} />
                <div>
                  <div className="mono strong" style={{ fontSize: 20 }}>
                    {fmtClock(activeElapsed)}
                  </div>
                  <div className="tiny muted">{data.activeTimer.name}</div>
                </div>
              </div>
            ) : null}
          </div>

          <div className="hero-progress">
            <ProgressRing
              value={data.progress}
              size={124}
              stroke={9}
              sub="progres hari"
            />
            <div className="hero-progress-meta">
              <div className="row between">
                <span className="small strong">Progres hari ini</span>
                <span className="tiny muted">
                  target {data.targets.tasks} tugas · {fmtMinutes(data.targets.studyMinutes)} belajar
                </span>
              </div>
              <div className="row" style={{ gap: 8 }}>
                <div className="progress lg" style={{ flex: 1 }}>
                  <span style={{ width: `${data.progress}%` }} />
                </div>
              </div>
              <div className="tiny muted" style={{ lineHeight: 1.5 }}>
                Progres dihitung dari tugas yang selesai, waktu belajar, dan habit — bukan dari
                seberapa sibuk hari ini terasa.
              </div>
            </div>
          </div>

          <div className="hero-stats">
            <div className="hero-stat">
              <div className="hero-stat-value">{fmtMinutes(data.productiveMinutes)}</div>
              <div className="hero-stat-label">Produktif</div>
            </div>
            <div className="hero-stat">
              <div className="hero-stat-value">{fmtMinutes(data.studyMinutes)}</div>
              <div className="hero-stat-label">Belajar</div>
            </div>
            <div className="hero-stat">
              <div className="hero-stat-value">
                {data.habit.done}/{data.habit.total}
              </div>
              <div className="hero-stat-label">Habit</div>
            </div>
            <div className="hero-stat">
              <div className="hero-stat-value">
                {data.tasks.completed}
                {data.tasks.today > 0 ? (
                  <small style={{ fontSize: 11, color: 'var(--muted)' }}>/{data.tasks.today}</small>
                ) : null}
              </div>
              <div className="hero-stat-label">Tugas selesai</div>
            </div>
          </div>

          <div className="hero-next">
            <div className="hero-next-main">
              <div className="tiny muted">Satu hal berikutnya</div>
              {data.nextTask ? (
                <>
                  <div className="hero-next-title">{data.nextTask.title}</div>
                  <div className="tiny muted">
                    {data.nextTask.categoryName ?? 'Tanpa kategori'}
                    {data.nextTask.deadline
                      ? ` · ${relativeDay(data.nextTask.deadline)}`
                      : ' · tanpa tenggat'}
                    {data.nextTask.estimatedMinutes > 0
                      ? ` · estimasi ${fmtMinutes(data.nextTask.estimatedMinutes)}`
                      : ''}
                  </div>
                </>
              ) : (
                <div className="small soft">
                  Belum ada tugas aktif. Tambahkan satu jika perlu, atau nikmati ruang kosong.
                </div>
              )}
            </div>
            {data.nextTask ? (
              <Button
                size="sm"
                variant="ghost"
                icon="arrowRight"
                onClick={() => setDetailTask(data.nextTask)}
              >
                Buka
              </Button>
            ) : (
              <Button size="sm" variant="ghost" icon="plus" onClick={() => setTaskModal(true)}>
                Tugas
              </Button>
            )}
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Aksi cepat"
            subtitle="Catat dalam beberapa detik"
            icon="zap"
          />
          <div className="quick-actions">
            <QuickAction
              icon="plus"
              label="Tugas baru"
              detail="Tambah satu prioritas"
              primary
              onClick={() => setTaskModal(true)}
            />
            <QuickAction
              icon="target"
              label="Mulai fokus"
              detail="Pomodoro / custom"
              onClick={() => navigate('focus')}
            />
            <QuickAction
              icon="activity"
              label="Catat aktivitas"
              detail="Timer atau manual"
              onClick={() => navigate('activity')}
            />
            <QuickAction
              icon="habits"
              label="Tambah habit"
              detail="Kebiasaan kecil yang diulang"
              onClick={() => setHabitModal(true)}
            />
            <QuickAction
              icon="note"
              label="Review harian"
              detail={data.reviewDone ? 'Sudah diisi hari ini' : 'Tiga pertanyaan'}
              wide
              onClick={() => setReviewModal(true)}
            />
          </div>
          <div className="divider mt-12" />
          <div className="stack-sm">
            <div className="row between tiny">
              <span className="muted">Aktivitas dominan</span>
              <span className="soft">
                {data.topActivity ? `${data.topActivity.name} · ${data.topActivity.minutes} m` : '—'}
              </span>
            </div>
            <div className="row between tiny">
              <span className="muted">Konsistensi 7 hari</span>
              <span className="soft">
                {data.consistency.activeDays}/{data.consistency.window} hari aktif
              </span>
            </div>
            <div className="row between tiny">
              <span className="muted">Istirahat tercatat</span>
              <span className="soft">{fmtMinutes(data.breakMinutes)}</span>
            </div>
          </div>
        </Card>
      </div>

      {data.restart.active ? (
        <div className="restart-card mt-16">
          <div className="restart-icon">
            <Icon name="restart" size={19} />
          </div>
          <div style={{ flex: 1, minWidth: 220 }}>
            <div className="strong small">Mode mulai ulang — bukan hukuman</div>
            <div className="tiny muted mt-8">
              Sudah {data.restart.daysInactive} hari tanpa catatan. Tidak ada data yang hilang.
              {data.restart.suggestion
                ? ` Mulai dari: ${data.restart.suggestion.label}. ${data.restart.suggestion.detail}`
                : ''}
            </div>
          </div>
          {data.restart.suggestion ? (
            <Button
              size="sm"
              variant="primary"
              icon="play"
              onClick={() =>
                data.restart.suggestion?.kind === 'habit'
                  ? navigate('habits')
                  : data.restart.suggestion?.kind === 'study'
                    ? navigate('focus')
                    : navigate('tasks')
              }
            >
              Mulai langkah kecil
            </Button>
          ) : null}
        </div>
      ) : null}

      {data.overplanning?.over ? (
        <div
          className="card mt-12"
          style={{
            borderColor: 'color-mix(in srgb, var(--amber) 35%, var(--border))',
            background: 'var(--amber-soft)',
          }}
        >
          <div className="row wrap" style={{ gap: 10 }}>
            <Icon name="alert" size={17} style={{ color: 'var(--amber)' }} />
            <div className="small soft" style={{ flex: 1 }}>
              <span className="strong">Rencana hari ini melebihi kapasitas realistis.</span>{' '}
              {fmtMinutes(data.overplanning.plannedMinutes)} dari kapasitas{' '}
              {fmtMinutes(data.overplanning.capacityMinutes)}. Pilih yang paling penting, sisanya
              bisa dipindah tanpa rasa bersalah.
            </div>
            <Button size="sm" icon="calendar" onClick={() => navigate('tasks')}>
              Tinjau tugas
            </Button>
          </div>
        </div>
      ) : null}

      <div className="grid-4 mt-16">
        <StatCard
          icon="tasks"
          label="Tugas tersisa"
          value={data.tasks.remaining}
          foot={
            data.tasks.overdue > 0 ? (
              <span className="text-amber">{data.tasks.overdue} lewat tenggat</span>
            ) : (
              <span>tidak ada yang mendesak</span>
            )
          }
        />
        <StatCard
          icon="clock"
          label="Waktu tercatat"
          value={<>{fmtMinutes(data.totalTrackedMinutes)}</>}
          foot={<span>{data.plannedMinutes} menit direncanakan</span>}
        />
        <StatCard
          icon="habits"
          label="Habit hari ini"
          value={`${data.habit.done}/${data.habit.total}`}
          foot={<span>{data.habit.rate}% dari target {data.targets.habitPct}%</span>}
        />
        <StatCard
          icon="flame"
          label="Fokus / istirahat"
          value={`${fmtMinutes(data.productiveMinutes)} / ${fmtMinutes(data.breakMinutes)}`}
          foot={
            <span>
              {data.targets.studyMinutes > 0
                ? `${Math.min(100, Math.round((data.studyMinutes / data.targets.studyMinutes) * 100))}% target belajar`
                : 'atur target di Settings'}
            </span>
          }
        />
      </div>

      <div className="grid-2 mt-16">
        <Card>
          <CardHeader
            title="Agenda hari ini"
            subtitle="Jadwal, aktivitas, dan tenggat dalam satu garis waktu"
            icon="calendar"
            action={
              <button className="card-link" onClick={() => navigate('calendar')}>
                Kalender <Icon name="arrowRight" size={12} />
              </button>
            }
          />
          <div className="timeline subtle-scroll">
            {timeline.length === 0 ? (
              <EmptyState
                icon="calendar"
                title="Belum ada agenda"
                text="Tambahkan jadwal kuliah, blok belajar, atau aktivitas pertama hari ini."
                action={
                  <Button size="sm" icon="calendarPlus" onClick={() => navigate('calendar')}>
                    Tambah jadwal
                  </Button>
                }
              />
            ) : (
              timeline.map((item) => <TimelineRow item={item} key={item.id} />)
            )}
          </div>
        </Card>

        <div className="stack">
          <Card>
            <CardHeader
              title="Insight"
              subtitle="Pola kecil yang bisa kamu pakai hari ini"
              icon="sparkles"
            />
            <div className="insight-list">
              {data.insights.map((insight) => (
                <div className={cx('insight', insight.tone)} key={insight.id}>
                  <div className="insight-icon">
                    <Icon name={TONE_ICON[insight.tone]} size={13} />
                  </div>
                  <div className="insight-body">
                    <div className="insight-title">{insight.title}</div>
                    <div className="insight-detail">{insight.detail}</div>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Prioritas berikutnya"
              subtitle="Satu langkah, bukan seluruh daftar"
              icon="target"
              action={
                <button className="card-link" onClick={() => navigate('tasks')}>
                  Semua tugas <Icon name="arrowRight" size={12} />
                </button>
              }
            />
            {data.nextTask ? (
              <div>
                <div className="row" style={{ gap: 8, alignItems: 'flex-start' }}>
                  <button
                    className="task-check"
                    title="Selesaikan tugas"
                    onClick={async () => {
                      try {
                        await window.lifeos.tasks.complete(data.nextTask!.id);
                        bump();
                      } catch (err) {
                        console.error(err);
                      }
                    }}
                  >
                    <Icon name="check" size={11} />
                  </button>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <button
                      className="strong small"
                      style={{
                        background: 'none',
                        border: 'none',
                        padding: 0,
                        textAlign: 'left',
                        cursor: 'pointer',
                      }}
                      onClick={() => setDetailTask(data.nextTask)}
                    >
                      {data.nextTask.title}
                    </button>
                    <div className="task-meta mt-8">
                      <span>{data.nextTask.categoryName ?? 'Tanpa kategori'}</span>
                      {data.nextTask.deadline ? (
                        <span
                          className={cx(
                            'meta-item',
                            data.nextTask.deadline < data.now ? 'overdue' : '',
                          )}
                        >
                          <Icon name="clock" size={11} />
                          {relativeDay(data.nextTask.deadline)}
                        </span>
                      ) : null}
                      {data.nextTask.estimatedMinutes ? (
                        <span>{fmtMinutes(data.nextTask.estimatedMinutes)}</span>
                      ) : null}
                    </div>
                    {data.nextTask.subtasks.length > 0 ? (
                      <div className="row mt-8" style={{ gap: 8 }}>
                        <div className="progress task-progress-inline">
                          <span
                            style={{
                              width: `${
                                (data.nextTask.subtasks.filter((item) => item.done).length /
                                  data.nextTask.subtasks.length) *
                                100
                              }%`,
                            }}
                          />
                        </div>
                        <span className="tiny muted">
                          {data.nextTask.subtasks.filter((item) => item.done).length}/
                          {data.nextTask.subtasks.length} subtask
                        </span>
                      </div>
                    ) : null}
                  </div>
                </div>
                <div className="row mt-12" style={{ gap: 7 }}>
                  <Button
                    size="sm"
                    icon="focus"
                    onClick={() => {
                      navigate('focus');
                    }}
                  >
                    Fokuskan
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setDetailTask(data.nextTask)}>
                    Detail
                  </Button>
                </div>
              </div>
            ) : (
              <EmptyState
                icon="checkCircle"
                title="Tidak ada tugas terbuka"
                text="Tambahkan tugas baru atau nikmati ruang kosong yang sudah kamu rancang."
                action={
                  <Button size="sm" icon="plus" onClick={() => setTaskModal(true)}>
                    Tugas baru
                  </Button>
                }
              />
            )}
          </Card>
        </div>
      </div>

      {data.reviewDone ? null : (
        <Card className="mt-16" style={{ borderStyle: 'dashed' }}>
          <div className="row wrap" style={{ gap: 12 }}>
            <div className="insight-icon" style={{ background: 'var(--accent-soft)' }}>
              <Icon name="note" size={14} />
            </div>
            <div className="small" style={{ flex: 1, minWidth: 200 }}>
              <span className="strong">Tutup hari dengan review singkat.</span>{' '}
              <span className="muted">
                Tiga pertanyaan untuk melihat apa yang bekerja dan apa yang perlu diubah.
              </span>
            </div>
            <Button size="sm" icon="note" onClick={() => setReviewModal(true)}>
              Isi review harian
            </Button>
          </div>
        </Card>
      )}

      {taskModal ? (
        <TaskFormModal
          defaults={{ status: 'todo', priority: 'medium' }}
          onClose={() => setTaskModal(false)}
          onSaved={() => bump()}
        />
      ) : null}

      {habitModal ? (
        <HabitModal
          onClose={() => setHabitModal(false)}
          onSaved={() => {
            setHabitModal(false);
            bump();
          }}
        />
      ) : null}

      {reviewModal ? (
        <DailyReviewModal date={data.date} onClose={() => setReviewModal(false)} />
      ) : null}

      {detailTask ? (
        <TaskDetailWrapper task={detailTask} onClose={() => setDetailTask(null)} onChanged={bump} />
      ) : null}
    </>
  );
}

import { TaskDetailModal } from '../components/modals/TaskModals';

function TaskDetailWrapper({
  task,
  onClose,
  onChanged,
}: {
  task: Task;
  onClose: () => void;
  onChanged: () => void;
}) {
  const { toast } = useApp();
  return (
    <TaskDetailModal
      taskId={task.id}
      onClose={onClose}
      onChanged={onChanged}
      onEdit={() => {
        onClose();
        toast('Buka halaman Tasks untuk mengedit detail tugas.', 'info');
        window.location.hash = '/tasks';
      }}
    />
  );
}
