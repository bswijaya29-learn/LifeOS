import { useMemo, useState } from 'react';
import type { Priority, Task, TaskStatus } from '../../shared/types';
import { PRIORITY_LABELS, STATUS_LABELS } from '../../shared/api';
import { todayStr } from '../../shared/dates';
import { useApp } from '../app-context';
import { useAsync } from '../hooks';
import {
  addMonthKey,
  calendarCells,
  cx,
  errorText,
  fmtDayMonth,
  fmtMinutes,
  inputDateTime,
  monthLabel,
  relativeDay,
} from '../utils';
import { Icon } from '../components/Icon';
import {
  Button,
  Card,
  EmptyState,
  ErrorBlock,
  IconButton,
  Loading,
  PageHeader,
  Select,
  TextInput,
} from '../components/ui';
import { PriorityBadge, StatusBadge } from '../components/badges';
import { TaskDetailModal, TaskFormModal } from '../components/modals/TaskModals';

type ViewKey =
  | 'today'
  | 'upcoming'
  | 'overdue'
  | 'all'
  | 'completed'
  | 'backlog'
  | 'kanban'
  | 'calendar';

const VIEWS: Array<{ key: ViewKey; label: string }> = [
  { key: 'today', label: 'Hari ini' },
  { key: 'upcoming', label: 'Mendatang' },
  { key: 'overdue', label: 'Lewat tenggat' },
  { key: 'all', label: 'Semua' },
  { key: 'backlog', label: 'Backlog' },
  { key: 'completed', label: 'Selesai' },
  { key: 'kanban', label: 'Kanban' },
  { key: 'calendar', label: 'Kalender' },
];

const STATUS_COLUMNS: TaskStatus[] = ['backlog', 'todo', 'in_progress', 'completed'];

function isOverdue(task: Task): boolean {
  return (
    task.status !== 'completed' &&
    Boolean(task.deadline) &&
    task.deadline!.slice(0, 10) < todayStr()
  );
}

function TaskRow({
  task,
  onOpen,
  onChanged,
  onReschedule,
}: {
  task: Task;
  onOpen: () => void;
  onChanged: () => void;
  onReschedule: () => void;
}) {
  const { toast } = useApp();
  const [busy, setBusy] = useState(false);
  const doneSubtasks = task.subtasks.filter((subtask) => subtask.done).length;
  const ratio =
    task.estimatedMinutes > 0 ? Math.round((task.actualMinutes / task.estimatedMinutes) * 100) : 0;

  const toggleComplete = async () => {
    setBusy(true);
    try {
      if (task.status === 'completed') {
        await window.lifeos.tasks.update(task.id, { status: 'todo' });
        toast('Tugas dibuka kembali.');
      } else {
        await window.lifeos.tasks.complete(task.id);
        toast('Tugas diselesaikan.');
      }
      onChanged();
    } catch (error) {
      toast(errorText(error), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className={cx('task-row', task.status === 'completed' && 'completed')}
      onClick={onOpen}
      role="button"
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === 'Enter') onOpen();
      }}
    >
      <button
        className={cx('task-check', task.status === 'completed' && 'checked')}
        disabled={busy}
        onClick={(event) => {
          event.stopPropagation();
          void toggleComplete();
        }}
        aria-label={task.status === 'completed' ? 'Buka kembali tugas' : 'Selesaikan tugas'}
      >
        <Icon name="check" size={11} />
      </button>

      <div className="task-main">
        <div className="task-title-row">
          <span className="task-title">{task.title}</span>
          <PriorityBadge priority={task.priority} />
          {task.archived ? <span className="badge outline">Arsip</span> : null}
          {task.recurrence !== 'none' ? (
            <span className="badge outline" title={`Berulang ${task.recurrence}`}>
              <Icon name="refresh" size={10} /> {task.recurrence}
            </span>
          ) : null}
        </div>
        <div className="task-meta">
          {task.categoryName ? (
            <span className="meta-item">
              <span className="dot" style={{ background: task.categoryColor ?? 'var(--muted)' }} />
              {task.categoryName}
            </span>
          ) : null}
          {task.courseName ? (
            <span className="meta-item">
              <Icon name="graduation" size={11} />
              {task.courseName}
            </span>
          ) : null}
          {task.projectName ? (
            <span className="meta-item">
              <Icon name="folder" size={11} />
              {task.projectName}
            </span>
          ) : null}
          {task.deadline ? (
            <span className={cx('meta-item', isOverdue(task) && 'overdue')}>
              <Icon name="clock" size={11} />
              {relativeDay(task.deadline)}
              {task.deadline.includes('T') ? ` · ${task.deadline.slice(11, 16)}` : ''}
            </span>
          ) : (
            <span className="meta-item">tanpa tenggat</span>
          )}
          {task.estimatedMinutes > 0 ? (
            <span className="meta-item" title="Estimasi vs aktual">
              <Icon name="timer" size={11} />
              {task.estimatedMinutes} m
              {task.actualMinutes > 0 ? (
                <span className={ratio > 130 ? 'text-amber' : 'muted'}>
                  {' '}
                  / {task.actualMinutes} m
                </span>
              ) : null}
            </span>
          ) : null}
          {task.tags.map((tag) => (
            <span className="chip small" key={tag}>
              #{tag}
            </span>
          ))}
        </div>
        {task.subtasks.length > 0 ? (
          <div className="row" style={{ gap: 8, marginTop: 2 }}>
            <div className="progress task-progress-inline">
              <span style={{ width: `${(doneSubtasks / task.subtasks.length) * 100}%` }} />
            </div>
            <span className="tiny muted">
              {doneSubtasks}/{task.subtasks.length} subtask
            </span>
          </div>
        ) : null}
      </div>

      <div className="task-side" onClick={(event) => event.stopPropagation()}>
        <StatusBadge status={task.status} />
        <IconButton
          icon="calendarPlus"
          label="Jadwalkan ulang"
          size={14}
          onClick={onReschedule}
        />
        <IconButton icon="chevronRight" label="Detail tugas" size={14} onClick={onOpen} />
      </div>
    </div>
  );
}

function KanbanBoard({
  tasks,
  onOpen,
  onChanged,
}: {
  tasks: Task[];
  onOpen: (task: Task) => void;
  onChanged: () => void;
}) {
  const { toast } = useApp();
  const [dragging, setDragging] = useState<number | null>(null);
  const [over, setOver] = useState<TaskStatus | null>(null);

  const move = async (taskId: number, status: TaskStatus) => {
    try {
      await window.lifeos.tasks.update(taskId, { status });
      toast(`Status diubah ke ${STATUS_LABELS[status]}.`);
      onChanged();
    } catch (error) {
      toast(errorText(error), 'error');
    }
  };

  return (
    <div className="kanban">
      {STATUS_COLUMNS.map((status) => {
        const columnTasks = tasks.filter((task) => task.status === status);
        return (
          <div
            key={status}
            className={cx('kanban-col', over === status && 'dragover')}
            onDragOver={(event) => {
              event.preventDefault();
              setOver(status);
            }}
            onDragLeave={() => setOver((value) => (value === status ? null : value))}
            onDrop={(event) => {
              event.preventDefault();
              setOver(null);
              const id = Number(event.dataTransfer.getData('text/task-id') || dragging);
              if (id) void move(id, status);
              setDragging(null);
            }}
          >
            <div className="kanban-head">
              <span>{STATUS_LABELS[status]}</span>
              <span className="kanban-count">{columnTasks.length}</span>
            </div>
            {columnTasks.length === 0 ? (
              <div className="kanban-empty">Tarik tugas ke sini</div>
            ) : (
              columnTasks.map((task) => (
                <div
                  className="kanban-card"
                  key={task.id}
                  draggable
                  onDragStart={(event) => {
                    setDragging(task.id);
                    event.dataTransfer.setData('text/task-id', String(task.id));
                    event.dataTransfer.effectAllowed = 'move';
                  }}
                  onDragEnd={() => setDragging(null)}
                  onClick={() => onOpen(task)}
                >
                  <div className="task-title-row">
                    <span className="task-title">{task.title}</span>
                  </div>
                  <div className="row wrap" style={{ gap: 5 }}>
                    <PriorityBadge priority={task.priority} />
                    {task.deadline ? (
                      <span className={cx('tiny', isOverdue(task) ? 'text-red' : 'muted')}>
                        {relativeDay(task.deadline)}
                      </span>
                    ) : null}
                  </div>
                  {task.tags.length > 0 ? (
                    <div className="row wrap" style={{ gap: 4 }}>
                      {task.tags.slice(0, 3).map((tag) => (
                        <span className="chip small" key={tag}>
                          #{tag}
                        </span>
                      ))}
                    </div>
                  ) : null}
                  {task.subtasks.length > 0 ? (
                    <div className="row" style={{ gap: 6 }}>
                      <div className="progress task-progress-inline">
                        <span
                          style={{
                            width: `${
                              (task.subtasks.filter((item) => item.done).length /
                                task.subtasks.length) *
                              100
                            }%`,
                          }}
                        />
                      </div>
                      <span className="tiny muted">
                        {task.subtasks.filter((item) => item.done).length}/{task.subtasks.length}
                      </span>
                    </div>
                  ) : null}
                </div>
              ))
            )}
          </div>
        );
      })}
    </div>
  );
}

export function Tasks() {
  const { bootstrap, refreshToken, refresh, toast } = useApp();
  const [view, setView] = useState<ViewKey>('today');
  const [search, setSearch] = useState('');
  const [priority, setPriority] = useState<'' | Priority>('');
  const [categoryId, setCategoryId] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [version, setVersion] = useState(0);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  const [detailId, setDetailId] = useState<number | null>(null);
  const [month, setMonth] = useState(todayStr().slice(0, 7));
  const [rescheduleTask, setRescheduleTask] = useState<Task | null>(null);
  const [newDeadline, setNewDeadline] = useState('');
  const [rescheduleNote, setRescheduleNote] = useState('');
  const [busy, setBusy] = useState(false);

  const apiView = view === 'calendar' || view === 'kanban' ? 'all' : view;
  const { data, loading, error, reload } = useAsync(
    () =>
      window.lifeos.tasks.list({
        view: apiView,
        search: search.trim() || undefined,
        priority: priority || undefined,
        categoryId: categoryId ? Number(categoryId) : undefined,
        includeArchived: showArchived,
        limit: 1000,
      }),
    [apiView, search, priority, categoryId, showArchived, refreshToken, version],
  );

  const tasks = data ?? [];
  const tasksByDay = useMemo(() => {
    const map = new Map<string, Task[]>();
    for (const task of tasks) {
      if (!task.deadline) continue;
      const key = task.deadline.slice(0, 10);
      const list = map.get(key) ?? [];
      list.push(task);
      map.set(key, list);
    }
    return map;
  }, [tasks]);

  const bump = () => {
    setVersion((value) => value + 1);
    refresh();
  };

  const openReschedule = (task: Task) => {
    setRescheduleTask(task);
    setNewDeadline(inputDateTime(task.deadline));
    setRescheduleNote('');
  };

  const saveReschedule = async () => {
    if (!rescheduleTask || !newDeadline) {
      toast('Pilih tanggal baru terlebih dahulu.', 'error');
      return;
    }
    setBusy(true);
    try {
      await window.lifeos.tasks.reschedule(rescheduleTask.id, newDeadline, rescheduleNote);
      toast('Deadline diperbarui dan riwayat tersimpan.');
      setRescheduleTask(null);
      bump();
    } catch (error) {
      toast(errorText(error), 'error');
    } finally {
      setBusy(false);
    }
  };

  const activeCount = tasks.filter((task) => task.status !== 'completed').length;

  return (
    <>
      <PageHeader
        eyebrow="Task management"
        title="Tugas"
        subtitle="Kelola komitmen tanpa merasa dikejar. Deadline bisa diubah, riwayat tetap tersimpan."
        actions={
          <>
            <Button
              size="sm"
              icon="refresh"
              onClick={() => {
                reload();
              }}
            >
              Segarkan
            </Button>
            <Button
              size="sm"
              variant="primary"
              icon="plus"
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
            >
              Tugas baru
            </Button>
          </>
        }
      />

      <div className="toolbar">
        <div className="segmented" style={{ flexWrap: 'wrap' }}>
          {VIEWS.map((item) => (
            <button
              key={item.key}
              className={view === item.key ? 'active' : ''}
              onClick={() => setView(item.key)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <span className="tiny muted nowrap">
          {activeCount} terbuka · {tasks.length} total
        </span>
      </div>

      <div className="toolbar">
        <div className="search">
          <Icon name="search" size={15} />
          <TextInput
            type="search"
            placeholder="Cari judul, deskripsi, catatan…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <Select value={priority} onChange={(event) => setPriority(event.target.value as '' | Priority)}>
          <option value="">Semua prioritas</option>
          {(['critical', 'high', 'medium', 'low'] as Priority[]).map((value) => (
            <option key={value} value={value}>
              {PRIORITY_LABELS[value]}
            </option>
          ))}
        </Select>
        <Select value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
          <option value="">Semua kategori</option>
          {bootstrap.categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </Select>
        {view === 'all' || showArchived ? (
          <label className="checkline nowrap">
            <input
              type="checkbox"
              checked={showArchived}
              onChange={(event) => setShowArchived(event.target.checked)}
            />
            Tampilkan arsip
          </label>
        ) : null}
      </div>

      {error ? <ErrorBlock message={error} retry={reload} /> : null}
      {loading && tasks.length === 0 ? <Loading label="Memuat tugas…" /> : null}

      {view === 'calendar' ? (
        <Card flush>
          <div className="row between" style={{ padding: '12px 14px' }}>
            <div className="row" style={{ gap: 6 }}>
              <IconButton
                icon="chevronLeft"
                label="Bulan sebelumnya"
                onClick={() => setMonth((value) => addMonthKey(value, -1))}
              />
              <span className="strong small" style={{ minWidth: 110, textAlign: 'center' }}>
                {monthLabel(month)}
              </span>
              <IconButton
                icon="chevronRight"
                label="Bulan berikutnya"
                onClick={() => setMonth((value) => addMonthKey(value, 1))}
              />
            </div>
            <Button size="sm" icon="refresh" onClick={() => setMonth(todayStr().slice(0, 7))}>
              Bulan ini
            </Button>
          </div>
          <div className="calendar-grid" style={{ borderRadius: 0, border: 'none' }}>
            {['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map((day) => (
              <div className="calendar-head" key={day}>
                {day}
              </div>
            ))}
            {calendarCells(month).map((cell) => {
              const dayTasks = tasksByDay.get(cell.date) ?? [];
              return (
                <div
                  key={cell.date}
                  className={cx(
                    'calendar-day',
                    !cell.inMonth && 'other',
                    cell.date === todayStr() && 'today',
                  )}
                  onDoubleClick={() => {
                    setEditing({
                      id: 0,
                      title: '',
                      status: 'todo',
                      priority: 'medium',
                      deadline: `${cell.date}T09:00`,
                    } as Task);
                    setFormOpen(true);
                  }}
                  title="Klik dua kali untuk menambah tugas di tanggal ini"
                >
                  <div className="calendar-day-num">{Number(cell.date.slice(8, 10))}</div>
                  {dayTasks.slice(0, 3).map((task) => (
                    <button
                      key={task.id}
                      className={cx('cal-event', 'task')}
                      onClick={() => setDetailId(task.id)}
                      title={task.title}
                      style={{ textAlign: 'left', borderTop: 'none', borderRight: 'none', borderBottom: 'none' }}
                    >
                      {task.title}
                    </button>
                  ))}
                  {dayTasks.length > 3 ? (
                    <div className="cal-more">+{dayTasks.length - 3} lagi</div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </Card>
      ) : view === 'kanban' ? (
        <KanbanBoard tasks={tasks} onOpen={(task) => setDetailId(task.id)} onChanged={bump} />
      ) : (
        <div className="task-list">
          {tasks.length === 0 && !loading ? (
            <Card>
              <EmptyState
                icon={view === 'completed' ? 'checkCircle' : 'tasks'}
                title={view === 'completed' ? 'Belum ada tugas selesai' : 'Tidak ada tugas di tampilan ini'}
                text={
                  view === 'overdue'
                    ? 'Tidak ada yang lewat tenggat. Bagus — atau mungkin waktunya meninjau prioritas.'
                    : 'Tambahkan satu tugas kecil, atau ubah filter untuk melihat yang lain.'
                }
                action={
                  <Button
                    size="sm"
                    variant="primary"
                    icon="plus"
                    onClick={() => {
                      setEditing(null);
                      setFormOpen(true);
                    }}
                  >
                    Tugas baru
                  </Button>
                }
              />
            </Card>
          ) : (
            tasks.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                onOpen={() => setDetailId(task.id)}
                onChanged={bump}
                onReschedule={() => openReschedule(task)}
              />
            ))
          )}
        </div>
      )}

      {formOpen ? (
        <TaskFormModal
          task={editing && editing.id > 0 ? editing : null}
          defaults={
            editing && editing.id === 0
              ? { deadline: editing.deadline, status: 'todo', priority: 'medium' }
              : view === 'backlog'
                ? { status: 'backlog' }
                : { status: 'todo' }
          }
          onClose={() => {
            setFormOpen(false);
            setEditing(null);
          }}
          onSaved={() => bump()}
        />
      ) : null}

      {detailId ? (
        <TaskDetailModal
          taskId={detailId}
          onClose={() => setDetailId(null)}
          onChanged={bump}
          onEdit={(task) => {
            setDetailId(null);
            setEditing(task);
            setFormOpen(true);
          }}
        />
      ) : null}

      {rescheduleTask ? (
        <div
          className="modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setRescheduleTask(null);
          }}
        >
          <div className="modal narrow">
            <div className="modal-header">
              <div>
                <div className="modal-title">Jadwalkan ulang</div>
                <div className="modal-subtitle">{rescheduleTask.title}</div>
              </div>
              <IconButton icon="close" label="Tutup" onClick={() => setRescheduleTask(null)} />
            </div>
            <div className="modal-body">
              <div className="tiny muted">
                Deadline lama: {fmtDayMonth(rescheduleTask.deadline ?? '')} ·{' '}
                {rescheduleTask.deadline ?? 'tidak ada'}
                {rescheduleTask.rescheduleCount > 0
                  ? ` · sudah dijadwalkan ulang ${rescheduleTask.rescheduleCount}×`
                  : ''}
              </div>
              <label className="label">Deadline baru</label>
              <TextInput
                type="datetime-local"
                value={newDeadline}
                onChange={(event) => setNewDeadline(event.target.value)}
              />
              <label className="label">Catatan (opsional)</label>
              <TextInput
                value={rescheduleNote}
                placeholder="Contoh: menunggu data dari kelompok"
                onChange={(event) => setRescheduleNote(event.target.value)}
              />
              <div className="tiny muted">
                Tidak ada penalti. Menjadwalkan ulang adalah keputusan sadar, bukan kegagalan.
              </div>
            </div>
            <div className="modal-footer">
              <Button onClick={() => setRescheduleTask(null)}>Batal</Button>
              <Button variant="primary" icon="calendarPlus" disabled={busy} onClick={() => void saveReschedule()}>
                {busy ? 'Menyimpan…' : 'Simpan jadwal'}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
