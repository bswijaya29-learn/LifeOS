import { useMemo, useState } from 'react';
import type {
  Course,
  CourseMaterial,
  ScheduleSlot,
  Skill,
  SkillResource,
  SkillTask,
} from '../../shared/types';
import { DAY_NAMES, todayStr } from '../../shared/dates';
import { useApp } from '../app-context';
import { useAsync } from '../hooks';
import { cx, errorText, fmtDateShort, fmtMinutes } from '../utils';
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

const COLORS = ['#6366f1', '#22d3ee', '#34d399', '#f59e0b', '#f472b6', '#a78bfa', '#ef4444'];

function CourseModal({
  course,
  onClose,
  onSaved,
}: {
  course?: Course | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { toast } = useApp();
  const [name, setName] = useState(course?.name ?? '');
  const [code, setCode] = useState(course?.code ?? '');
  const [lecturer, setLecturer] = useState(course?.lecturer ?? '');
  const [semester, setSemester] = useState(course?.semester ?? '');
  const [color, setColor] = useState(course?.color ?? COLORS[0]!);
  const [notes, setNotes] = useState(course?.notes ?? '');
  const [schedule, setSchedule] = useState<ScheduleSlot[]>(
    course?.schedule?.length ? course.schedule : [{ day: 1, start: '08:00', end: '10:00', room: '' }],
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const patchSlot = (index: number, patch: Partial<ScheduleSlot>) => {
    setSchedule((current) =>
      current.map((slot, i) => (i === index ? { ...slot, ...patch } : slot)),
    );
  };

  const save = async () => {
    setError('');
    if (!name.trim()) {
      setError('Nama mata kuliah wajib diisi.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        code,
        lecturer,
        semester,
        color,
        notes,
        schedule: schedule.filter((slot) => slot.start && slot.end),
      };
      if (course) await window.lifeos.courses.update(course.id, payload);
      else await window.lifeos.courses.create(payload);
      toast(course ? 'Mata kuliah diperbarui.' : 'Mata kuliah ditambahkan.');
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
      size="wide"
      title={course ? 'Edit mata kuliah' : 'Mata kuliah baru'}
      subtitle="Jadwal yang diisi di sini otomatis muncul di Calendar setiap minggu."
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
      <div className="form-grid">
        <Field label="Nama mata kuliah" className="full">
          <TextInput
            autoFocus
            value={name}
            placeholder="Contoh: Basis Data Lanjut"
            onChange={(event) => setName(event.target.value)}
          />
        </Field>
        <Field label="Kode">
          <TextInput value={code} placeholder="IF-302" onChange={(event) => setCode(event.target.value)} />
        </Field>
        <Field label="Dosen">
          <TextInput value={lecturer} onChange={(event) => setLecturer(event.target.value)} />
        </Field>
        <Field label="Semester">
          <TextInput value={semester} placeholder="Ganjil 2026/2027" onChange={(event) => setSemester(event.target.value)} />
        </Field>
        <Field label="Warna">
          <div className="row wrap" style={{ gap: 6 }}>
            {COLORS.map((value) => (
              <button
                key={value}
                type="button"
                aria-label={`Warna ${value}`}
                onClick={() => setColor(value)}
                style={{
                  width: 26,
                  height: 26,
                  borderRadius: 8,
                  background: value,
                  border: color === value ? '2px solid var(--text)' : '2px solid transparent',
                  cursor: 'pointer',
                }}
              />
            ))}
          </div>
        </Field>
      </div>

      <div>
        <div className="row between" style={{ marginBottom: 8 }}>
          <span className="label">Jadwal mingguan</span>
          <Button
            size="sm"
            icon="plus"
            onClick={() =>
              setSchedule((current) => [
                ...current,
                { day: 1, start: '08:00', end: '10:00', room: '' },
              ])
            }
          >
            Slot
          </Button>
        </div>
        <div className="stack-sm">
          {schedule.map((slot, index) => (
            <div className="form-grid" key={`slot-${index}`} style={{ gridTemplateColumns: '1.1fr 1fr 1fr 1.2fr auto' }}>
              <Select value={String(slot.day)} onChange={(event) => patchSlot(index, { day: Number(event.target.value) })}>
                {DAY_NAMES.map((day, i) => (
                  <option key={day} value={i + 1}>
                    {day}
                  </option>
                ))}
              </Select>
              <TextInput
                type="time"
                value={slot.start}
                onChange={(event) => patchSlot(index, { start: event.target.value })}
              />
              <TextInput
                type="time"
                value={slot.end}
                onChange={(event) => patchSlot(index, { end: event.target.value })}
              />
              <TextInput
                placeholder="Ruangan"
                value={slot.room ?? ''}
                onChange={(event) => patchSlot(index, { room: event.target.value })}
              />
              <IconButton
                icon="trash"
                label="Hapus slot"
                danger
                onClick={() => setSchedule((current) => current.filter((_, i) => i !== index))}
              />
            </div>
          ))}
          {schedule.length === 0 ? (
            <div className="tiny muted">Belum ada jadwal. Kamu bisa menambahkannya nanti.</div>
          ) : null}
        </div>
      </div>

      <Field label="Catatan">
        <TextArea value={notes} onChange={(event) => setNotes(event.target.value)} />
      </Field>
    </Modal>
  );
}

function MaterialForm({
  courseId,
  material,
  onDone,
}: {
  courseId: number;
  material?: CourseMaterial | null;
  onDone: () => void;
}) {
  const { toast } = useApp();
  const [title, setTitle] = useState(material?.title ?? '');
  const [studiedOn, setStudiedOn] = useState(material?.studiedOn ?? todayStr());
  const [understanding, setUnderstanding] = useState(String(material?.understanding ?? 3));
  const [studyMinutes, setStudyMinutes] = useState(String(material?.studyMinutes ?? 30));
  const [notes, setNotes] = useState(material?.notes ?? '');
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (!title.trim()) {
      toast('Judul materi wajib diisi.', 'error');
      return;
    }
    setBusy(true);
    try {
      const payload = {
        courseId,
        title: title.trim(),
        studiedOn,
        understanding: Number(understanding) || 0,
        studyMinutes: Number(studyMinutes) || 0,
        notes,
      };
      if (material) await window.lifeos.materials.update(material.id, payload);
      else await window.lifeos.materials.create(payload);
      toast(material ? 'Materi diperbarui.' : 'Materi dicatat.');
      onDone();
    } catch (err) {
      toast(errorText(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card soft" style={{ padding: 12 }}>
      <div className="form-grid">
        <Field label="Materi yang dipelajari" className="full">
          <TextInput
            autoFocus={!material}
            value={title}
            placeholder="Contoh: Window function dan CTE"
            onChange={(event) => setTitle(event.target.value)}
          />
        </Field>
        <Field label="Tanggal">
          <TextInput type="date" value={studiedOn} onChange={(event) => setStudiedOn(event.target.value)} />
        </Field>
        <Field label="Pemahaman (0–5)">
          <Select value={understanding} onChange={(event) => setUnderstanding(event.target.value)}>
            {[0, 1, 2, 3, 4, 5].map((value) => (
              <option key={value} value={value}>
                {value} / 5
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Waktu belajar (menit)">
          <TextInput
            type="number"
            min={0}
            max={1440}
            value={studyMinutes}
            onChange={(event) => setStudyMinutes(event.target.value)}
          />
        </Field>
        <Field label="Catatan" className="full">
          <TextInput value={notes} onChange={(event) => setNotes(event.target.value)} />
        </Field>
      </div>
      <div className="row end mt-8">
        <Button size="sm" onClick={onDone}>
          Batal
        </Button>
        <Button size="sm" variant="primary" disabled={busy} onClick={() => void save()}>
          {busy ? 'Menyimpan…' : material ? 'Simpan materi' : 'Tambah materi'}
        </Button>
      </div>
    </div>
  );
}

function CourseDetail({
  course,
  materials,
  onClose,
  onChanged,
  onEdit,
}: {
  course: Course;
  materials: CourseMaterial[];
  onClose: () => void;
  onChanged: () => void;
  onEdit: () => void;
}) {
  const { toast, confirm } = useApp();
  const [materialForm, setMaterialForm] = useState<{ open: boolean; material?: CourseMaterial | null }>({
    open: false,
  });

  const removeMaterial = async (material: CourseMaterial) => {
    const ok = await confirm({
      title: 'Hapus materi?',
      message: `Catatan materi "${material.title}" akan dihapus.`,
      confirmLabel: 'Hapus',
      danger: true,
    });
    if (!ok) return;
    try {
      await window.lifeos.materials.delete(material.id);
      toast('Materi dihapus.');
      onChanged();
    } catch (err) {
      toast(errorText(err), 'error');
    }
  };

  return (
    <Modal
      size="wide"
      title={course.name}
      subtitle={[course.code, course.lecturer, course.semester].filter(Boolean).join(' · ')}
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
                title: 'Hapus mata kuliah?',
                message:
                  'Mata kuliah akan dihapus. Tugas dan aktivitas yang terkait tetap tersimpan tanpa relasi.',
                confirmLabel: 'Hapus mata kuliah',
                danger: true,
              });
              if (!ok) return;
              try {
                await window.lifeos.courses.delete(course.id);
                toast('Mata kuliah dihapus.');
                onChanged();
                onClose();
              } catch (err) {
                toast(errorText(err), 'error');
              }
            }}
          >
            Hapus
          </Button>
          <Button size="sm" icon="edit" onClick={onEdit}>
            Edit
          </Button>
          <Button variant="primary" size="sm" onClick={onClose}>
            Tutup
          </Button>
        </>
      }
    >
      <div className="row wrap" style={{ gap: 8 }}>
        <span className="chip" style={{ background: `${course.color}22`, color: course.color }}>
          <span className="dot" style={{ background: course.color }} />
          {course.schedule.length > 0 ? `${course.schedule.length} jadwal/minggu` : 'tanpa jadwal'}
        </span>
        <span className="chip">{fmtMinutes(course.studyMinutes)} belajar</span>
        <span className="chip">{course.materialCount} materi</span>
        <span className="chip">
          {course.taskCount - course.openTaskCount}/{course.taskCount} tugas selesai
        </span>
      </div>

      {course.schedule.length > 0 ? (
        <div>
          <div className="label">Jadwal</div>
          <div className="stack-sm mt-8">
            {course.schedule.map((slot, index) => (
              <div className="schedule-line" key={`${slot.day}-${index}`}>
                <Icon name="calendar" size={12} />
                <span className="strong">{DAY_NAMES[slot.day - 1]}</span>
                <span className="mono">{slot.start}–{slot.end}</span>
                {slot.room ? <span className="muted">· {slot.room}</span> : null}
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {course.notes ? <p className="small soft" style={{ whiteSpace: 'pre-wrap' }}>{course.notes}</p> : null}

      <div>
        <div className="row between">
          <div className="label">Materi yang dipelajari</div>
          <Button
            size="sm"
            icon="plus"
            onClick={() => setMaterialForm({ open: true, material: null })}
          >
            Catat materi
          </Button>
        </div>
        {materialForm.open ? (
          <div className="mt-8">
            <MaterialForm
              courseId={course.id}
              material={materialForm.material}
              onDone={() => {
                setMaterialForm({ open: false });
                onChanged();
              }}
            />
          </div>
        ) : null}
        <div className="subtle-scroll mt-8" style={{ maxHeight: 260 }}>
          {materials.length === 0 ? (
            <div className="tiny muted">
              Belum ada materi. Catat apa yang dipelajari, waktu, dan tingkat pemahaman.
            </div>
          ) : (
            materials.map((material) => (
              <div className="list-hover-item" key={material.id}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="small strong">{material.title}</div>
                  <div className="tiny muted">
                    {fmtDateShort(material.studiedOn)} · {material.studyMinutes} menit · pemahaman{' '}
                    {material.understanding}/5
                  </div>
                  {material.notes ? <div className="tiny muted">{material.notes}</div> : null}
                </div>
                <IconButton
                  icon="edit"
                  label="Edit materi"
                  size={13}
                  onClick={() => setMaterialForm({ open: true, material })}
                />
                <IconButton
                  icon="trash"
                  label="Hapus materi"
                  size={13}
                  danger
                  onClick={() => void removeMaterial(material)}
                />
              </div>
            ))
          )}
        </div>
      </div>
    </Modal>
  );
}

function SkillModal({
  skill,
  roadmaps,
  onClose,
  onSaved,
}: {
  skill?: Skill | null;
  roadmaps: string[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const { toast } = useApp();
  const [name, setName] = useState(skill?.name ?? '');
  const [roadmap, setRoadmap] = useState(skill?.roadmap ?? roadmaps[0] ?? 'Umum');
  const [currentLevel, setCurrentLevel] = useState(String(skill?.currentLevel ?? 0));
  const [targetLevel, setTargetLevel] = useState(String(skill?.targetLevel ?? 5));
  const [progress, setProgress] = useState(String(skill?.progressPercent ?? 0));
  const [notes, setNotes] = useState(skill?.notes ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const save = async () => {
    setError('');
    if (!name.trim()) {
      setError('Nama skill wajib diisi.');
      return;
    }
    setBusy(true);
    try {
      const payload = {
        name: name.trim(),
        roadmap: roadmap.trim() || 'Umum',
        currentLevel: Number(currentLevel),
        targetLevel: Number(targetLevel),
        progressPercent: Number(progress),
        notes,
      };
      if (skill) await window.lifeos.skills.update(skill.id, payload);
      else await window.lifeos.skills.create(payload);
      toast(skill ? 'Skill diperbarui.' : 'Skill ditambahkan.');
      onSaved();
      onClose();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title={skill ? 'Edit skill' : 'Skill baru'}
      subtitle="Roadmap membantu melihat arah, bukan mengejar kesempurnaan."
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Batal</Button>
          <Button variant="primary" icon="check" disabled={busy} onClick={() => void save()}>
            {busy ? 'Menyimpan…' : 'Simpan'}
          </Button>
        </>
      }
    >
      {error ? <div className="form-error">{error}</div> : null}
      <Field label="Nama skill">
        <TextInput autoFocus value={name} onChange={(event) => setName(event.target.value)} />
      </Field>
      <Field label="Roadmap">
        <TextInput
          list="skill-roadmaps"
          value={roadmap}
          onChange={(event) => setRoadmap(event.target.value)}
        />
        <datalist id="skill-roadmaps">
          {roadmaps.map((item) => (
            <option key={item} value={item} />
          ))}
        </datalist>
      </Field>
      <div className="form-grid">
        <Field label="Level saat ini">
          <Select value={currentLevel} onChange={(event) => setCurrentLevel(event.target.value)}>
            {[0, 1, 2, 3, 4, 5].map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Level target">
          <Select value={targetLevel} onChange={(event) => setTargetLevel(event.target.value)}>
            {[0, 1, 2, 3, 4, 5].map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <Field label={`Progress manual: ${progress}%`}>
        <input
          type="range"
          min={0}
          max={100}
          value={progress}
          onChange={(event) => setProgress(event.target.value)}
        />
      </Field>
      <Field label="Catatan">
        <TextArea value={notes} onChange={(event) => setNotes(event.target.value)} />
      </Field>
    </Modal>
  );
}

function SkillDetail({
  skill,
  onClose,
  onChanged,
  onEdit,
}: {
  skill: Skill;
  onClose: () => void;
  onChanged: () => void;
  onEdit: () => void;
}) {
  const { toast, confirm } = useApp();
  const [resourceTitle, setResourceTitle] = useState('');
  const [resourceUrl, setResourceUrl] = useState('');
  const [taskTitle, setTaskTitle] = useState('');

  const doneTasks = skill.tasks.filter((task) => task.done).length;

  const run = async (fn: () => Promise<unknown>, message: string) => {
    try {
      await fn();
      toast(message);
      onChanged();
    } catch (err) {
      toast(errorText(err), 'error');
    }
  };

  return (
    <Modal
      size="wide"
      title={`${skill.name}`}
      subtitle={`${skill.roadmap} · level ${skill.currentLevel} → ${skill.targetLevel}`}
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
                title: 'Hapus skill?',
                message: `Skill "${skill.name}", resource, dan task roadmap akan dihapus.`,
                confirmLabel: 'Hapus skill',
                danger: true,
              });
              if (!ok) return;
              try {
                await window.lifeos.skills.delete(skill.id);
                toast('Skill dihapus.');
                onChanged();
                onClose();
              } catch (err) {
                toast(errorText(err), 'error');
              }
            }}
          >
            Hapus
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
        <span className="chip">{fmtMinutes(skill.loggedMinutes)} tercatat</span>
        <span className="chip">{skill.studyHours} jam target/manual</span>
        <span className="chip">
          {doneTasks}/{skill.tasks.length} task roadmap
        </span>
        <span className="chip">{skill.resources.length} resource</span>
      </div>

      <div>
        <div className="row between">
          <span className="tiny muted">Progress</span>
          <span className="tiny muted">{skill.progressPercent}%</span>
        </div>
        <ProgressBar value={skill.progressPercent} />
      </div>

      {skill.notes ? <p className="small soft" style={{ whiteSpace: 'pre-wrap' }}>{skill.notes}</p> : null}

      <div className="grid-2">
        <div>
          <div className="label">Task roadmap</div>
          <div className="stack-sm mt-8">
            {skill.tasks.map((task) => (
              <div className="list-hover-item" key={task.id}>
                <button
                  className={cx('task-check', task.done && 'checked')}
                  onClick={() => void run(() => window.lifeos.skills.toggleTask(task.id, !task.done), task.done ? 'Task dibuka.' : 'Task selesai.')}
                  aria-label="Toggle task"
                >
                  <Icon name="check" size={10} />
                </button>
                <span className={cx('small', task.done && 'muted')} style={{ flex: 1, textDecoration: task.done ? 'line-through' : 'none' }}>
                  {task.title}
                </span>
                <IconButton
                  icon="trash"
                  label="Hapus task"
                  size={12}
                  danger
                  onClick={() => void run(() => window.lifeos.skills.deleteTask(task.id), 'Task dihapus.')}
                />
              </div>
            ))}
            <div className="field-row">
              <TextInput
                value={taskTitle}
                placeholder="Tambah langkah…"
                onChange={(event) => setTaskTitle(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && taskTitle.trim()) {
                    void run(
                      async () => {
                        await window.lifeos.skills.addTask({ skillId: skill.id, title: taskTitle.trim() });
                        setTaskTitle('');
                      },
                      'Task ditambahkan.',
                    );
                  }
                }}
              />
              <Button
                size="sm"
                icon="plus"
                onClick={() =>
                  taskTitle.trim()
                    ? void run(
                        async () => {
                          await window.lifeos.skills.addTask({ skillId: skill.id, title: taskTitle.trim() });
                          setTaskTitle('');
                        },
                        'Task ditambahkan.',
                      )
                    : undefined
                }
              >
                Tambah
              </Button>
            </div>
          </div>
        </div>

        <div>
          <div className="label">Resource belajar</div>
          <div className="stack-sm mt-8">
            {skill.resources.map((resource) => (
              <div className="list-hover-item" key={resource.id}>
                <Icon name="link" size={13} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  {resource.url ? (
                    <button
                      className="small strong"
                      style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', textAlign: 'left' }}
                      onClick={() => void window.lifeos.openExternal(resource.url)}
                    >
                      {resource.title}
                    </button>
                  ) : (
                    <span className="small strong">{resource.title}</span>
                  )}
                  <div className="tiny muted">{resource.kind}</div>
                </div>
                <IconButton
                  icon="trash"
                  label="Hapus resource"
                  size={12}
                  danger
                  onClick={() => void run(() => window.lifeos.skills.deleteResource(resource.id), 'Resource dihapus.')}
                />
              </div>
            ))}
            <div className="field-row">
              <TextInput
                value={resourceTitle}
                placeholder="Judul resource"
                onChange={(event) => setResourceTitle(event.target.value)}
              />
            </div>
            <div className="field-row">
              <TextInput
                value={resourceUrl}
                placeholder="https://… (opsional)"
                onChange={(event) => setResourceUrl(event.target.value)}
              />
              <Button
                size="sm"
                icon="plus"
                onClick={() =>
                  resourceTitle.trim()
                    ? void run(
                        async () => {
                          await window.lifeos.skills.addResource({
                            skillId: skill.id,
                            title: resourceTitle.trim(),
                            url: resourceUrl.trim(),
                          });
                          setResourceTitle('');
                          setResourceUrl('');
                        },
                        'Resource ditambahkan.',
                      )
                    : undefined
                }
              >
                Tambah
              </Button>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
}

export function Learning() {
  const { refreshToken, refresh, toast, confirm } = useApp();
  const [tab, setTab] = useState<'courses' | 'skills'>('courses');
  const [version, setVersion] = useState(0);
  const [courseModal, setCourseModal] = useState<{ open: boolean; course?: Course | null }>({ open: false });
  const [skillModal, setSkillModal] = useState<{ open: boolean; skill?: Skill | null }>({ open: false });
  const [courseDetail, setCourseDetail] = useState<Course | null>(null);
  const [skillDetail, setSkillDetail] = useState<Skill | null>(null);

  const courses = useAsync(() => window.lifeos.courses.list(), [refreshToken, version]);
  const skills = useAsync(() => window.lifeos.skills.list(), [refreshToken, version]);
  const materials = useAsync(() => window.lifeos.materials.list(), [refreshToken, version]);

  const bump = () => {
    setVersion((value) => value + 1);
    refresh();
  };

  const roadmaps = useMemo(
    () => [...new Set((skills.data ?? []).map((skill) => skill.roadmap))],
    [skills.data],
  );

  const groupedSkills = useMemo(() => {
    const map = new Map<string, Skill[]>();
    for (const skill of skills.data ?? []) {
      const list = map.get(skill.roadmap) ?? [];
      list.push(skill);
      map.set(skill.roadmap, list);
    }
    return [...map.entries()];
  }, [skills.data]);

  const courseDetailCurrent = courseDetail
    ? (courses.data ?? []).find((course) => course.id === courseDetail.id) ?? courseDetail
    : null;
  const skillDetailCurrent = skillDetail
    ? (skills.data ?? []).find((skill) => skill.id === skillDetail.id) ?? skillDetail
    : null;

  const totalStudyMinutes = (courses.data ?? []).reduce((sum, course) => sum + course.studyMinutes, 0);
  const totalSkillMinutes = (skills.data ?? []).reduce((sum, skill) => sum + skill.loggedMinutes, 0);
  const courseTaskOpen = (courses.data ?? []).reduce((sum, course) => sum + course.openTaskCount, 0);

  return (
    <>
      <PageHeader
        eyebrow="Academic & skill tracker"
        title="Learning"
        subtitle="Kuliah, materi, dan roadmap skill. Fokus pada pemahaman dan latihan, bukan sekadar jam duduk."
        actions={
          <>
            <Button
              size="sm"
              variant="primary"
              icon="plus"
              onClick={() =>
                tab === 'courses'
                  ? setCourseModal({ open: true, course: null })
                  : setSkillModal({ open: true, skill: null })
              }
            >
              {tab === 'courses' ? 'Mata kuliah' : 'Skill baru'}
            </Button>
            <Button size="sm" icon="refresh" onClick={() => bump()}>
              Segarkan
            </Button>
          </>
        }
      />

      <div className="grid-4">
        <StatCard
          icon="book"
          label="Mata kuliah"
          value={(courses.data ?? []).length}
          foot={<span>{courseTaskOpen} tugas terbuka</span>}
        />
        <StatCard
          icon="clock"
          label="Waktu kuliah & materi"
          value={fmtMinutes(totalStudyMinutes)}
          foot={<span>dari tracker + materi</span>}
        />
        <StatCard
          icon="code"
          label="Skill aktif"
          value={(skills.data ?? []).length}
          foot={<span>{roadmaps.length} roadmap</span>}
        />
        <StatCard
          icon="trendUp"
          label="Waktu latihan skill"
          value={fmtMinutes(totalSkillMinutes)}
          foot={<span>dari aktivitas terkait</span>}
        />
      </div>

      <div className="toolbar mt-16">
        <div className="segmented">
          <button className={tab === 'courses' ? 'active' : ''} onClick={() => setTab('courses')}>
            Courses
          </button>
          <button className={tab === 'skills' ? 'active' : ''} onClick={() => setTab('skills')}>
            Skills & roadmap
          </button>
        </div>
      </div>

      {courses.error ? <ErrorBlock message={courses.error} retry={courses.reload} /> : null}
      {courses.loading && (courses.data ?? []).length === 0 ? <Loading label="Memuat mata kuliah…" /> : null}

      {tab === 'courses' ? (
        (courses.data ?? []).length === 0 ? (
          <Card>
            <EmptyState
              icon="graduation"
              title="Belum ada mata kuliah"
              text="Tambahkan mata kuliah dan jadwalnya. Kelas otomatis muncul di Calendar."
              action={
                <Button size="sm" icon="plus" onClick={() => setCourseModal({ open: true, course: null })}>
                  Tambah mata kuliah
                </Button>
              }
            />
          </Card>
        ) : (
          <div className="grid-3">
            {(courses.data ?? []).map((course) => (
              <div
                className="course-card"
                key={course.id}
                onClick={() => setCourseDetail(course)}
                role="button"
                tabIndex={0}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') setCourseDetail(course);
                }}
              >
                <div className="row" style={{ gap: 10 }}>
                  <div className="course-color" style={{ background: course.color }}>
                    {course.code ? course.code.slice(0, 2).toUpperCase() : course.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="course-name">{course.name}</div>
                    <div className="course-code">{course.code || 'tanpa kode'}</div>
                  </div>
                  <IconButton
                    icon="edit"
                    label="Edit mata kuliah"
                    size={14}
                    onClick={(event) => {
                      event.stopPropagation();
                      setCourseModal({ open: true, course });
                    }}
                  />
                </div>
                <div className="stack-sm" style={{ gap: 4 }}>
                  {course.schedule.length === 0 ? (
                    <div className="tiny muted">Jadwal belum diatur</div>
                  ) : (
                    course.schedule.map((slot, index) => (
                      <div className="schedule-line" key={`${slot.day}-${index}`}>
                        <Icon name="calendar" size={11} />
                        <span>{DAY_NAMES[slot.day - 1]}</span>
                        <span className="mono">{slot.start}–{slot.end}</span>
                        {slot.room ? <span className="muted">· {slot.room}</span> : null}
                      </div>
                    ))
                  )}
                </div>
                <div className="row between tiny muted">
                  <span>{fmtMinutes(course.studyMinutes)} belajar</span>
                  <span>{course.materialCount} materi</span>
                  <span>{course.openTaskCount} tugas terbuka</span>
                </div>
                <div className="progress">
                  <span
                    style={{
                      width: `${course.taskCount > 0 ? ((course.taskCount - course.openTaskCount) / course.taskCount) * 100 : 0}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        <div className="stack">
          {skills.error ? <ErrorBlock message={skills.error} retry={skills.reload} /> : null}
          {skills.loading && (skills.data ?? []).length === 0 ? <Loading label="Memuat skill…" /> : null}
          {groupedSkills.length === 0 ? (
            <Card>
              <EmptyState
                icon="code"
                title="Belum ada roadmap skill"
                text="Tambahkan skill yang ingin dipelajari dan pecah menjadi langkah kecil."
                action={
                  <Button size="sm" icon="plus" onClick={() => setSkillModal({ open: true, skill: null })}>
                    Skill baru
                  </Button>
                }
              />
            </Card>
          ) : (
            groupedSkills.map(([roadmap, list]) => (
              <Card key={roadmap}>
                <CardHeader
                  title={roadmap}
                  subtitle={`${list.length} skill · ${list.reduce((sum, skill) => sum + skill.loggedMinutes, 0)} menit tercatat`}
                  icon="layers"
                />
                <div className="grid-2">
                  {list.map((skill) => {
                    const done = skill.tasks.filter((task) => task.done).length;
                    return (
                      <div
                        className="skill-card"
                        key={skill.id}
                        onClick={() => setSkillDetail(skill)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter') setSkillDetail(skill);
                        }}
                      >
                        <div className="row between">
                          <div>
                            <div className="small strong">{skill.name}</div>
                            <div className="tiny muted">
                              level {skill.currentLevel} → {skill.targetLevel}
                            </div>
                          </div>
                          <div className="level-dots">
                            {Array.from({ length: 5 }, (_, index) => (
                              <span key={index} className={cx('level-dot', index < skill.currentLevel && 'on')} />
                            ))}
                          </div>
                        </div>
                        <ProgressBar value={skill.progressPercent} />
                        <div className="row between tiny muted">
                          <span>{skill.progressPercent}% progress</span>
                          <span>{fmtMinutes(skill.loggedMinutes)}</span>
                          <span>
                            {done}/{skill.tasks.length} task
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Card>
            ))
          )}
        </div>
      )}

      {courseModal.open ? (
        <CourseModal
          course={courseModal.course}
          onClose={() => setCourseModal({ open: false })}
          onSaved={bump}
        />
      ) : null}

      {skillModal.open ? (
        <SkillModal
          skill={skillModal.skill}
          roadmaps={roadmaps.length > 0 ? roadmaps : ['Data Engineering', 'Problem Solving', 'Umum']}
          onClose={() => setSkillModal({ open: false })}
          onSaved={bump}
        />
      ) : null}

      {courseDetailCurrent ? (
        <CourseDetail
          course={courseDetailCurrent}
          materials={(materials.data ?? []).filter((material) => material.courseId === courseDetailCurrent.id)}
          onClose={() => setCourseDetail(null)}
          onChanged={bump}
          onEdit={() => {
            setCourseModal({ open: true, course: courseDetailCurrent });
            setCourseDetail(null);
          }}
        />
      ) : null}

      {skillDetailCurrent ? (
        <SkillDetail
          skill={skillDetailCurrent}
          onClose={() => setSkillDetail(null)}
          onChanged={bump}
          onEdit={() => {
            setSkillModal({ open: true, skill: skillDetailCurrent });
            setSkillDetail(null);
          }}
        />
      ) : null}
    </>
  );
}
