import { useMemo, useState } from 'react';
import type { EventType, LifeEvent, Recurrence, Task } from '../../shared/types';
import { addDays, startOfWeek, todayStr } from '../../shared/dates';
import { useApp } from '../app-context';
import { useAsync } from '../hooks';
import {
  addMonthKey,
  calendarCells,
  cx,
  errorText,
  fmtDateLong,
  fmtDayMonth,
  fmtTime,
  inputDateTime,
  monthLabel,
} from '../utils';
import { Icon } from '../components/Icon';
import {
  Button,
  Card,
  EmptyState,
  ErrorBlock,
  Field,
  IconButton,
  Loading,
  Modal,
  PageHeader,
  Select,
  TextArea,
  TextInput,
} from '../components/ui';
import { TaskDetailModal } from '../components/modals/TaskModals';

const EVENT_TYPES: Array<{ value: EventType; label: string }> = [
  { value: 'class', label: 'Kuliah' },
  { value: 'study', label: 'Belajar' },
  { value: 'task', label: 'Pengerjaan tugas' },
  { value: 'break', label: 'Istirahat' },
  { value: 'personal', label: 'Pribadi' },
  { value: 'other', label: 'Lainnya' },
];

const TYPE_COLOR: Record<EventType, string> = {
  class: '#818cf8',
  study: '#22d3ee',
  task: '#a78bfa',
  break: '#f472b6',
  personal: '#34d399',
  other: '#94a3b8',
};

function EventModal({
  event,
  date,
  readOnly,
  onClose,
  onSaved,
  onGoLearning,
}: {
  event?: LifeEvent | null;
  date: string;
  readOnly?: boolean;
  onClose: () => void;
  onSaved: () => void;
  onGoLearning: () => void;
}) {
  const { toast, confirm } = useApp();
  const [title, setTitle] = useState(event?.title ?? '');
  const [type, setType] = useState<EventType>(event?.type ?? 'study');
  const [startAt, setStartAt] = useState(
    inputDateTime(event?.startAt ?? `${date}T09:00:00`),
  );
  const [endAt, setEndAt] = useState(
    inputDateTime(event?.endAt ?? `${date}T10:00:00`),
  );
  const [location, setLocation] = useState(event?.location ?? '');
  const [description, setDescription] = useState(event?.description ?? '');
  const [recurrence, setRecurrence] = useState<Recurrence>(event?.recurrence ?? 'none');
  const [recurrenceEnd, setRecurrenceEnd] = useState(event?.recurrenceEnd ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  if (readOnly) {
    return (
      <Modal
        title={event?.title ?? 'Jadwal kuliah'}
        subtitle="Jadwal ini berasal dari mata kuliah"
        onClose={onClose}
        footer={
          <>
            <Button onClick={onClose}>Tutup</Button>
            <Button variant="primary" icon="learning" onClick={onGoLearning}>
              Buka Learning
            </Button>
          </>
        }
      >
        <div className="kv">
          <span className="k">Waktu</span>
          <span className="v">
            {event ? `${fmtDateLong(event.startAt)} · ${fmtTime(event.startAt)} – ${fmtTime(event.endAt)}` : '—'}
          </span>
        </div>
        <div className="kv">
          <span className="k">Lokasi</span>
          <span className="v">{event?.location || '—'}</span>
        </div>
        <div className="kv">
          <span className="k">Jenis</span>
          <span className="v">Kuliah · berulang mingguan</span>
        </div>
        {event?.description ? <p className="small soft">{event.description}</p> : null}
        <div className="tiny muted">
          Ubah nama, jadwal, atau ruang kelas melalui halaman Learning → Courses.
        </div>
      </Modal>
    );
  }

  const save = async () => {
    setError('');
    if (!title.trim()) {
      setError('Judul jadwal wajib diisi.');
      return;
    }
    if (!startAt || !endAt) {
      setError('Waktu mulai dan selesai wajib diisi.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        type,
        startAt,
        endAt,
        location,
        description,
        recurrence,
        recurrenceEnd: recurrence === 'none' ? null : recurrenceEnd || null,
        color: TYPE_COLOR[type],
      };
      if (event) await window.lifeos.events.update(event.id, payload);
      else await window.lifeos.events.create(payload);
      toast(event ? 'Jadwal diperbarui.' : 'Jadwal ditambahkan.');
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
      title={event ? 'Edit jadwal' : 'Jadwal baru'}
      subtitle={
        event?.recurrence !== 'none'
          ? 'Perubahan berlaku untuk seluruh rangkaian berulang.'
          : 'Blok waktu membantu membuat rencana lebih realistis.'
      }
      onClose={onClose}
      footer={
        <>
          {event ? (
            <Button
              variant="danger"
              size="sm"
              icon="trash"
              className="left"
              onClick={async () => {
                const ok = await confirm({
                  title: 'Hapus jadwal?',
                  message:
                    event.recurrence !== 'none'
                      ? 'Seluruh rangkaian jadwal berulang ini akan dihapus.'
                      : 'Jadwal ini akan dihapus permanen.',
                  confirmLabel: 'Hapus',
                  danger: true,
                });
                if (!ok) return;
                try {
                  await window.lifeos.events.delete(event.id);
                  toast('Jadwal dihapus.');
                  onSaved();
                  onClose();
                } catch (err) {
                  toast(errorText(err), 'error');
                }
              }}
            >
              Hapus
            </Button>
          ) : null}
          <Button onClick={onClose}>Batal</Button>
          <Button variant="primary" icon="check" disabled={saving} onClick={() => void save()}>
            {saving ? 'Menyimpan…' : 'Simpan'}
          </Button>
        </>
      }
    >
      {error ? <div className="form-error">{error}</div> : null}
      <Field label="Judul">
        <TextInput
          autoFocus
          value={title}
          placeholder="Contoh: Blok belajar analitik data"
          onChange={(event) => setTitle(event.target.value)}
        />
      </Field>
      <div className="form-grid">
        <Field label="Jenis">
          <Select value={type} onChange={(event) => setType(event.target.value as EventType)}>
            {EVENT_TYPES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Lokasi">
          <TextInput
            value={location}
            placeholder="Ruang / link / tempat"
            onChange={(event) => setLocation(event.target.value)}
          />
        </Field>
        <Field label="Mulai">
          <TextInput
            type="datetime-local"
            value={startAt}
            onChange={(event) => setStartAt(event.target.value)}
          />
        </Field>
        <Field label="Selesai">
          <TextInput
            type="datetime-local"
            value={endAt}
            onChange={(event) => setEndAt(event.target.value)}
          />
        </Field>
        <Field label="Pengulangan">
          <Select
            value={recurrence}
            onChange={(event) => setRecurrence(event.target.value as Recurrence)}
          >
            <option value="none">Tidak berulang</option>
            <option value="daily">Setiap hari</option>
            <option value="weekly">Setiap minggu</option>
            <option value="monthly">Setiap bulan</option>
          </Select>
        </Field>
        <Field label="Berulang sampai" hint="Kosongkan untuk tanpa batas.">
          <TextInput
            type="date"
            value={recurrenceEnd}
            onChange={(event) => setRecurrenceEnd(event.target.value)}
            disabled={recurrence === 'none'}
          />
        </Field>
      </div>
      <Field label="Catatan">
        <TextArea
          value={description}
          placeholder="Agenda atau persiapan yang perlu dibawa."
          onChange={(event) => setDescription(event.target.value)}
        />
      </Field>
    </Modal>
  );
}

export function CalendarPage() {
  const { settings, refreshToken, refresh, toast } = useApp();
  const [view, setView] = useState<'month' | 'week'>('month');
  const [month, setMonth] = useState(todayStr().slice(0, 7));
  const [selected, setSelected] = useState(todayStr());
  const [version, setVersion] = useState(0);
  const [eventModal, setEventModal] = useState<{ event?: LifeEvent; date: string } | null>(null);
  const [taskId, setTaskId] = useState<number | null>(null);

  const monthStartDate = `${month}-01`;
  const rangeStart =
    view === 'month'
      ? addDays(monthStartDate, -((new Date(monthStartDate).getDay() + 6) % 7))
      : startOfWeek(selected, settings.weekStartsOn);
  const rangeEnd = view === 'month' ? addDays(rangeStart, 41) : addDays(rangeStart, 6);

  const events = useAsync(
    () => window.lifeos.events.list(rangeStart, rangeEnd, true),
    [rangeStart, rangeEnd, refreshToken, version],
  );
  const tasks = useAsync(
    () => window.lifeos.tasks.list({ limit: 1000, includeArchived: false }),
    [refreshToken, version],
  );

  const bump = () => {
    setVersion((value) => value + 1);
    refresh();
  };

  const eventsByDay = useMemo(() => {
    const map = new Map<string, LifeEvent[]>();
    for (const event of events.data ?? []) {
      const key = event.startAt.slice(0, 10);
      const list = map.get(key) ?? [];
      list.push(event);
      map.set(key, list);
    }
    return map;
  }, [events.data]);

  const tasksByDay = useMemo(() => {
    const map = new Map<string, Task[]>();
    for (const task of tasks.data ?? []) {
      if (!task.deadline) continue;
      const key = task.deadline.slice(0, 10);
      const list = map.get(key) ?? [];
      list.push(task);
      map.set(key, list);
    }
    return map;
  }, [tasks.data]);

  const weekDays = useMemo(
    () => Array.from({ length: 7 }, (_, index) => addDays(rangeStart, index)),
    [rangeStart],
  );

  const selectedEvents = eventsByDay.get(selected) ?? [];
  const selectedTasks = tasksByDay.get(selected) ?? [];

  const openEvent = (event: LifeEvent) => {
    setEventModal({ event, date: selected });
  };

  const openNew = (date: string) => {
    setEventModal({ date });
  };

  const renderDay = (date: string, compact = false) => {
    const dayEvents = eventsByDay.get(date) ?? [];
    const dayTasks = tasksByDay.get(date) ?? [];
    return (
      <>
        {dayEvents.slice(0, compact ? 2 : 3).map((event) => (
          <button
            key={`${event.source}-${event.id}-${event.startAt}`}
            className="cal-event"
            style={{ borderLeftColor: event.color, textAlign: 'left' }}
            onClick={(click) => {
              click.stopPropagation();
              openEvent(event);
            }}
            title={`${fmtTime(event.startAt)} ${event.title}`}
          >
            {event.startAt.slice(11, 16)} {event.title}
          </button>
        ))}
        {dayTasks.slice(0, compact ? 1 : 2).map((task) => (
          <button
            key={`task-${task.id}`}
            className="cal-event task"
            style={{ textAlign: 'left', borderTop: 'none', borderRight: 'none', borderBottom: 'none' }}
            onClick={(click) => {
              click.stopPropagation();
              setTaskId(task.id);
            }}
            title={`Tenggat: ${task.title}`}
          >
            ◷ {task.title}
          </button>
        ))}
        {dayEvents.length + dayTasks.length > (compact ? 3 : 5) ? (
          <div className="cal-more">+{dayEvents.length + dayTasks.length - (compact ? 3 : 5)} lagi</div>
        ) : null}
      </>
    );
  };

  return (
    <>
      <PageHeader
        eyebrow="Calendar & scheduling"
        title="Calendar"
        subtitle="Jadwal kuliah berulang, blok belajar, dan tenggat tugas dalam satu tempat."
        actions={
          <>
            <div className="segmented">
              <button className={view === 'month' ? 'active' : ''} onClick={() => setView('month')}>
                Bulan
              </button>
              <button className={view === 'week' ? 'active' : ''} onClick={() => setView('week')}>
                Minggu
              </button>
            </div>
            <Button size="sm" variant="primary" icon="plus" onClick={() => openNew(selected)}>
              Jadwal baru
            </Button>
          </>
        }
      />

      <div className="calendar-layout">
        <Card flush>
          <div className="row between" style={{ padding: '12px 14px' }}>
            <div className="row" style={{ gap: 4 }}>
              <IconButton
                icon="chevronLeft"
                label={view === 'month' ? 'Bulan sebelumnya' : 'Minggu sebelumnya'}
                onClick={() => {
                  if (view === 'month') setMonth((value) => addMonthKey(value, -1));
                  else setSelected((value) => addDays(value, -7));
                }}
              />
              <span className="small strong" style={{ minWidth: 150, textAlign: 'center' }}>
                {view === 'month' ? monthLabel(month) : `${fmtDayMonth(rangeStart)} – ${fmtDayMonth(addDays(rangeStart, 6))}`}
              </span>
              <IconButton
                icon="chevronRight"
                label={view === 'month' ? 'Bulan berikutnya' : 'Minggu berikutnya'}
                onClick={() => {
                  if (view === 'month') setMonth((value) => addMonthKey(value, 1));
                  else setSelected((value) => addDays(value, 7));
                }}
              />
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setMonth(todayStr().slice(0, 7));
                  setSelected(todayStr());
                }}
              >
                Hari ini
              </Button>
            </div>
            <div className="row" style={{ gap: 6 }}>
              {events.loading || tasks.loading ? <div className="spinner" style={{ width: 16, height: 16, borderWidth: 2 }} /> : null}
              <span className="tiny muted">
                {(events.data ?? []).length} jadwal · {(tasks.data ?? []).filter((task) => task.deadline).length} tugas
              </span>
            </div>
          </div>

          {events.error ? <ErrorBlock message={events.error} retry={events.reload} /> : null}

          {view === 'month' ? (
            <div className="calendar-grid" style={{ borderRadius: 0, border: 'none' }}>
              {['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map((day) => (
                <div className="calendar-head" key={day}>
                  {day}
                </div>
              ))}
              {calendarCells(month).map((cell) => (
                <div
                  key={cell.date}
                  className={cx(
                    'calendar-day',
                    !cell.inMonth && 'other',
                    cell.date === todayStr() && 'today',
                    cell.date === selected && 'selected',
                  )}
                  onClick={() => setSelected(cell.date)}
                  onDoubleClick={() => openNew(cell.date)}
                >
                  <div className="calendar-day-num">{Number(cell.date.slice(8, 10))}</div>
                  {renderDay(cell.date)}
                </div>
              ))}
            </div>
          ) : (
            <div className="calendar-week" style={{ border: 'none', borderRadius: 0 }}>
              {weekDays.map((date) => (
                <div
                  key={date}
                  className={cx('week-col', date === todayStr() && 'today', date === selected && 'selected')}
                  onClick={() => setSelected(date)}
                  onDoubleClick={() => openNew(date)}
                >
                  <div className="week-col-head">
                    {DAY_LABEL_MONDAY[(new Date(`${date}T00:00:00`).getDay() + 6) % 7]}
                    <strong>{Number(date.slice(8, 10))}</strong>
                  </div>
                  {renderDay(date, true)}
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <div className="card-header">
            <div>
              <div className="card-title">
                <Icon name="calendar" size={15} />
                {fmtDateLong(selected)}
              </div>
              <div className="card-subtitle">
                {selectedEvents.length} jadwal · {selectedTasks.length} tenggat
              </div>
            </div>
            <IconButton icon="plus" label="Tambah jadwal" onClick={() => openNew(selected)} />
          </div>

          <div className="day-agenda">
            {selectedEvents.length === 0 && selectedTasks.length === 0 ? (
              <EmptyState
                icon="calendar"
                title="Hari ini masih lapang"
                text="Tambahkan jadwal, atau biarkan ruang kosong sebagai bagian dari rencana."
                action={
                  <Button size="sm" icon="plus" onClick={() => openNew(selected)}>
                    Tambah jadwal
                  </Button>
                }
              />
            ) : (
              <>
                {selectedEvents.map((event) => (
                  <div
                    className="agenda-item"
                    key={`${event.source}-${event.id}-${event.startAt}`}
                    style={{ borderLeftColor: event.color }}
                    onClick={() => openEvent(event)}
                  >
                    <div className="agenda-time">
                      {fmtTime(event.startAt)}
                      <br />
                      {fmtTime(event.endAt)}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="agenda-title">{event.title}</div>
                      <div className="agenda-meta">
                        {event.source === 'course' ? 'Kuliah' : typeLabel(event.type)}
                        {event.location ? ` · ${event.location}` : ''}
                        {event.recurrence !== 'none' ? ' · berulang' : ''}
                      </div>
                    </div>
                    {event.source === 'course' ? (
                      <Icon name="graduation" size={13} style={{ color: event.color }} />
                    ) : null}
                  </div>
                ))}
                {selectedTasks.map((task) => (
                  <div
                    className="agenda-item"
                    key={`task-${task.id}`}
                    style={{ borderLeftColor: 'var(--amber)' }}
                    onClick={() => setTaskId(task.id)}
                  >
                    <div className="agenda-time">Tenggat</div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="agenda-title">{task.title}</div>
                      <div className="agenda-meta">
                        {task.categoryName ?? 'Tanpa kategori'} · {task.status.replace('_', ' ')}
                      </div>
                    </div>
                  </div>
                ))}
              </>
            )}
          </div>

          <div className="divider mt-12" />
          <div className="row between">
            <span className="tiny muted">Jadwal kuliah dibuat dari Learning</span>
            <Button size="sm" variant="ghost" icon="arrowRight" onClick={() => window.location.assign('#/learning')}>
              Courses
            </Button>
          </div>
        </Card>
      </div>

      <div className="grid-3 mt-16">
        <Card className="soft">
          <div className="stat-label"><Icon name="graduation" size={13} /> Kelas berulang</div>
          <div className="small soft mt-8">
            Jadwal kuliah otomatis muncul setiap minggu berdasarkan jam yang diatur di halaman
            Learning.
          </div>
        </Card>
        <Card className="soft">
          <div className="stat-label"><Icon name="calendar" size={13} /> Blok belajar</div>
          <div className="small soft mt-8">
            Tambahkan blok waktu untuk belajar atau istirahat. Rencana yang terlihat lebih mudah
            dievaluasi.
          </div>
        </Card>
        <Card className="soft">
          <div className="stat-label"><Icon name="alert" size={13} /> Realitas jadwal</div>
          <div className="small soft mt-8">
            Dashboard memberi peringatan jika total rencana melebihi kapasitas harianmu. Tidak ada
            hukuman untuk mengurangi beban.
          </div>
        </Card>
      </div>

      {eventModal ? (
        <EventModal
          event={eventModal.event}
          date={eventModal.date}
          readOnly={eventModal.event?.source === 'course'}
          onClose={() => setEventModal(null)}
          onSaved={bump}
          onGoLearning={() => {
            window.location.hash = '/learning';
          }}
        />
      ) : null}

      {taskId ? (
        <TaskDetailModal
          taskId={taskId}
          onClose={() => setTaskId(null)}
          onChanged={bump}
          onEdit={() => {
            setTaskId(null);
            toast('Buka halaman Tasks untuk mengedit detail tugas.', 'info');
            window.location.hash = '/tasks';
          }}
        />
      ) : null}
    </>
  );
}

const DAY_LABEL_MONDAY = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

function typeLabel(type: EventType): string {
  return EVENT_TYPES.find((item) => item.value === type)?.label ?? 'Jadwal';
}
