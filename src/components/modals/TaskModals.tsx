import { useState } from 'react';
import type { Priority, Recurrence, Task, TaskInput, TaskStatus } from '../../../shared/types';
import { PRIORITY_LABELS, STATUS_LABELS } from '../../../shared/api';
import { useApp } from '../../app-context';
import { errorText, fmtDateTime, fmtMinutes, inputDateTime, relativeDay } from '../../utils';
import { useAsync } from '../../hooks';
import { Icon } from '../Icon';
import { Badge } from '../badges';
import {
  Button,
  Field,
  IconButton,
  Modal,
  Select,
  TextArea,
  TextInput,
} from '../ui';

let subtaskCounter = 0;

interface SubtaskDraft {
  key: string;
  id?: number;
  title: string;
  done: boolean;
}

export function TaskFormModal({
  task,
  defaults,
  onClose,
  onSaved,
}: {
  task?: Task | null;
  defaults?: Partial<TaskInput>;
  onClose: () => void;
  onSaved: (task: Task) => void;
}) {
  const { bootstrap, toast } = useApp();
  const [title, setTitle] = useState(task?.title ?? defaults?.title ?? '');
  const [description, setDescription] = useState(task?.description ?? defaults?.description ?? '');
  const [categoryId, setCategoryId] = useState(String(task?.categoryId ?? defaults?.categoryId ?? ''));
  const [courseId, setCourseId] = useState(String(task?.courseId ?? ''));
  const [projectId, setProjectId] = useState(String(task?.projectId ?? ''));
  const [priority, setPriority] = useState<Priority>(task?.priority ?? 'medium');
  const [status, setStatus] = useState<TaskStatus>(task?.status ?? defaults?.status ?? 'todo');
  const [deadline, setDeadline] = useState(inputDateTime(task?.deadline ?? defaults?.deadline ?? null));
  const [estimated, setEstimated] = useState(String(task?.estimatedMinutes ?? 0));
  const [actual, setActual] = useState(String(task?.actualMinutes ?? 0));
  const [recurrence, setRecurrence] = useState<Recurrence>(task?.recurrence ?? 'none');
  const [notes, setNotes] = useState(task?.notes ?? '');
  const [tags, setTags] = useState((task?.tags ?? []).join(', '));
  const [subtasks, setSubtasks] = useState<SubtaskDraft[]>(
    (task?.subtasks ?? []).map((subtask) => ({
      key: `s-${subtask.id}`,
      id: subtask.id,
      title: subtask.title,
      done: subtask.done,
    })),
  );
  const [newSubtask, setNewSubtask] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const addSubtask = () => {
    const clean = newSubtask.trim();
    if (!clean) return;
    subtaskCounter += 1;
    setSubtasks((current) => [
      ...current,
      { key: `new-${subtaskCounter}`, title: clean, done: false },
    ]);
    setNewSubtask('');
  };

  const submit = async () => {
    setError('');
    if (!title.trim()) {
      setError('Judul tugas wajib diisi.');
      return;
    }
    setSaving(true);
    try {
      const input: TaskInput = {
        title: title.trim(),
        description,
        categoryId: categoryId ? Number(categoryId) : null,
        courseId: courseId ? Number(courseId) : null,
        projectId: projectId ? Number(projectId) : null,
        priority,
        status,
        deadline: deadline || null,
        estimatedMinutes: Number(estimated) || 0,
        actualMinutes: Number(actual) || 0,
        notes,
        recurrence,
        tags: tags
          .split(',')
          .map((tag) => tag.trim())
          .filter(Boolean),
        subtasks: subtasks
          .filter((subtask) => subtask.title.trim())
          .map((subtask) => ({ id: subtask.id, title: subtask.title.trim(), done: subtask.done })),
      };
      const saved = task
        ? await window.lifeos.tasks.update(task.id, input)
        : await window.lifeos.tasks.create(input);
      toast(task ? 'Tugas diperbarui.' : 'Tugas dibuat.');
      onSaved(saved);
      onClose();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      size="wide"
      title={task ? 'Edit tugas' : 'Tugas baru'}
      subtitle={
        task
          ? 'Perubahan deadline dicatat di riwayat tugas.'
          : 'Prioritaskan satu tugas yang benar-benar penting hari ini.'
      }
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Batal</Button>
          <Button variant="primary" icon="check" onClick={() => void submit()} disabled={saving}>
            {saving ? 'Menyimpan…' : task ? 'Simpan perubahan' : 'Buat tugas'}
          </Button>
        </>
      }
    >
      {error ? <div className="form-error">{error}</div> : null}

      <Field label="Judul tugas">
        <TextInput
          autoFocus
          value={title}
          maxLength={200}
          placeholder="Contoh: Selesaikan latihan SQL window function"
          onChange={(event) => setTitle(event.target.value)}
        />
      </Field>

      <div className="form-grid">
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
        <Field label="Prioritas">
          <Select value={priority} onChange={(event) => setPriority(event.target.value as Priority)}>
            {(['critical', 'high', 'medium', 'low'] as Priority[]).map((value) => (
              <option key={value} value={value}>
                {PRIORITY_LABELS[value]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Status">
          <Select value={status} onChange={(event) => setStatus(event.target.value as TaskStatus)}>
            {(['backlog', 'todo', 'in_progress', 'completed'] as TaskStatus[]).map((value) => (
              <option key={value} value={value}>
                {STATUS_LABELS[value]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Deadline" hint="Kosongkan jika belum ada tenggat.">
          <div className="field-row">
            <TextInput
              type="datetime-local"
              value={deadline}
              onChange={(event) => setDeadline(event.target.value)}
            />
            {deadline ? (
              <IconButton icon="close" label="Hapus deadline" onClick={() => setDeadline('')} />
            ) : null}
          </div>
        </Field>
        <Field label="Estimasi (menit)">
          <TextInput
            type="number"
            min={0}
            step={5}
            value={estimated}
            onChange={(event) => setEstimated(event.target.value)}
          />
        </Field>
        <Field label="Durasi aktual (menit)" hint="Isi jika sudah dikerjakan di luar tracker.">
          <TextInput
            type="number"
            min={0}
            step={5}
            value={actual}
            onChange={(event) => setActual(event.target.value)}
          />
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
        <Field label="Proyek">
          <Select value={projectId} onChange={(event) => setProjectId(event.target.value)}>
            <option value="">Tidak terkait</option>
            {bootstrap.projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Pengulangan" hint="Tugas berulang membuat salinan berikutnya saat selesai.">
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
        <Field label="Tags" hint="Pisahkan dengan koma.">
          <TextInput
            list="lifeos-tag-suggestions"
            value={tags}
            placeholder="sql, latihan, kampus"
            onChange={(event) => setTags(event.target.value)}
          />
          <datalist id="lifeos-tag-suggestions">
            {bootstrap.tags.map((tag) => (
              <option value={tag} key={tag} />
            ))}
          </datalist>
        </Field>
      </div>

      <Field label="Deskripsi">
        <TextArea
          value={description}
          placeholder="Konteks singkat, hasil yang diharapkan, atau link referensi."
          onChange={(event) => setDescription(event.target.value)}
        />
      </Field>

      <Field label="Subtask" hint="Pecah tugas besar menjadi langkah kecil yang bisa dimulai.">
        <div className="stack-sm">
          {subtasks.map((subtask, index) => (
            <div className="field-row" key={subtask.key}>
              <input
                type="checkbox"
                checked={subtask.done}
                onChange={(event) =>
                  setSubtasks((current) =>
                    current.map((item, i) =>
                      i === index ? { ...item, done: event.target.checked } : item,
                    ),
                  )
                }
              />
              <TextInput
                value={subtask.title}
                onChange={(event) =>
                  setSubtasks((current) =>
                    current.map((item, i) =>
                      i === index ? { ...item, title: event.target.value } : item,
                    ),
                  )
                }
              />
              <IconButton
                icon="trash"
                label="Hapus subtask"
                danger
                onClick={() => setSubtasks((current) => current.filter((_, i) => i !== index))}
              />
            </div>
          ))}
          <div className="field-row">
            <TextInput
              value={newSubtask}
              placeholder="Tambah subtask lalu tekan Enter"
              onChange={(event) => setNewSubtask(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  addSubtask();
                }
              }}
            />
            <Button size="sm" icon="plus" onClick={addSubtask}>
              Tambah
            </Button>
          </div>
        </div>
      </Field>

      <Field label="Catatan">
        <TextArea
          value={notes}
          placeholder="Catatan pribadi, hambatan, atau ide."
          onChange={(event) => setNotes(event.target.value)}
        />
      </Field>
    </Modal>
  );
}

export function TaskDetailModal({
  taskId,
  onClose,
  onChanged,
  onEdit,
}: {
  taskId: number;
  onClose: () => void;
  onChanged: () => void;
  onEdit: (task: Task) => void;
}) {
  const { toast, confirm } = useApp();
  const [version, setVersion] = useState(0);
  const { data: task, loading, error, reload } = useAsync(
    () => window.lifeos.tasks.get(taskId),
    [taskId, version],
  );
  const { data: history } = useAsync(
    () => window.lifeos.tasks.history(taskId),
    [taskId, version],
  );
  const [newSubtask, setNewSubtask] = useState('');
  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [newDeadline, setNewDeadline] = useState('');
  const [rescheduleNote, setRescheduleNote] = useState('');
  const [busy, setBusy] = useState(false);

  const bump = () => {
    setVersion((value) => value + 1);
    onChanged();
  };

  const run = async (action: () => Promise<unknown>, message: string) => {
    setBusy(true);
    try {
      await action();
      toast(message);
      bump();
    } catch (err) {
      toast(errorText(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  if (loading && !task) return <Modal title="Tugas" onClose={onClose}><div className="page-loading">Memuat…</div></Modal>;
  if (error) return <Modal title="Tugas" onClose={onClose}><div className="form-error">{error}</div></Modal>;
  if (!task) return null;

  return (
    <Modal
      size="wide"
      title={task.title}
      subtitle={`${task.categoryName ?? 'Tanpa kategori'} · dibuat ${fmtDateTime(task.createdAt)}`}
      onClose={onClose}
      footer={
        <>
          <Button
            variant="danger"
            size="sm"
            icon="trash"
            className="left"
            disabled={busy}
            onClick={async () => {
              const ok = await confirm({
                title: 'Hapus tugas?',
                message:
                  'Tugas, subtask, dan riwayatnya akan dihapus permanen. Tindakan ini tidak bisa dibatalkan.',
                confirmLabel: 'Hapus permanen',
                danger: true,
              });
              if (!ok) return;
              try {
                await window.lifeos.tasks.delete(task.id);
                toast('Tugas dihapus.');
                onChanged();
                onClose();
              } catch (err) {
                toast(errorText(err), 'error');
              }
            }}
          >
            Hapus
          </Button>
          <Button
            size="sm"
            icon="archive"
            disabled={busy}
            onClick={() =>
              void run(
                () => window.lifeos.tasks.archive(task.id, !task.archived),
                task.archived ? 'Tugas dipulihkan.' : 'Tugas diarsipkan.',
              )
            }
          >
            {task.archived ? 'Pulihkan' : 'Arsipkan'}
          </Button>
          <Button size="sm" icon="edit" disabled={busy} onClick={() => onEdit(task)}>
            Edit
          </Button>
          {task.status === 'completed' ? (
            <Button
              size="sm"
              icon="restart"
              disabled={busy}
              onClick={() =>
                void run(
                  () => window.lifeos.tasks.update(task.id, { status: 'todo' }),
                  'Tugas dibuka kembali.',
                )
              }
            >
              Buka kembali
            </Button>
          ) : (
            <Button
              size="sm"
              variant="success"
              icon="check"
              disabled={busy}
              onClick={() =>
                void run(() => window.lifeos.tasks.complete(task.id), 'Tugas diselesaikan.')
              }
            >
              Selesaikan
            </Button>
          )}
          <Button size="sm" variant="primary" onClick={onClose}>
            Tutup
          </Button>
        </>
      }
    >
      <div className="row wrap">
        <Badge className={`priority-${task.priority}`}>{PRIORITY_LABELS[task.priority]}</Badge>
        <Badge className={`status-${task.status}`}>{STATUS_LABELS[task.status]}</Badge>
        {task.archived ? <Badge className="outline">Diarsipkan</Badge> : null}
        {task.tags.map((tag) => (
          <span className="chip small" key={tag}>
            #{tag}
          </span>
        ))}
      </div>

      <div className="grid-2">
        <div>
          <div className="kv">
            <span className="k">Deadline</span>
            <span className={`v ${task.status !== 'completed' && task.deadline && task.deadline < new Date().toISOString().slice(0, 19) ? 'text-red' : ''}`}>
              {task.deadline ? `${relativeDay(task.deadline)} · ${fmtDateTime(task.deadline)}` : 'Tanpa deadline'}
            </span>
          </div>
          <div className="kv">
            <span className="k">Estimasi</span>
            <span className="v">{task.estimatedMinutes ? fmtMinutes(task.estimatedMinutes) : '—'}</span>
          </div>
          <div className="kv">
            <span className="k">Aktual</span>
            <span className="v">{task.actualMinutes ? fmtMinutes(task.actualMinutes) : '—'}</span>
          </div>
          <div className="kv">
            <span className="k">Dijadwalkan ulang</span>
            <span className="v">{task.rescheduleCount}×</span>
          </div>
        </div>
        <div>
          <div className="kv">
            <span className="k">Mata kuliah</span>
            <span className="v">{task.courseName ?? '—'}</span>
          </div>
          <div className="kv">
            <span className="k">Proyek</span>
            <span className="v">{task.projectName ?? '—'}</span>
          </div>
          <div className="kv">
            <span className="k">Berulang</span>
            <span className="v">{task.recurrence === 'none' ? 'Tidak' : task.recurrence}</span>
          </div>
          <div className="kv">
            <span className="k">Diselesaikan</span>
            <span className="v">{task.completedAt ? fmtDateTime(task.completedAt) : 'Belum'}</span>
          </div>
        </div>
      </div>

      {task.description ? (
        <div>
          <div className="label">Deskripsi</div>
          <p className="small soft mt-8" style={{ whiteSpace: 'pre-wrap' }}>{task.description}</p>
        </div>
      ) : null}

      <div>
        <div className="row between">
          <div className="label">Subtask ({task.subtasks.filter((subtask) => subtask.done).length}/{task.subtasks.length})</div>
          {task.subtasks.length > 0 ? (
            <div className="tiny muted">
              {Math.round((task.subtasks.filter((subtask) => subtask.done).length / task.subtasks.length) * 100)}% selesai
            </div>
          ) : null}
        </div>
        <div className="stack-sm mt-8">
          {task.subtasks.map((subtask) => (
            <div className="list-hover-item" key={subtask.id}>
              <button
                className={`task-check ${subtask.done ? 'checked' : ''}`}
                onClick={() =>
                  void run(
                    () => window.lifeos.tasks.toggleSubtask(subtask.id, !subtask.done),
                    subtask.done ? 'Subtask dibuka.' : 'Subtask selesai.',
                  )
                }
                aria-label="Toggle subtask"
              >
                <Icon name="check" size={11} />
              </button>
              <span className={`small ${subtask.done ? 'muted' : ''}`} style={{ flex: 1, textDecoration: subtask.done ? 'line-through' : 'none' }}>
                {subtask.title}
              </span>
              <IconButton
                icon="trash"
                label="Hapus subtask"
                danger
                className="small"
                onClick={() =>
                  void run(() => window.lifeos.tasks.deleteSubtask(subtask.id), 'Subtask dihapus.')
                }
              />
            </div>
          ))}
          <div className="field-row">
            <TextInput
              value={newSubtask}
              placeholder="Tambah subtask…"
              onChange={(event) => setNewSubtask(event.target.value)}
              onKeyDown={async (event) => {
                if (event.key !== 'Enter' || !newSubtask.trim()) return;
                event.preventDefault();
                try {
                  await window.lifeos.tasks.addSubtask(task.id, newSubtask.trim());
                  setNewSubtask('');
                  bump();
                } catch (err) {
                  toast(errorText(err), 'error');
                }
              }}
            />
            <Button
              size="sm"
              icon="plus"
              onClick={async () => {
                if (!newSubtask.trim()) return;
                try {
                  await window.lifeos.tasks.addSubtask(task.id, newSubtask.trim());
                  setNewSubtask('');
                  bump();
                } catch (err) {
                  toast(errorText(err), 'error');
                }
              }}
            >
              Tambah
            </Button>
          </div>
        </div>
      </div>

      <div>
        <div className="row between">
          <div className="label">Jadwalkan ulang</div>
          <Button size="sm" variant="ghost" onClick={() => setRescheduleOpen((value) => !value)}>
            {rescheduleOpen ? 'Tutup' : 'Ubah deadline'}
          </Button>
        </div>
        {rescheduleOpen ? (
          <div className="stack-sm mt-8">
            <TextInput
              type="datetime-local"
              value={newDeadline || inputDateTime(task.deadline)}
              onChange={(event) => setNewDeadline(event.target.value)}
            />
            <TextInput
              placeholder="Alasan / catatan (opsional)"
              value={rescheduleNote}
              onChange={(event) => setRescheduleNote(event.target.value)}
            />
            <Button
              size="sm"
              icon="calendarPlus"
              onClick={async () => {
                const value = newDeadline || inputDateTime(task.deadline);
                if (!value) {
                  toast('Pilih tanggal baru.', 'error');
                  return;
                }
                await run(
                  () => window.lifeos.tasks.reschedule(task.id, value, rescheduleNote),
                  'Tugas dijadwalkan ulang.',
                );
                setRescheduleOpen(false);
                setNewDeadline('');
                setRescheduleNote('');
              }}
            >
              Simpan jadwal baru
            </Button>
            <div className="tiny muted">
              Riwayat tetap tersimpan. Tugas yang lewat deadline tidak dianggap gagal.
            </div>
          </div>
        ) : null}
      </div>

      {task.notes ? (
        <div>
          <div className="label">Catatan</div>
          <p className="small soft mt-8" style={{ whiteSpace: 'pre-wrap' }}>{task.notes}</p>
        </div>
      ) : null}

      <div>
        <div className="label">Riwayat tugas</div>
        <div className="subtle-scroll mt-8">
          {(history ?? []).length === 0 ? (
            <div className="tiny muted">Belum ada riwayat.</div>
          ) : (
            (history ?? []).map((entry) => (
              <div className="list-hover-item" key={entry.id}>
                <Icon name="clock" size={12} />
                <span className="tiny soft" style={{ flex: 1 }}>{entry.message}</span>
                <span className="tiny muted nowrap">{fmtDateTime(entry.createdAt)}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </Modal>
  );
}
