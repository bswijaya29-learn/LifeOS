import { useMemo, useState } from 'react';
import type { Milestone, MilestoneStatus, Project, ProjectStatus, Task } from '../../shared/types';
import { PROJECT_STATUS_LABELS } from '../../shared/api';
import { todayStr } from '../../shared/dates';
import { useApp } from '../app-context';
import { useAsync } from '../hooks';
import { cx, errorText, fmtDateShort, fmtMinutes, relativeDay } from '../utils';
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
  ProgressBar,
  Select,
  StatCard,
  TextArea,
  TextInput,
} from '../components/ui';

const STATUSES: ProjectStatus[] = ['planning', 'active', 'paused', 'completed', 'archived'];
const MILESTONE_STATUSES: MilestoneStatus[] = ['pending', 'in_progress', 'completed'];

function ProjectModal({
  project,
  onClose,
  onSaved,
}: {
  project?: Project | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { toast } = useApp();
  const [name, setName] = useState(project?.name ?? '');
  const [description, setDescription] = useState(project?.description ?? '');
  const [category, setCategory] = useState(project?.category ?? '');
  const [startDate, setStartDate] = useState(project?.startDate ?? '');
  const [targetDate, setTargetDate] = useState(project?.targetDate ?? '');
  const [status, setStatus] = useState<ProjectStatus>(project?.status ?? 'planning');
  const [techStack, setTechStack] = useState(project?.techStack ?? '');
  const [notes, setNotes] = useState(project?.notes ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const save = async () => {
    setError('');
    if (!name.trim()) {
      setError('Nama proyek wajib diisi.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        description,
        category,
        startDate: startDate || null,
        targetDate: targetDate || null,
        status,
        techStack,
        notes,
      };
      if (project) await window.lifeos.projects.update(project.id, payload);
      else await window.lifeos.projects.create(payload);
      toast(project ? 'Proyek diperbarui.' : 'Proyek dibuat.');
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
      title={project ? 'Edit proyek' : 'Proyek baru'}
      subtitle="Proyek adalah wadah. Tugas dan milestone membuatnya bergerak."
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Batal</Button>
          <Button variant="primary" icon="check" disabled={saving} onClick={() => void save()}>
            {saving ? 'Menyimpan…' : 'Simpan'}
          </Button>
        </>
      }
    >
      {error ? <div className="form-error">{error}</div> : null}
      <Field label="Nama proyek">
        <TextInput
          autoFocus
          value={name}
          placeholder="Contoh: Portfolio data pipeline"
          onChange={(event) => setName(event.target.value)}
        />
      </Field>
      <Field label="Deskripsi singkat">
        <TextArea
          value={description}
          placeholder="Masalah yang ingin diselesaikan dan hasil yang diharapkan."
          onChange={(event) => setDescription(event.target.value)}
        />
      </Field>
      <div className="form-grid">
        <Field label="Kategori">
          <TextInput value={category} placeholder="Data / Web / Akademik" onChange={(event) => setCategory(event.target.value)} />
        </Field>
        <Field label="Status">
          <Select value={status} onChange={(event) => setStatus(event.target.value as ProjectStatus)}>
            {STATUSES.map((value) => (
              <option key={value} value={value}>
                {PROJECT_STATUS_LABELS[value]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Tanggal mulai">
          <TextInput type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
        </Field>
        <Field label="Target selesai">
          <TextInput type="date" value={targetDate} onChange={(event) => setTargetDate(event.target.value)} />
        </Field>
        <Field label="Tech stack" className="full" hint="Pisahkan dengan koma.">
          <TextInput
            value={techStack}
            placeholder="Python, DuckDB, dbt, Streamlit"
            onChange={(event) => setTechStack(event.target.value)}
          />
        </Field>
      </div>
      <Field label="Catatan">
        <TextArea value={notes} onChange={(event) => setNotes(event.target.value)} />
      </Field>
    </Modal>
  );
}

function ProjectDetail({
  project,
  tasks,
  onClose,
  onChanged,
  onEdit,
  onOpenTasks,
}: {
  project: Project;
  tasks: Task[];
  onClose: () => void;
  onChanged: () => void;
  onEdit: () => void;
  onOpenTasks: () => void;
}) {
  const { toast, confirm } = useApp();
  const [milestoneTitle, setMilestoneTitle] = useState('');
  const [milestoneDate, setMilestoneDate] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async (fn: () => Promise<unknown>, message: string) => {
    setBusy(true);
    try {
      await fn();
      toast(message);
      onChanged();
    } catch (err) {
      toast(errorText(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const addMilestone = async () => {
    if (!milestoneTitle.trim()) return;
    await run(
      async () => {
        await window.lifeos.projects.addMilestone({
          projectId: project.id,
          title: milestoneTitle.trim(),
          dueDate: milestoneDate || null,
        });
        setMilestoneTitle('');
        setMilestoneDate('');
      },
      'Milestone ditambahkan.',
    );
  };

  const doneMilestones = project.milestones.filter((milestone) => milestone.status === 'completed').length;
  const tech = project.techStack
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

  return (
    <Modal
      size="wide"
      title={project.name}
      subtitle={[project.category, project.status.replace('_', ' ')].filter(Boolean).join(' · ')}
      onClose={onClose}
      footer={
        <>
          <Button
            variant="danger"
            size="sm"
            icon="trash"
            className="left"
            onClick={async () => {
              const ok = await confirm({
                title: 'Hapus proyek?',
                message:
                  'Proyek dan milestone akan dihapus. Tugas yang terkait tetap tersimpan tanpa relasi proyek.',
                confirmLabel: 'Hapus proyek',
                danger: true,
              });
              if (!ok) return;
              try {
                await window.lifeos.projects.delete(project.id);
                toast('Proyek dihapus.');
                onChanged();
                onClose();
              } catch (err) {
                toast(errorText(err), 'error');
              }
            }}
          >
            Hapus
          </Button>
          <Button size="sm" icon="tasks" onClick={onOpenTasks}>
            Lihat tugas
          </Button>
          <Button size="sm" icon="edit" onClick={onEdit}>
            Edit
          </Button>
          <Button size="sm" variant="primary" onClick={onClose}>
            Tutup
          </Button>
        </>
      }
    >
      <div className="row wrap" style={{ gap: 8 }}>
        <span className="badge">{PROJECT_STATUS_LABELS[project.status]}</span>
        <span className="chip">
          {project.doneTaskCount}/{project.taskCount} tugas
        </span>
        <span className="chip">
          {doneMilestones}/{project.milestones.length} milestone
        </span>
        {project.targetDate ? (
          <span className="chip">
            target {relativeDay(project.targetDate)}
          </span>
        ) : null}
      </div>

      <div>
        <div className="row between tiny">
          <span className="muted">Progress</span>
          <span className="muted">{project.progress}%</span>
        </div>
        <ProgressBar value={project.progress} large />
      </div>

      {project.description ? (
        <p className="small soft" style={{ whiteSpace: 'pre-wrap' }}>{project.description}</p>
      ) : null}

      {tech.length > 0 ? (
        <div className="tech-chips">
          {tech.map((item) => (
            <span className="chip" key={item}>
              {item}
            </span>
          ))}
        </div>
      ) : null}

      <div className="grid-2">
        <div>
          <div className="label">Milestone</div>
          <div className="mt-8">
            {project.milestones.length === 0 ? (
              <div className="tiny muted">Belum ada milestone. Pecah proyek menjadi tonggak kecil.</div>
            ) : (
              project.milestones.map((milestone) => (
                <div className={cx('milestone', milestone.status === 'completed' && 'done')} key={milestone.id}>
                  <button
                    className={cx('task-check', milestone.status === 'completed' && 'checked')}
                    disabled={busy}
                    onClick={() =>
                      void run(
                        () =>
                          window.lifeos.projects.updateMilestone(milestone.id, {
                            status: milestone.status === 'completed' ? 'pending' : 'completed',
                          }),
                        milestone.status === 'completed' ? 'Milestone dibuka.' : 'Milestone selesai.',
                      )
                    }
                  >
                    <Icon name="check" size={10} />
                  </button>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="milestone-title">{milestone.title}</div>
                    <div className="tiny muted">
                      {milestone.dueDate ? fmtDateShort(milestone.dueDate) : 'tanpa tanggal'}
                      {milestone.status === 'in_progress' ? ' · dikerjakan' : ''}
                    </div>
                  </div>
                  <Select
                    value={milestone.status}
                    style={{ width: 126, minHeight: 28, fontSize: 11, padding: '3px 8px' }}
                    onChange={(event) =>
                      void run(
                        () =>
                          window.lifeos.projects.updateMilestone(milestone.id, {
                            status: event.target.value as MilestoneStatus,
                          }),
                        'Status milestone diperbarui.',
                      )
                    }
                  >
                    {MILESTONE_STATUSES.map((value) => (
                      <option key={value} value={value}>
                        {value.replace('_', ' ')}
                      </option>
                    ))}
                  </Select>
                  <IconButton
                    icon="trash"
                    label="Hapus milestone"
                    size={12}
                    danger
                    onClick={() =>
                      void run(
                        () => window.lifeos.projects.deleteMilestone(milestone.id),
                        'Milestone dihapus.',
                      )
                    }
                  />
                </div>
              ))
            )}
            <div className="field-row mt-8">
              <TextInput
                value={milestoneTitle}
                placeholder="Milestone baru…"
                onChange={(event) => setMilestoneTitle(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') void addMilestone();
                }}
              />
              <TextInput
                type="date"
                value={milestoneDate}
                style={{ width: 150 }}
                onChange={(event) => setMilestoneDate(event.target.value)}
              />
              <Button size="sm" icon="plus" disabled={busy} onClick={() => void addMilestone()}>
                Tambah
              </Button>
            </div>
          </div>
        </div>

        <div>
          <div className="label">Tugas terkait</div>
          <div className="subtle-scroll mt-8 stack-sm">
            {tasks.length === 0 ? (
              <div className="tiny muted">Belum ada tugas yang dikaitkan ke proyek ini.</div>
            ) : (
              tasks.map((task) => (
                <div className="list-hover-item" key={task.id}>
                  <span
                    className={cx('task-check', task.status === 'completed' && 'checked')}
                    style={{ cursor: 'default' }}
                  >
                    <Icon name="check" size={9} />
                  </span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className={cx('small', task.status === 'completed' && 'muted')} style={{ textDecoration: task.status === 'completed' ? 'line-through' : 'none' }}>
                      {task.title}
                    </div>
                    <div className="tiny muted">
                      {task.deadline ? relativeDay(task.deadline) : 'tanpa tenggat'}
                      {task.estimatedMinutes ? ` · ${fmtMinutes(task.estimatedMinutes)}` : ''}
                    </div>
                  </div>
                </div>
              ))
            )}
            <Button size="sm" icon="tasks" onClick={onOpenTasks}>
              Kelola tugas proyek
            </Button>
          </div>
        </div>
      </div>

      {project.notes ? (
        <div>
          <div className="label">Catatan</div>
          <p className="small soft mt-8" style={{ whiteSpace: 'pre-wrap' }}>{project.notes}</p>
        </div>
      ) : null}
    </Modal>
  );
}

export function Projects() {
  const { refreshToken, refresh, toast } = useApp();
  const [version, setVersion] = useState(0);
  const [filter, setFilter] = useState<'all' | ProjectStatus>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);
  const [detailId, setDetailId] = useState<number | null>(null);

  const projects = useAsync(() => window.lifeos.projects.list(), [refreshToken, version]);
  const tasks = useAsync(
    () => window.lifeos.tasks.list({ limit: 1000, includeArchived: false }),
    [refreshToken, version],
  );

  const bump = () => {
    setVersion((value) => value + 1);
    refresh();
  };

  const list = projects.data ?? [];
  const filtered = filter === 'all' ? list : list.filter((project) => project.status === filter);
  const activeCount = list.filter((project) => project.status === 'active').length;
  const completedCount = list.filter((project) => project.status === 'completed').length;
  const allMilestones = list.flatMap((project) => project.milestones);
  const doneMilestones = allMilestones.filter((milestone) => milestone.status === 'completed').length;
  const avgProgress =
    list.length > 0 ? Math.round(list.reduce((sum, project) => sum + project.progress, 0) / list.length) : 0;

  const current = detailId ? list.find((project) => project.id === detailId) ?? null : null;
  const currentTasks = current
    ? (tasks.data ?? []).filter((task) => task.projectId === current.id)
    : [];

  return (
    <>
      <PageHeader
        eyebrow="Project tracker"
        title="Projects"
        subtitle="Kelola proyek nyata dengan milestone dan tugas. Progres dihitung dari pekerjaan yang selesai."
        actions={
          <>
            <Button
              size="sm"
              variant="primary"
              icon="plus"
              onClick={() => {
                setEditing(null);
                setModalOpen(true);
              }}
            >
              Proyek baru
            </Button>
            <Button size="sm" icon="refresh" onClick={() => bump()}>
              Segarkan
            </Button>
          </>
        }
      />

      <div className="grid-4">
        <StatCard icon="folder" label="Proyek aktif" value={activeCount} foot={<span>dari {list.length} proyek</span>} />
        <StatCard icon="checkCircle" label="Selesai" value={completedCount} foot={<span>arsip tetap tersimpan</span>} />
        <StatCard
          icon="target"
          label="Milestone"
          value={`${doneMilestones}/${allMilestones.length}`}
          foot={<span>tonggak yang sudah lewat</span>}
        />
        <StatCard icon="chart" label="Rata-rata progres" value={`${avgProgress}%`} foot={<span>semua proyek</span>} />
      </div>

      <div className="toolbar mt-16">
        <div className="segmented">
          <button className={filter === 'all' ? 'active' : ''} onClick={() => setFilter('all')}>
            Semua
          </button>
          {STATUSES.map((status) => (
            <button
              key={status}
              className={filter === status ? 'active' : ''}
              onClick={() => setFilter(status)}
            >
              {PROJECT_STATUS_LABELS[status]}
            </button>
          ))}
        </div>
      </div>

      {projects.error ? <ErrorBlock message={projects.error} retry={projects.reload} /> : null}
      {projects.loading && list.length === 0 ? <Loading label="Memuat proyek…" /> : null}

      {filtered.length === 0 && !projects.loading ? (
        <Card>
          <EmptyState
            icon="folder"
            title={filter === 'all' ? 'Belum ada proyek' : 'Tidak ada proyek di status ini'}
            text="Mulai dari satu proyek yang ingin kamu selesaikan, lalu pecah ke milestone dan tugas."
            action={
              <Button
                size="sm"
                icon="plus"
                onClick={() => {
                  setEditing(null);
                  setModalOpen(true);
                }}
              >
                Proyek baru
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="grid-3">
          {filtered.map((project) => {
            const done = project.milestones.filter((milestone) => milestone.status === 'completed').length;
            return (
              <div
                className="project-card"
                key={project.id}
                onClick={() => setDetailId(project.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') setDetailId(project.id);
                }}
              >
                <div className="row between" style={{ alignItems: 'flex-start' }}>
                  <div style={{ minWidth: 0 }}>
                    <div className="project-title">{project.name}</div>
                    <div className="tiny muted">
                      {project.category || 'tanpa kategori'} ·{' '}
                      {project.targetDate ? `target ${relativeDay(project.targetDate)}` : 'tanpa target'}
                    </div>
                  </div>
                  <IconButton
                    icon="edit"
                    label="Edit proyek"
                    size={14}
                    onClick={(event) => {
                      event.stopPropagation();
                      setEditing(project);
                      setModalOpen(true);
                    }}
                  />
                </div>
                <div className="project-desc">{project.description || 'Belum ada deskripsi.'}</div>
                {project.techStack ? (
                  <div className="tech-chips">
                    {project.techStack
                      .split(',')
                      .map((item) => item.trim())
                      .filter(Boolean)
                      .slice(0, 5)
                      .map((item) => (
                        <span className="chip small" key={item}>
                          {item}
                        </span>
                      ))}
                  </div>
                ) : null}
                <div>
                  <div className="row between tiny muted">
                    <span>{project.progress}%</span>
                    <span>
                      {project.doneTaskCount}/{project.taskCount} tugas · {done}/{project.milestones.length} milestone
                    </span>
                  </div>
                  <ProgressBar value={project.progress} />
                </div>
                <div className="row between">
                  <span className="badge">{PROJECT_STATUS_LABELS[project.status]}</span>
                  <span className="tiny muted">
                    {project.milestones.length > 0
                      ? `${done} milestone selesai`
                      : 'belum ada milestone'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {modalOpen ? (
        <ProjectModal
          project={editing}
          onClose={() => {
            setModalOpen(false);
            setEditing(null);
          }}
          onSaved={bump}
        />
      ) : null}

      {current ? (
        <ProjectDetail
          project={current}
          tasks={currentTasks}
          onClose={() => setDetailId(null)}
          onChanged={bump}
          onEdit={() => {
            setEditing(current);
            setModalOpen(true);
            setDetailId(null);
          }}
          onOpenTasks={() => {
            toast('Gunakan halaman Tasks untuk mengelola tugas proyek.', 'info');
            window.location.hash = '/tasks';
          }}
        />
      ) : null}
    </>
  );
}
