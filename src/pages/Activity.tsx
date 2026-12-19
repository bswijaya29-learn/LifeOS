import { useMemo, useState } from 'react';
import type { Activity, ActivityInput, Classification } from '../../shared/types';
import { CLASSIFICATION_LABELS } from '../../shared/api';
import { addDays, toLocalIso, todayStr } from '../../shared/dates';
import { useApp } from '../app-context';
import { useAsync, useNow } from '../hooks';
import {
  cx,
  errorText,
  fmtClock,
  fmtDateLong,
  fmtMinutes,
  fmtTime,
  inputDateTime,
  secondsSince,
} from '../utils';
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
  Select,
  StatCard,
  TextArea,
  TextInput,
} from '../components/ui';
import { ClassificationBadge, classificationColor } from '../components/badges';

const CLASSIFICATIONS: Classification[] = ['productive', 'study', 'break', 'leisure', 'personal'];

function ActivityModal({
  activity,
  onClose,
  onSaved,
}: {
  activity?: Activity | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { bootstrap, toast } = useApp();
  const [name, setName] = useState(activity?.name ?? '');
  const [categoryId, setCategoryId] = useState(String(activity?.categoryId ?? ''));
  const [classification, setClassification] = useState<Classification>(
    activity?.classification ?? 'productive',
  );
  const [startAt, setStartAt] = useState(
    inputDateTime(activity?.startAt ?? toLocalIso(new Date())),
  );
  const [duration, setDuration] = useState(
    activity ? String(Math.max(1, Math.round(activity.durationSeconds / 60))) : '30',
  );
  const [taskId, setTaskId] = useState(String(activity?.taskId ?? ''));
  const [courseId, setCourseId] = useState(String(activity?.courseId ?? ''));
  const [skillId, setSkillId] = useState(String(activity?.skillId ?? ''));
  const [description, setDescription] = useState(activity?.description ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    setError('');
    if (!name.trim()) {
      setError('Nama aktivitas wajib diisi.');
      return;
    }
    if (!startAt) {
      setError('Waktu mulai wajib diisi.');
      return;
    }
    setSaving(true);
    try {
      const input: ActivityInput = {
        name: name.trim(),
        categoryId: categoryId ? Number(categoryId) : null,
        classification,
        startAt,
        durationMinutes: Number(duration) || 1,
        description,
        taskId: taskId ? Number(taskId) : null,
        courseId: courseId ? Number(courseId) : null,
        skillId: skillId ? Number(skillId) : null,
        source: activity?.source ?? 'manual',
      };
      if (activity) {
        await window.lifeos.activities.update(activity.id, input);
        toast('Aktivitas diperbarui.');
      } else {
        await window.lifeos.activities.create(input);
        toast('Aktivitas tercatat.');
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={activity ? 'Edit aktivitas' : 'Catat aktivitas manual'}
      subtitle="Durasi dan waktu bisa disesuaikan kapan saja."
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Batal</Button>
          <Button variant="primary" icon="check" onClick={() => void submit()} disabled={saving}>
            {saving ? 'Menyimpan…' : 'Simpan'}
          </Button>
        </>
      }
    >
      {error ? <div className="form-error">{error}</div> : null}
      <Field label="Apa yang kamu kerjakan?">
        <TextInput
          autoFocus
          value={name}
          maxLength={200}
          placeholder="Contoh: Latihan soal basis data"
          onChange={(event) => setName(event.target.value)}
        />
      </Field>
      <div className="form-grid">
        <Field label="Klasifikasi">
          <Select
            value={classification}
            onChange={(event) => setClassification(event.target.value as Classification)}
          >
            {CLASSIFICATIONS.map((value) => (
              <option key={value} value={value}>
                {CLASSIFICATION_LABELS[value]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Kategori">
          <Select value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
            <option value="">Tanpa kategori</option>
            {bootstrap.categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Mulai">
          <TextInput
            type="datetime-local"
            value={startAt}
            onChange={(event) => setStartAt(event.target.value)}
          />
        </Field>
        <Field label="Durasi (menit)">
          <TextInput
            type="number"
            min={1}
            max={1440}
            value={duration}
            onChange={(event) => setDuration(event.target.value)}
          />
        </Field>
        <Field label="Tugas terkait">
          <Select value={taskId} onChange={(event) => setTaskId(event.target.value)}>
            <option value="">Tidak terkait</option>
            {bootstrap.tasks.map((task) => (
              <option key={task.id} value={task.id}>
                {task.title}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Mata kuliah">
          <Select value={courseId} onChange={(event) => setCourseId(event.target.value)}>
            <option value="">Tidak terkait</option>
            {bootstrap.courses.map((course) => (
              <option key={course.id} value={course.id}>
                {course.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Skill">
          <Select value={skillId} onChange={(event) => setSkillId(event.target.value)}>
            <option value="">Tidak terkait</option>
            {bootstrap.skills.map((skill) => (
              <option key={skill.id} value={skill.id}>
                {skill.name}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <Field label="Catatan">
        <TextArea
          value={description}
          placeholder="Apa yang selesai, apa yang terasa sulit, atau apa yang perlu dilanjutkan."
          onChange={(event) => setDescription(event.target.value)}
        />
      </Field>
    </Modal>
  );
}

export function ActivityPage() {
  const { bootstrap, refreshToken, refresh, toast, confirm } = useApp();
  const [version, setVersion] = useState(0);
  const [range, setRange] = useState<'today' | '7' | '30'>('today');
  const [date, setDate] = useState(todayStr());
  const [classification, setClassification] = useState<'' | Classification>('');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Activity | null>(null);

  const [startName, setStartName] = useState('');
  const [startCategory, setStartCategory] = useState('');
  const [startClassification, setStartClassification] = useState<Classification>('productive');
  const [startTask, setStartTask] = useState('');
  const [startDescription, setStartDescription] = useState('');
  const [stopClassification, setStopClassification] = useState<Classification>('productive');
  const [busy, setBusy] = useState(false);

  const active = useAsync(
    () => window.lifeos.activities.active(),
    [refreshToken, version],
  );
  // Re-render only while a timer is running so the elapsed clock keeps moving.
  useNow(1000, Boolean(active.data));
  const recent = useAsync(() => window.lifeos.activities.recent(), [refreshToken, version]);

  const from = range === 'today' ? date : addDays(todayStr(), range === '7' ? -6 : -29);
  const to = range === 'today' ? date : todayStr();

  const { data, loading, error, reload } = useAsync(
    () =>
      window.lifeos.activities.list({
        from,
        to,
        classification: classification || undefined,
        search: search.trim() || undefined,
        limit: 2000,
      }),
    [from, to, classification, search, refreshToken, version],
  );

  const activities = data ?? [];
  const sortedAsc = useMemo(
    () => [...activities].sort((a, b) => a.startAt.localeCompare(b.startAt)),
    [activities],
  );

  const grouped = useMemo(() => {
    const map = new Map<string, Activity[]>();
    for (const activity of activities) {
      const key = activity.startAt.slice(0, 10);
      const list = map.get(key) ?? [];
      list.push(activity);
      map.set(key, list);
    }
    return [...map.entries()]
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([day, list]) => ({
        day,
        activities: [...list].sort((a, b) => a.startAt.localeCompare(b.startAt)),
      }));
  }, [activities]);

  const totals = useMemo(() => {
    const sum = (value: Classification) =>
      activities
        .filter((activity) => activity.classification === value)
        .reduce((total, activity) => total + activity.durationSeconds, 0);
    const productive = sum('productive');
    const study = sum('study');
    const breakTime = sum('break');
    const leisure = sum('leisure');
    const personal = sum('personal');
    return {
      productive: Math.round((productive + study) / 60),
      study: Math.round(study / 60),
      break: Math.round(breakTime / 60),
      leisure: Math.round(leisure / 60),
      personal: Math.round(personal / 60),
      total: Math.round((productive + study + breakTime + leisure + personal) / 60),
    };
  }, [activities]);

  const bump = () => {
    setVersion((value) => value + 1);
    refresh();
  };

  const startTimer = async () => {
    if (!startName.trim()) {
      toast('Isi nama aktivitas terlebih dahulu.', 'error');
      return;
    }
    setBusy(true);
    try {
      await window.lifeos.activities.start({
        name: startName.trim(),
        categoryId: startCategory ? Number(startCategory) : null,
        classification: startClassification,
        taskId: startTask ? Number(startTask) : null,
        description: startDescription,
      });
      setStopClassification(startClassification);
      toast('Timer berjalan. Fokus pada satu hal.');
      bump();
    } catch (err) {
      toast(errorText(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const stopTimer = async () => {
    setBusy(true);
    try {
      const activity = await window.lifeos.activities.stop({ classification: stopClassification });
      toast(`Tercatat ${Math.round(activity.durationSeconds / 60)} menit: ${activity.name}.`);
      bump();
    } catch (err) {
      toast(errorText(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const deleteActivity = async (activity: Activity) => {
    const ok = await confirm({
      title: 'Hapus aktivitas?',
      message: `Catatan "${activity.name}" akan dihapus permanen.`,
      confirmLabel: 'Hapus',
      danger: true,
    });
    if (!ok) return;
    try {
      await window.lifeos.activities.delete(activity.id);
      toast('Aktivitas dihapus.');
      bump();
    } catch (err) {
      toast(errorText(err), 'error');
    }
  };

  const elapsed = active.data ? secondsSince(active.data.startedAt) : 0;
  const activeColor = bootstrap.categories.find(
    (category) => category.id === active.data?.categoryId,
  )?.color;

  const renderActivity = (activity: Activity) => (
    <div className="activity-block" key={activity.id}>
      <span
        className="activity-bar"
        style={{ background: classificationColor(activity.classification) }}
      />
      <span className="activity-time">
        {fmtTime(activity.startAt)} – {fmtTime(activity.endAt)}
      </span>
      <div className="activity-main">
        <div className="activity-name">{activity.name}</div>
        <div className="activity-meta">
          <ClassificationBadge classification={activity.classification} />
          {activity.categoryName ? (
            <span className="row" style={{ gap: 4 }}>
              <span
                className="dot"
                style={{ background: activity.categoryColor ?? 'var(--muted)' }}
              />
              {activity.categoryName}
            </span>
          ) : null}
          {activity.taskTitle ? (
            <span className="row" style={{ gap: 4 }}>
              <Icon name="tasks" size={10} /> {activity.taskTitle}
            </span>
          ) : null}
          {activity.courseName ? (
            <span className="row" style={{ gap: 4 }}>
              <Icon name="graduation" size={10} /> {activity.courseName}
            </span>
          ) : null}
          {activity.skillName ? (
            <span className="row" style={{ gap: 4 }}>
              <Icon name="code" size={10} /> {activity.skillName}
            </span>
          ) : null}
          {activity.source !== 'manual' ? <span className="badge outline">{activity.source}</span> : null}
        </div>
        {activity.description ? (
          <div className="tiny muted" style={{ marginTop: 3, whiteSpace: 'pre-wrap' }}>
            {activity.description}
          </div>
        ) : null}
      </div>
      <span className="activity-duration">{fmtMinutes(activity.durationSeconds / 60)}</span>
      <IconButton
        icon="edit"
        label="Edit aktivitas"
        size={14}
        onClick={() => {
          setEditing(activity);
          setModalOpen(true);
        }}
      />
      <IconButton
        icon="trash"
        label="Hapus aktivitas"
        size={14}
        danger
        onClick={() => void deleteActivity(activity)}
      />
    </div>
  );

  return (
    <>
      <PageHeader
        eyebrow="Activity tracker"
        title="Aktivitas"
        subtitle="Catat apa yang benar-benar terjadi. Timer berjalan otomatis, entri manual tetap cepat."
        actions={
          <>
            <Button
              size="sm"
              icon="plus"
              onClick={() => {
                setEditing(null);
                setModalOpen(true);
              }}
            >
              Catat manual
            </Button>
            <Button size="sm" icon="refresh" onClick={() => reload()}>
              Segarkan
            </Button>
          </>
        }
      />

      {active.data ? (
        <Card className="timer-card" style={{ padding: 22 }}>
          <div className="timer-sub">
            <span className="badge status-in_progress">
              <span className="dot" style={{ background: activeColor ?? 'var(--accent)' }} />
              Timer berjalan
            </span>
            {active.data.categoryName ? <span>{active.data.categoryName}</span> : null}
            <ClassificationBadge classification={active.data.classification} />
          </div>
          <div className="timer-display small mono">{fmtClock(elapsed)}</div>
          <div>
            <div className="strong" style={{ fontSize: 17 }}>{active.data.name}</div>
            {active.data.taskTitle ? (
              <div className="tiny muted mt-8">
                <Icon name="tasks" size={11} /> {active.data.taskTitle}
              </div>
            ) : null}
            {active.data.description ? (
              <div className="tiny muted mt-8" style={{ maxWidth: 520 }}>{active.data.description}</div>
            ) : null}
          </div>
          <div className="row wrap" style={{ justifyContent: 'center' }}>
            <Select
              value={stopClassification}
              onChange={(event) => setStopClassification(event.target.value as Classification)}
              style={{ width: 170 }}
            >
              {CLASSIFICATIONS.map((value) => (
                <option key={value} value={value}>
                  {CLASSIFICATION_LABELS[value]}
                </option>
              ))}
            </Select>
            <Button variant="success" icon="stop" disabled={busy} onClick={() => void stopTimer()}>
              Hentikan & simpan
            </Button>
            <Button
              variant="ghost"
              icon="close"
              disabled={busy}
              onClick={async () => {
                const ok = await confirm({
                  title: 'Batalkan timer?',
                  message: 'Waktu yang sudah berjalan tidak akan disimpan.',
                  confirmLabel: 'Batalkan timer',
                  danger: true,
                });
                if (!ok) return;
                await window.lifeos.activities.cancel();
                toast('Timer dibatalkan.');
                bump();
              }}
            >
              Batalkan
            </Button>
          </div>
          <div className="tiny muted" style={{ fontSize: 10 }}>
            Berjalan sejak {fmtTime(active.data.startedAt)}. Timer otomatis menyimpan sebagai aktivitas.
          </div>
        </Card>
      ) : (
        <Card>
          <CardHeader
            title="Mulai timer aktivitas"
            subtitle="Satu klik, berjalan di latar belakang"
            icon="play"
          />
          <div className="form-grid">
            <Field label="Aktivitas" className="full">
              <TextInput
                value={startName}
                list="recent-activity-names"
                placeholder="Contoh: Belajar SQL, menulis laporan, istirahat"
                onChange={(event) => setStartName(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') void startTimer();
                }}
              />
              <datalist id="recent-activity-names">
                {(recent.data ?? []).map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
            </Field>
            <Field label="Klasifikasi">
              <Select
                value={startClassification}
                onChange={(event) => setStartClassification(event.target.value as Classification)}
              >
                {CLASSIFICATIONS.map((value) => (
                  <option key={value} value={value}>
                    {CLASSIFICATION_LABELS[value]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Kategori">
              <Select value={startCategory} onChange={(event) => setStartCategory(event.target.value)}>
                <option value="">Tanpa kategori</option>
                {bootstrap.categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Tugas (opsional)">
              <Select value={startTask} onChange={(event) => setStartTask(event.target.value)}>
                <option value="">Tidak terkait</option>
                {bootstrap.tasks.map((task) => (
                  <option key={task.id} value={task.id}>
                    {task.title}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Catatan (opsional)">
              <TextInput
                value={startDescription}
                placeholder="Konteks singkat"
                onChange={(event) => setStartDescription(event.target.value)}
              />
            </Field>
          </div>
          <div className="row mt-12 wrap">
            <Button variant="primary" icon="play" disabled={busy} onClick={() => void startTimer()}>
              {busy ? 'Memulai…' : 'Mulai timer'}
            </Button>
            {(recent.data ?? []).slice(0, 4).map((name) => (
              <button
                key={name}
                className="chip"
                style={{ border: '1px solid var(--border)', cursor: 'pointer' }}
                onClick={() => setStartName(name)}
              >
                {name}
              </button>
            ))}
          </div>
          {active.loading ? <div className="tiny muted mt-8">Memeriksa timer…</div> : null}
        </Card>
      )}

      <div className="grid-4 mt-16">
        <StatCard
          icon="clock"
          label="Total tercatat"
          value={fmtMinutes(totals.total)}
          foot={<span>{range === 'today' ? 'hari ini' : `${range} hari terakhir`}</span>}
        />
        <StatCard
          icon="zap"
          label="Produktif"
          value={fmtMinutes(totals.productive)}
          foot={<span>termasuk belajar</span>}
        />
        <StatCard
          icon="book"
          label="Belajar"
          value={fmtMinutes(totals.study)}
          foot={<span>{totals.total > 0 ? Math.round((totals.study / totals.total) * 100) : 0}% dari waktu tercatat</span>}
        />
        <StatCard
          icon="coffee"
          label="Istirahat"
          value={fmtMinutes(totals.break)}
          foot={<span>istirahat juga bagian dari kerja</span>}
        />
      </div>

      <div className="section">
        <div className="section-head">
          <div className="section-title">Riwayat aktivitas</div>
          <div className="segmented">
            <button className={range === 'today' ? 'active' : ''} onClick={() => setRange('today')}>
              Hari ini
            </button>
            <button className={range === '7' ? 'active' : ''} onClick={() => setRange('7')}>
              7 hari
            </button>
            <button className={range === '30' ? 'active' : ''} onClick={() => setRange('30')}>
              30 hari
            </button>
          </div>
        </div>

        <div className="toolbar">
          {range === 'today' ? (
            <div className="row" style={{ gap: 4 }}>
              <IconButton icon="chevronLeft" label="Hari sebelumnya" onClick={() => setDate((value) => addDays(value, -1))} />
              <span className="small strong" style={{ minWidth: 170, textAlign: 'center' }}>
                {fmtDateLong(date)}
              </span>
              <IconButton
                icon="chevronRight"
                label="Hari berikutnya"
                onClick={() => setDate((value) => addDays(value, 1))}
                disabled={date >= todayStr()}
              />
              <Button size="sm" variant="ghost" onClick={() => setDate(todayStr())}>
                Hari ini
              </Button>
            </div>
          ) : (
            <span className="small muted">
              {fmtDateLong(from)} – {fmtDateLong(to)}
            </span>
          )}
          <div className="search">
            <Icon name="search" size={15} />
            <TextInput
              type="search"
              placeholder="Cari aktivitas…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <Select
            value={classification}
            onChange={(event) => setClassification(event.target.value as '' | Classification)}
            style={{ width: 150 }}
          >
            <option value="">Semua klasifikasi</option>
            {CLASSIFICATIONS.map((value) => (
              <option key={value} value={value}>
                {CLASSIFICATION_LABELS[value]}
              </option>
            ))}
          </Select>
        </div>

        {error ? <ErrorBlock message={error} retry={reload} /> : null}
        {loading && activities.length === 0 ? <Loading /> : null}
        {!loading && activities.length === 0 ? (
          <Card>
            <EmptyState
              icon="activity"
              title="Belum ada aktivitas tercatat"
              text="Mulai timer di atas atau catat aktivitas manual untuk membangun gambaran harimu."
              action={
                <Button size="sm" icon="plus" onClick={() => setModalOpen(true)}>
                  Catat manual
                </Button>
              }
            />
          </Card>
        ) : range === 'today' ? (
          <Card>
            <div className="activity-timeline">{sortedAsc.map(renderActivity)}</div>
          </Card>
        ) : (
          <div className="stack">
            {grouped.map((group) => (
              <Card key={group.day}>
                <CardHeader
                  title={fmtDateLong(group.day)}
                  subtitle={`${group.activities.length} aktivitas · ${fmtMinutes(
                    group.activities.reduce((sum, item) => sum + item.durationSeconds, 0) / 60,
                  )}`}
                />
                <div className="activity-timeline">
                  {group.activities.map(renderActivity)}
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      {modalOpen ? (
        <ActivityModal
          activity={editing}
          onClose={() => {
            setModalOpen(false);
            setEditing(null);
          }}
          onSaved={bump}
        />
      ) : null}
    </>
  );
}
