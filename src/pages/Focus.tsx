import { useEffect, useMemo, useRef, useState } from 'react';
import type { FocusMode, FocusSession } from '../../shared/types';
import { FOCUS_MODE_LABELS } from '../../shared/api';
import { useApp } from '../app-context';
import { useAsync, useNow } from '../hooks';
import { cx, errorText, fmtClock, fmtDateTime, fmtMinutes, relativeDay } from '../utils';
import { Icon } from '../components/Icon';
import {
  Button,
  Card,
  CardHeader,
  EmptyState,
  ErrorBlock,
  Field,
  IconButton,
  Loading,
  Modal,
  PageHeader,
  ProgressRing,
  Select,
  StatCard,
  TextArea,
} from '../components/ui';

const MODE_META: Array<{
  mode: FocusMode;
  label: string;
  detail: string;
  icon: 'target' | 'timer' | 'coffee' | 'zap';
}> = [
  { mode: 'pomodoro', label: 'Pomodoro', detail: 'Sesi fokus klasik', icon: 'target' },
  { mode: 'custom', label: 'Custom', detail: 'Atur durasimu', icon: 'timer' },
  { mode: 'short_break', label: 'Short break', detail: 'Istirahat singkat', icon: 'coffee' },
  { mode: 'long_break', label: 'Long break', detail: 'Istirahat lebih panjang', icon: 'coffee' },
  { mode: 'free', label: 'Bebas', detail: 'Tanpa batas waktu', icon: 'zap' },
];

function FocusRing({
  elapsed,
  planned,
  active,
}: {
  elapsed: number;
  planned: number;
  active: boolean;
}) {
  const size = 270;
  const stroke = 10;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = planned > 0 ? Math.min(1, elapsed / planned) : 0;
  const offset = circumference - progress * circumference;
  const remaining = planned > 0 ? Math.max(0, planned - elapsed) : elapsed;

  return (
    <div className="timer-ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--surface-3)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={active ? 'var(--accent)' : 'var(--green)'}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 320ms ease' }}
        />
      </svg>
      <div className="timer-ring-content">
        <div className="timer-display">{fmtClock(remaining)}</div>
        <div className="tiny muted">
          {planned > 0
            ? progress >= 1
              ? 'Waktu habis'
              : `${Math.round(progress * 100)}% dari target`
            : 'Waktu berjalan'}
        </div>
      </div>
    </div>
  );
}

export function FocusPage() {
  const { bootstrap, settings, refreshToken, refresh, toast, confirm } = useApp();
  const [version, setVersion] = useState(0);
  const [mode, setMode] = useState<FocusMode>('pomodoro');
  const [taskId, setTaskId] = useState('');
  const [customMinutes, setCustomMinutes] = useState('45');
  const [notes, setNotes] = useState('');
  const [finishNotes, setFinishNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [addActual, setAddActual] = useState(true);
  const [summary, setSummary] = useState<{
    session: FocusSession;
    taskTitle: string | null;
  } | null>(null);
  const autoFinishing = useRef(false);

  const active = useAsync(
    () => window.lifeos.focus.active(),
    [refreshToken, version],
  );
  const now = useNow(1000, Boolean(active.data));
  const totals = useAsync(() => window.lifeos.focus.totals(), [refreshToken, version]);
  const history = useAsync(
    () => window.lifeos.focus.history({ limit: 30 }),
    [refreshToken, version],
  );

  const bump = () => {
    setVersion((value) => value + 1);
    refresh();
  };

  const elapsed = active.data
    ? Math.max(
        0,
        Math.floor((now - new Date(active.data.startedAt.replace(' ', 'T')).getTime()) / 1000),
      )
    : 0;
  const planned = active.data?.plannedSeconds ?? 0;
  const remaining = planned > 0 ? Math.max(0, planned - elapsed) : elapsed;
  const isBreak = active.data?.mode === 'short_break' || active.data?.mode === 'long_break';

  useEffect(() => {
    if (!active.data || planned <= 0) {
      if (!active.data) autoFinishing.current = false;
      return;
    }
    if (remaining > 0 || autoFinishing.current) return;
    autoFinishing.current = true;
    void window.lifeos.focus
      .finish({ completed: true, addActualToTask: addActual })
      .then((result) => {
        setSummary({ session: result.session, taskTitle: active.data?.taskTitle ?? null });
        if (settings.notifications) {
          void window.lifeos.notify(
            isBreak ? 'Istirahat selesai' : 'Sesi fokus selesai',
            isBreak ? 'Waktunya kembali dengan energi baru.' : 'Waktu fokus sudah habis.',
          );
        }
        bump();
      })
      .catch((error) => toast(errorText(error), 'error'))
      .finally(() => {
        autoFinishing.current = false;
      });
  }, [remaining, active.data, planned, isBreak, settings.notifications, toast, addActual]);

  const start = async () => {
    setBusy(true);
    try {
      await window.lifeos.focus.start({
        mode,
        taskId: taskId ? Number(taskId) : null,
        plannedMinutes: mode === 'custom' ? Number(customMinutes) || 1 : undefined,
        notes,
      });
      toast('Sesi fokus dimulai. Satu hal saja.');
      bump();
    } catch (error) {
      toast(errorText(error), 'error');
    } finally {
      setBusy(false);
    }
  };

  const finish = async (completed: boolean) => {
    setBusy(true);
    try {
      const result = await window.lifeos.focus.finish({
        completed,
        notes: finishNotes || undefined,
        addActualToTask: addActual,
      });
      setSummary({
        session: result.session,
        taskTitle: active.data?.taskTitle ?? null,
      });
      setFinishNotes('');
      bump();
    } catch (error) {
      toast(errorText(error), 'error');
    } finally {
      setBusy(false);
    }
  };

  const modeMeta = MODE_META.find((item) => item.mode === mode)!;
  const todaySessions = useMemo(
    () =>
      (history.data ?? []).filter(
        (session) => session.startedAt.slice(0, 10) === new Date().toISOString().slice(0, 10),
      ),
    [history.data],
  );
  const todaySeconds = todaySessions.reduce((sum, session) => sum + session.actualSeconds, 0);

  return (
    <>
      <PageHeader
        eyebrow="Focus timer"
        title="Focus"
        subtitle="Pomodoro, custom, atau bebas. Setiap sesi otomatis menjadi aktivitas dan bisa dikaitkan ke tugas."
        actions={
          <Button size="sm" icon="refresh" onClick={() => bump()}>
            Segarkan
          </Button>
        }
      />

      <div className="grid-2">
        <Card className="timer-card">
          {active.data ? (
            <>
              <div className="timer-sub">
                <span className="badge status-in_progress">
                  <Icon name="focus" size={11} />
                  {FOCUS_MODE_LABELS[active.data.mode] ?? active.data.mode}
                </span>
                {active.data.taskTitle ? <span>{active.data.taskTitle}</span> : null}
                <span>mulai {active.data.startedAt.slice(11, 16)}</span>
              </div>
              <FocusRing elapsed={elapsed} planned={planned} active />
              {active.data.notes ? (
                <div className="tiny muted" style={{ maxWidth: 440 }}>{active.data.notes}</div>
              ) : null}
              <div className="stack-sm" style={{ width: '100%', maxWidth: 420 }}>
                <TextArea
                  value={finishNotes}
                  placeholder="Catatan sesi (opsional) — apa yang selesai atau tertinggal?"
                  onChange={(event) => setFinishNotes(event.target.value)}
                  style={{ minHeight: 60 }}
                />
                <label className="checkline">
                  <input
                    type="checkbox"
                    checked={addActual}
                    onChange={(event) => setAddActual(event.target.checked)}
                  />
                  Tambahkan durasi aktual ke tugas terkait
                </label>
              </div>
              <div className="timer-controls">
                <Button
                  variant="success"
                  icon="check"
                  disabled={busy}
                  onClick={() => void finish(planned > 0 && remaining <= 0)}
                >
                  {busy ? 'Menyimpan…' : planned > 0 && remaining <= 0 ? 'Selesaikan sesi' : 'Selesaikan sekarang'}
                </Button>
                <Button
                  variant="ghost"
                  icon="close"
                  disabled={busy}
                  onClick={async () => {
                    const ok = await confirm({
                      title: 'Batalkan sesi fokus?',
                      message:
                        'Sesi yang dibatalkan tidak dicatat sebagai aktivitas. Tidak ada penalti, tapi waktu ini tidak akan terlihat di analitik.',
                      confirmLabel: 'Batalkan sesi',
                      danger: true,
                    });
                    if (!ok) return;
                    try {
                      await window.lifeos.focus.cancel();
                      toast('Sesi fokus dibatalkan.');
                      bump();
                    } catch (error) {
                      toast(errorText(error), 'error');
                    }
                  }}
                >
                  Batalkan
                </Button>
              </div>
              <div className="tiny muted">
                {planned > 0
                  ? `${fmtClock(remaining)} tersisa · waktu berjalan ${fmtClock(elapsed)}`
                  : 'Mode bebas: selesaikan kapan pun kamu merasa cukup.'}
              </div>
            </>
          ) : (
            <>
              <div className="timer-sub">
                <span className="badge outline">Belum ada sesi aktif</span>
                <span>Timer akan berjalan di latar belakang</span>
              </div>
              <div className="timer-mode-tabs">
                {MODE_META.map((item) => (
                  <button
                    key={item.mode}
                    className={cx('timer-chip', mode === item.mode && 'active')}
                    onClick={() => setMode(item.mode)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <div className="timer-display small mono" style={{ opacity: 0.85 }}>
                {mode === 'free'
                  ? '∞'
                  : mode === 'custom'
                    ? `${String(Number(customMinutes) || 0).padStart(2, '0')}:00`
                    : `${String(
                        mode === 'pomodoro'
                          ? settings.focusPomodoroMinutes
                          : mode === 'short_break'
                            ? settings.focusShortBreakMinutes
                            : settings.focusLongBreakMinutes,
                      ).padStart(2, '0')}:00`}
              </div>
              <div className="tiny muted">{modeMeta.detail}</div>
              <div className="stack-sm" style={{ width: '100%', maxWidth: 420 }}>
                {mode === 'custom' ? (
                  <Field label="Durasi custom (menit)">
                    <input
                      type="number"
                      min={1}
                      max={300}
                      value={customMinutes}
                      onChange={(event) => setCustomMinutes(event.target.value)}
                      style={{
                        width: '100%',
                        background: 'var(--surface-2)',
                        border: '1px solid var(--border)',
                        borderRadius: 9,
                        padding: '8px 11px',
                        minHeight: 35,
                      }}
                    />
                  </Field>
                ) : null}
                {!isBreak && mode !== 'short_break' && mode !== 'long_break' ? (
                  <Field label="Kaitkan ke tugas (opsional)">
                    <Select value={taskId} onChange={(event) => setTaskId(event.target.value)}>
                      <option value="">Tanpa tugas</option>
                      {bootstrap.tasks.map((task) => (
                        <option key={task.id} value={task.id}>
                          {task.title}
                        </option>
                      ))}
                    </Select>
                  </Field>
                ) : null}
                <Field label="Niat sesi (opsional)">
                  <input
                    value={notes}
                    placeholder="Contoh: selesaikan bagian 1 laporan"
                    onChange={(event) => setNotes(event.target.value)}
                    style={{
                      width: '100%',
                      background: 'var(--surface-2)',
                      border: '1px solid var(--border)',
                      borderRadius: 9,
                      padding: '8px 11px',
                      minHeight: 35,
                    }}
                  />
                </Field>
              </div>
              <Button variant="primary" size="lg" icon="play" disabled={busy} onClick={() => void start()}>
                {busy ? 'Memulai…' : `Mulai ${modeMeta.label.toLowerCase()}`}
              </Button>
              <div className="tiny muted" style={{ maxWidth: 430 }}>
                Sesi fokus akan tercatat otomatis sebagai aktivitas. Istirahat juga dicatat, karena
                istirahat adalah bagian dari ritme kerja yang sehat.
              </div>
            </>
          )}
        </Card>

        <div className="stack">
          <div className="grid-2">
            <StatCard
              icon="target"
              label="Fokus hari ini"
              value={fmtMinutes(todaySeconds / 60)}
              foot={<span>{todaySessions.length} sesi</span>}
            />
            <StatCard
              icon="clock"
              label="Minggu ini"
              value={fmtMinutes((totals.data?.weekSeconds ?? 0) / 60)}
              foot={<span>total {fmtMinutes((totals.data?.actualSeconds ?? 0) / 60)}</span>}
            />
          </div>
          <Card>
            <CardHeader
              title="Sesi terakhir"
              subtitle="Riwayat fokus tersimpan otomatis"
              icon="clock"
              action={
                <span className="tiny muted">
                  {totals.data?.completedSessions ?? 0}/{totals.data?.sessions ?? 0} selesai
                </span>
              }
            />
            {history.loading ? <Loading label="Memuat sesi…" /> : null}
            {history.error ? <ErrorBlock message={history.error} /> : null}
            {!history.loading && (history.data ?? []).length === 0 ? (
              <EmptyState
                icon="target"
                title="Belum ada sesi fokus"
                text="Mulai satu sesi pendek. 25 menit sudah cukup untuk membuat perbedaan."
              />
            ) : (
              <div className="subtle-scroll stack-sm">
                {(history.data ?? []).map((session) => (
                  <div className="list-hover-item" key={session.id}>
                    <Icon
                      name={
                        session.mode === 'short_break' || session.mode === 'long_break'
                          ? 'coffee'
                          : 'target'
                      }
                      size={14}
                      style={{
                        color:
                          session.mode === 'short_break' || session.mode === 'long_break'
                            ? 'var(--pink)'
                            : 'var(--accent)',
                      }}
                    />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="small strong" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {session.taskTitle ?? FOCUS_MODE_LABELS[session.mode] ?? session.mode}
                      </div>
                      <div className="tiny muted">
                        {fmtDateTime(session.startedAt)} · {fmtMinutes(session.actualSeconds / 60)}
                        {session.completed ? ' · selesai' : ' · dihentikan'}
                      </div>
                    </div>
                    <IconButton
                      icon="trash"
                      label="Hapus sesi"
                      size={13}
                      danger
                      onClick={async () => {
                        const ok = await confirm({
                          title: 'Hapus sesi fokus?',
                          message:
                            'Sesi dan aktivitas otomatisnya akan dihapus. Durasi aktual pada tugas tetap tersimpan.',
                          confirmLabel: 'Hapus sesi',
                          danger: true,
                        });
                        if (!ok) return;
                        try {
                          await window.lifeos.focus.delete(session.id);
                          toast('Sesi fokus dihapus.');
                          bump();
                        } catch (error) {
                          toast(errorText(error), 'error');
                        }
                      }}
                    />
                  </div>
                ))}
              </div>
            )}
          </Card>
          <Card className="soft">
            <div className="row" style={{ gap: 10, alignItems: 'flex-start' }}>
              <Icon name="info" size={16} style={{ color: 'var(--accent)', flex: '0 0 auto' }} />
              <div className="tiny muted" style={{ lineHeight: 1.6 }}>
                <strong className="soft">Tidak ada streak yang bisa rusak.</strong> Menghentikan sesi
                lebih awal tetap dicatat sebagai usaha. Kamu bisa mulai lagi kapan saja.
              </div>
            </div>
          </Card>
        </div>
      </div>

      <div className="grid-4 mt-16">
        <StatCard
          icon="checkCircle"
          label="Sesi selesai"
          value={totals.data?.completedSessions ?? 0}
          foot={<span>dari {totals.data?.sessions ?? 0} sesi</span>}
        />
        <StatCard
          icon="target"
          label="Total fokus"
          value={fmtMinutes((totals.data?.actualSeconds ?? 0) / 60)}
          foot={<span>seluruh waktu</span>}
        />
        <StatCard
          icon="timer"
          label="Pomodoro default"
          value={`${settings.focusPomodoroMinutes} m`}
          foot={<span>break {settings.focusShortBreakMinutes} m</span>}
        />
        <StatCard
          icon="sparkles"
          label="Rata-rata sesi"
          value={fmtMinutes(
            (totals.data?.sessions ?? 0) > 0
              ? (totals.data?.actualSeconds ?? 0) / 60 / totals.data!.sessions
              : 0,
          )}
          foot={<span>per sesi</span>}
        />
      </div>

      {active.loading ? <div className="page-loading">Memeriksa sesi aktif…</div> : null}

      {summary ? (
        <Modal
          size="narrow"
          title={summary.session.completed ? 'Sesi fokus selesai' : 'Sesi dihentikan'}
          subtitle="Ringkasan singkat — tidak ada penilaian."
          onClose={() => setSummary(null)}
          footer={
            <Button variant="primary" icon="check" onClick={() => setSummary(null)}>
              Tutup
            </Button>
          }
        >
          <div className="stack-sm">
            <div className="row between small">
              <span className="muted">Durasi</span>
              <span className="strong">{fmtMinutes(summary.session.actualSeconds / 60)}</span>
            </div>
            <div className="row between small">
              <span className="muted">Mode</span>
              <span className="strong">
                {FOCUS_MODE_LABELS[summary.session.mode] ?? summary.session.mode}
              </span>
            </div>
            <div className="row between small">
              <span className="muted">Tugas</span>
              <span className="strong">
                {summary.taskTitle ?? 'Tanpa tugas terkait'}
              </span>
            </div>
            <div className="row between small">
              <span className="muted">Status</span>
              <span className="strong">
                {summary.session.completed ? 'Selesai sesuai target' : 'Dihentikan lebih awal'}
              </span>
            </div>
            {summary.session.notes ? (
              <>
                <div className="divider" />
                <div className="small soft" style={{ whiteSpace: 'pre-wrap' }}>
                  {summary.session.notes}
                </div>
              </>
            ) : null}
            <div className="tiny muted">
              Sesi ini sudah tercatat sebagai aktivitas dan masuk ke analitik.
            </div>
          </div>
        </Modal>
      ) : null}
    </>
  );
}
