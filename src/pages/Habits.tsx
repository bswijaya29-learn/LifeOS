import { useMemo, useState } from 'react';
import type { Habit, HabitInput } from '../../shared/types';
import { DAY_SHORT, addDays, addMonths, monthEnd, monthStart, parseLocal, startOfWeek, todayStr } from '../../shared/dates';
import { useApp } from '../app-context';
import { useAsync } from '../hooks';
import { cx, errorText, fmtDateLong, monthKeyOf, monthLabel, addMonthKey } from '../utils';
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

export function HabitModal({
  habit,
  onClose,
  onSaved,
}: {
  habit?: Habit | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { toast } = useApp();
  const [name, setName] = useState(habit?.name ?? '');
  const [description, setDescription] = useState(habit?.description ?? '');
  const [emoji, setEmoji] = useState(habit?.emoji ?? '✅');
  const [target, setTarget] = useState(String(habit?.targetPerWeek ?? 7));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const save = async () => {
    setError('');
    if (!name.trim()) {
      setError('Nama habit wajib diisi.');
      return;
    }
    setSaving(true);
    try {
      const input: HabitInput = {
        name: name.trim(),
        description,
        emoji: emoji.trim().slice(0, 8) || '✅',
        targetPerWeek: Number(target) || 7,
      };
      if (habit) await window.lifeos.habits.update(habit.id, input);
      else await window.lifeos.habits.create(input);
      toast(habit ? 'Habit diperbarui.' : 'Habit ditambahkan.');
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
      title={habit ? 'Edit habit' : 'Habit baru'}
      subtitle="Pilih kebiasaan kecil yang bisa diulang, bukan target yang sempurna."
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
        <Field label="Nama habit" className="full">
          <TextInput
            autoFocus
            value={name}
            maxLength={100}
            placeholder="Contoh: Baca 10 halaman"
            onChange={(event) => setName(event.target.value)}
          />
        </Field>
        <Field label="Emoji">
          <TextInput
            value={emoji}
            maxLength={4}
            placeholder="✅"
            onChange={(event) => setEmoji(event.target.value)}
          />
        </Field>
        <Field label="Target per minggu">
          <Select value={target} onChange={(event) => setTarget(event.target.value)}>
            {[1, 2, 3, 4, 5, 6, 7].map((value) => (
              <option key={value} value={value}>
                {value}× per minggu
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <Field label="Catatan / alasan">
        <TextArea
          value={description}
          placeholder="Mengapa habit ini penting untukmu?"
          onChange={(event) => setDescription(event.target.value)}
        />
      </Field>
      <div className="tiny muted">
        Target fleksibel: melewatkan satu hari tidak membatalkan progres. Konsistensi dihitung dari
        hari yang benar-benar tercatat.
      </div>
    </Modal>
  );
}

function HabitWeekCard({
  habit,
  weekDays,
  onToggle,
}: {
  habit: Habit;
  weekDays: string[];
  onToggle: (date: string) => void;
}) {
  const today = todayStr();
  const done = weekDays.filter((date) => habit.completedDates.includes(date)).length;
  return (
    <div className="habit-week-grid">
      <div className="row" style={{ gap: 8 }}>
        <span className="habit-emoji" style={{ width: 30, height: 30, flexBasis: 30, fontSize: 14 }}>
          {habit.emoji}
        </span>
        <div style={{ minWidth: 0 }}>
          <div className="small strong" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {habit.name}
          </div>
          <div className="tiny muted">target {habit.targetPerWeek}×/minggu</div>
        </div>
      </div>
      {weekDays.map((date) => {
        const isDone = habit.completedDates.includes(date);
        const future = date > today;
        return (
          <button
            key={date}
            className={cx('habit-week-cell', isDone && 'done', future && 'future')}
            disabled={future || habit.archived}
            onClick={() => onToggle(date)}
            title={`${DAY_SHORT[(parseLocal(`${date}T00:00:00`).getDay() + 6) % 7]} · ${date}`}
          >
            {isDone ? <Icon name="check" size={13} /> : date.slice(8, 10)}
          </button>
        );
      })}
      <div className="habit-week-summary right">
        <div className="tiny muted">{done}/{habit.targetPerWeek}</div>
        <div className="progress" style={{ height: 4, marginTop: 4 }}>
          <span
            style={{
              width: `${Math.min(100, (done / Math.max(1, habit.targetPerWeek)) * 100)}%`,
            }}
          />
        </div>
      </div>
    </div>
  );
}

function MonthHabitCard({
  habit,
  month,
  onToggle,
}: {
  habit: Habit;
  month: string;
  onToggle: (date: string) => void;
}) {
  const start = monthStart(`${month}-01`);
  const end = monthEnd(`${month}-01`);
  const startDate = parseLocal(`${start}T00:00:00`);
  const offset = (startDate.getDay() + 6) % 7;
  const cells: Array<string | null> = Array.from({ length: offset }, () => null);
  let cursor = start;
  while (cursor <= end) {
    cells.push(cursor);
    cursor = addDays(cursor, 1);
  }
  const today = todayStr();
  const done = cells.filter((date) => date && habit.completedDates.includes(date)).length;
  const possible = cells.filter((date) => date && date <= today).length;

  return (
    <Card className="soft" style={{ padding: 14 }}>
      <div className="row between" style={{ marginBottom: 10 }}>
        <div className="row" style={{ gap: 8 }}>
          <span className="habit-emoji" style={{ width: 28, height: 28, flexBasis: 28, fontSize: 14 }}>
            {habit.emoji}
          </span>
          <div>
            <div className="small strong">{habit.name}</div>
            <div className="tiny muted">
              {done}/{possible || 1} hari tercatat
            </div>
          </div>
        </div>
        <span className="badge">{Math.round((done / Math.max(1, possible)) * 100)}%</span>
      </div>
      <div className="habit-calendar">
        {['S', 'S', 'R', 'K', 'J', 'S', 'M'].map((day, index) => (
          <div className="habit-calendar-head" key={`${day}-${index}`}>
            {day}
          </div>
        ))}
        {cells.map((date, index) =>
          date ? (
            <button
              key={date}
              className={cx(
                'heat-cell',
                habit.completedDates.includes(date) && 'done',
                date === today && 'today',
                date > today && 'future',
              )}
              disabled={date > today || habit.archived}
              onClick={() => onToggle(date)}
              title={date}
            >
              {Number(date.slice(8, 10))}
            </button>
          ) : (
            <div className="heat-cell blank" key={`blank-${index}`} />
          ),
        )}
      </div>
    </Card>
  );
}

export function Habits() {
  const { settings, refreshToken, refresh, toast, confirm } = useApp();
  const [version, setVersion] = useState(0);
  const [tab, setTab] = useState<'today' | 'week' | 'month' | 'insights'>('today');
  const [date, setDate] = useState(todayStr());
  const [month, setMonth] = useState(todayStr().slice(0, 7));
  const [showArchived, setShowArchived] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Habit | null>(null);
  const [busy, setBusy] = useState(false);

  const { data, loading, error, reload } = useAsync(
    () => window.lifeos.habits.list(showArchived),
    [showArchived, refreshToken, version],
  );

  const habits = data ?? [];
  const activeHabits = habits.filter((habit) => !habit.archived);
  const today = todayStr();

  const weekDays = useMemo(() => {
    const start = startOfWeek(date, settings.weekStartsOn);
    return Array.from({ length: 7 }, (_, index) => addDays(start, index));
  }, [date, settings.weekStartsOn]);

  const bump = () => {
    setVersion((value) => value + 1);
    refresh();
  };

  const toggle = async (habit: Habit, targetDate: string) => {
    if (busy) return;
    setBusy(true);
    try {
      await window.lifeos.habits.toggle(habit.id, targetDate);
      bump();
    } catch (err) {
      toast(errorText(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const average = (key: 'consistency7' | 'consistency30' | 'consistency90') =>
    activeHabits.length > 0
      ? Math.round(activeHabits.reduce((sum, habit) => sum + habit[key], 0) / activeHabits.length)
      : 0;

  const doneToday = activeHabits.filter((habit) => habit.completedDates.includes(today)).length;

  return (
    <>
      <PageHeader
        eyebrow="Habit tracker"
        title="Habits"
        subtitle="Kebiasaan diukur dari konsistensi, bukan kesempurnaan. Satu hari kosong bukan akhir dari segalanya."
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
              Habit baru
            </Button>
            <Button size="sm" icon="refresh" onClick={() => reload()}>
              Segarkan
            </Button>
          </>
        }
      />

      <div className="grid-4">
        <StatCard
          icon="habits"
          label="Hari ini"
          value={`${doneToday}/${activeHabits.length}`}
          foot={<span>{activeHabits.length > 0 ? Math.round((doneToday / activeHabits.length) * 100) : 0}% selesai</span>}
        />
        <StatCard
          icon="trendUp"
          label="Konsistensi 7 hari"
          value={`${average('consistency7')}%`}
          foot={<span>rata-rata semua habit</span>}
        />
        <StatCard
          icon="chart"
          label="Konsistensi 30 hari"
          value={`${average('consistency30')}%`}
          foot={<span>bergulir, bukan streak</span>}
        />
        <StatCard
          icon="award"
          label="Konsistensi 90 hari"
          value={`${average('consistency90')}%`}
          foot={<span>gambaran jangka panjang</span>}
        />
      </div>

      <div className="toolbar mt-16">
        <div className="segmented">
          <button className={tab === 'today' ? 'active' : ''} onClick={() => setTab('today')}>
            Hari ini
          </button>
          <button className={tab === 'week' ? 'active' : ''} onClick={() => setTab('week')}>
            Minggu
          </button>
          <button className={tab === 'month' ? 'active' : ''} onClick={() => setTab('month')}>
            Bulan
          </button>
          <button className={tab === 'insights' ? 'active' : ''} onClick={() => setTab('insights')}>
            Konsistensi
          </button>
        </div>
        <label className="checkline nowrap">
          <input
            type="checkbox"
            checked={showArchived}
            onChange={(event) => setShowArchived(event.target.checked)}
          />
          Tampilkan arsip
        </label>
        <span className="spacer" />
        <span className="tiny muted">Terakhir diperbarui otomatis</span>
      </div>

      {error ? <ErrorBlock message={error} retry={reload} /> : null}
      {loading && habits.length === 0 ? <Loading label="Memuat habit…" /> : null}

      {tab === 'today' ? (
        <div className="grid-2">
          <Card>
            <CardHeader
              title="Check-in hari ini"
              subtitle={fmtDateLong(today)}
              icon="habits"
              action={
                <span className="tiny muted">
                  {doneToday}/{activeHabits.length} selesai
                </span>
              }
            />
            {activeHabits.length === 0 ? (
              <EmptyState
                icon="habits"
                title="Belum ada habit"
                text="Mulai dari satu kebiasaan kecil yang benar-benar ingin kamu ulangi."
                action={
                  <Button size="sm" icon="plus" onClick={() => setModalOpen(true)}>
                    Habit baru
                  </Button>
                }
              />
            ) : (
              <div className="stack-sm">
                {activeHabits.map((habit) => {
                  const done = habit.completedDates.includes(today);
                  return (
                    <div className={cx('habit-row', done && 'done')} key={habit.id}>
                      <div className="habit-emoji">{habit.emoji}</div>
                      <div className="habit-main">
                        <div className="habit-name">{habit.name}</div>
                        <div className="habit-meta">
                          {habit.description ? <span>{habit.description}</span> : null}
                          <span>minggu ini {habit.weekCount}/{habit.targetPerWeek}</span>
                          {habit.streak > 0 ? (
                            <span>
                              <Icon name="flame" size={10} /> {habit.streak} hari beruntun
                            </span>
                          ) : (
                            <span>mulai lagi kapan saja</span>
                          )}
                          <span>7h {habit.consistency7}% · 30h {habit.consistency30}%</span>
                        </div>
                      </div>
                      <button
                        className={cx('habit-toggle', done && 'done')}
                        disabled={busy}
                        onClick={() => void toggle(habit, today)}
                        title={done ? 'Batalkan catatan hari ini' : 'Tandai selesai hari ini'}
                      >
                        <Icon name="check" size={15} />
                      </button>
                      <IconButton
                        icon="edit"
                        label="Edit habit"
                        size={14}
                        onClick={() => {
                          setEditing(habit);
                          setModalOpen(true);
                        }}
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          <Card>
            <CardHeader title="Ritme minggu ini" subtitle="Tujuh hari terakhir" icon="calendar" />
            <div className="stack-sm">
              {activeHabits.length === 0 ? (
                <div className="empty-text">Belum ada habit untuk ditampilkan.</div>
              ) : (
                activeHabits.slice(0, 6).map((habit) => {
                  const weekStart = startOfWeek(today, settings.weekStartsOn);
                  const days = Array.from({ length: 7 }, (_, index) => addDays(weekStart, index));
                  return (
                    <div key={habit.id} className="row" style={{ gap: 8 }}>
                      <span style={{ width: 24, textAlign: 'center' }}>{habit.emoji}</span>
                      <span className="small" style={{ flex: 1, minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {habit.name}
                      </span>
                      <div className="row" style={{ gap: 3 }}>
                        {days.map((day) => (
                          <span
                            key={day}
                            className={cx('heat-cell', habit.completedDates.includes(day) && 'done', day > today && 'future')}
                            style={{ width: 16, height: 16, aspectRatio: 'auto', fontSize: 0 }}
                            title={day}
                          />
                        ))}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
            <div className="divider mt-12" />
            <div className="tiny muted" style={{ lineHeight: 1.6 }}>
              {doneToday === activeHabits.length && activeHabits.length > 0
                ? 'Semua habit hari ini tercatat. Nikmati rasa cukup itu.'
                : 'Belum semua tercatat — dan itu tidak apa-apa. Pilih satu yang paling mungkin dilakukan sekarang.'}
            </div>
          </Card>
        </div>
      ) : null}

      {tab === 'week' ? (
        <Card>
          <div className="row between" style={{ marginBottom: 14 }}>
            <div className="row" style={{ gap: 4 }}>
              <IconButton icon="chevronLeft" label="Minggu sebelumnya" onClick={() => setDate((value) => addDays(value, -7))} />
              <span className="small strong" style={{ minWidth: 200, textAlign: 'center' }}>
                {fmtDateLong(weekDays[0]!)} – {fmtDateLong(weekDays[6]!).split(',')[1]?.trim()}
              </span>
              <IconButton
                icon="chevronRight"
                label="Minggu berikutnya"
                onClick={() => setDate((value) => addDays(value, 7))}
              />
              <Button size="sm" variant="ghost" onClick={() => setDate(todayStr())}>
                Minggu ini
              </Button>
            </div>
            <span className="tiny muted">Klik sel untuk mencatat</span>
          </div>
          <div className="habit-week-grid" style={{ marginBottom: 8 }}>
            <div className="tiny muted">Habit</div>
            {weekDays.map((day) => (
              <div key={day} className="tiny muted center">
                {DAY_SHORT[(parseLocal(`${day}T00:00:00`).getDay() + 6) % 7]}
                <div className="strong" style={{ color: day === today ? 'var(--accent-strong)' : 'var(--text)' }}>
                  {Number(day.slice(8, 10))}
                </div>
              </div>
            ))}
            <div className="tiny muted right">Progres</div>
          </div>
          <div className="stack-sm">
            {activeHabits.map((habit) => (
              <HabitWeekCard
                key={habit.id}
                habit={habit}
                weekDays={weekDays}
                onToggle={(day) => void toggle(habit, day)}
              />
            ))}
            {activeHabits.length === 0 ? <EmptyState icon="habits" title="Belum ada habit aktif" /> : null}
          </div>
        </Card>
      ) : null}

      {tab === 'month' ? (
        <div>
          <div className="row between" style={{ marginBottom: 12 }}>
            <div className="row" style={{ gap: 4 }}>
              <IconButton icon="chevronLeft" label="Bulan sebelumnya" onClick={() => setMonth((value) => addMonthKey(value, -1))} />
              <span className="small strong" style={{ minWidth: 130, textAlign: 'center' }}>
                {monthLabel(month)}
              </span>
              <IconButton icon="chevronRight" label="Bulan berikutnya" onClick={() => setMonth((value) => addMonthKey(value, 1))} />
              <Button size="sm" variant="ghost" onClick={() => setMonth(todayStr().slice(0, 7))}>
                Bulan ini
              </Button>
            </div>
            <span className="tiny muted">Hari yang belum terjadi tidak dihitung</span>
          </div>
          <div className="grid-2">
            {activeHabits.map((habit) => (
              <MonthHabitCard
                key={habit.id}
                habit={habit}
                month={month}
                onToggle={(day) => void toggle(habit, day)}
              />
            ))}
          </div>
          {activeHabits.length === 0 ? <EmptyState icon="habits" title="Belum ada habit aktif" /> : null}
        </div>
      ) : null}

      {tab === 'insights' ? (
        <div className="stack">
          <Card>
            <CardHeader
              title="Konsistensi per habit"
              subtitle="Tidak ada hukuman untuk hari yang terlewat"
              icon="chart"
            />
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Habit</th>
                    <th>Target</th>
                    <th>Minggu ini</th>
                    <th>7 hari</th>
                    <th>30 hari</th>
                    <th>90 hari</th>
                    <th>Streak</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {habits.map((habit) => (
                    <tr key={habit.id}>
                      <td>
                        <span className="strong">{habit.emoji} {habit.name}</span>
                        {habit.archived ? <span className="badge outline" style={{ marginLeft: 6 }}>Arsip</span> : null}
                      </td>
                      <td>{habit.targetPerWeek}×/minggu</td>
                      <td>{habit.weekCount}/{habit.targetPerWeek}</td>
                      <td>{habit.consistency7}%</td>
                      <td>{habit.consistency30}%</td>
                      <td>{habit.consistency90}%</td>
                      <td>{habit.streak > 0 ? `${habit.streak} hari` : '—'}</td>
                      <td>
                        <div className="row end" style={{ gap: 2 }}>
                          <IconButton
                            icon="edit"
                            label="Edit habit"
                            size={13}
                            onClick={() => {
                              setEditing(habit);
                              setModalOpen(true);
                            }}
                          />
                          <IconButton
                            icon={habit.archived ? 'refresh' : 'archive'}
                            label={habit.archived ? 'Pulihkan habit' : 'Arsipkan habit'}
                            size={13}
                            onClick={async () => {
                              try {
                                await window.lifeos.habits.update(habit.id, { archived: !habit.archived });
                                toast(habit.archived ? 'Habit dipulihkan.' : 'Habit diarsipkan.');
                                bump();
                              } catch (err) {
                                toast(errorText(err), 'error');
                              }
                            }}
                          />
                          <IconButton
                            icon="trash"
                            label="Hapus habit"
                            size={13}
                            danger
                            onClick={async () => {
                              const ok = await confirm({
                                title: 'Hapus habit?',
                                message: `Habit "${habit.name}" beserta riwayat check-in akan dihapus permanen.`,
                                confirmLabel: 'Hapus permanen',
                                danger: true,
                              });
                              if (!ok) return;
                              try {
                                await window.lifeos.habits.delete(habit.id);
                                toast('Habit dihapus.');
                                bump();
                              } catch (err) {
                                toast(errorText(err), 'error');
                              }
                            }}
                          />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {habits.length === 0 ? <div className="table-empty">Belum ada habit.</div> : null}
            </div>
          </Card>
          <div className="grid-2">
            <Card>
              <CardHeader title="Konsistensi 30 hari" icon="trendUp" />
              <div className="stack-sm">
                {activeHabits.map((habit) => (
                  <div key={habit.id}>
                    <div className="row between tiny">
                      <span>{habit.emoji} {habit.name}</span>
                      <span className="muted">{habit.consistency30}%</span>
                    </div>
                    <ProgressBar value={habit.consistency30} tone={habit.consistency30 >= 70 ? 'green' : undefined} />
                  </div>
                ))}
                {activeHabits.length === 0 ? <div className="empty-text">Belum ada data.</div> : null}
              </div>
            </Card>
            <Card>
              <CardHeader title="Cara membaca angka ini" icon="info" />
              <div className="stack-sm small soft" style={{ lineHeight: 1.65 }}>
                <p>
                  <strong>Konsistensi</strong> menghitung persentase hari yang tercatat dalam jendela
                  waktu, bukan panjang streak. Melewatkan satu hari hanya menurunkan sedikit angka.
                </p>
                <p>
                  <strong>Streak</strong> ditampilkan sebagai informasi, bukan tekanan. Kalau putus,
                  kamu hanya perlu mencentang satu hari lagi untuk memulai.
                </p>
                <p>
                  <strong>Target mingguan</strong> fleksibel. Mengurangi jumlah check-in bukan
                  kegagalan — itu penyesuaian yang sehat.
                </p>
              </div>
            </Card>
          </div>
        </div>
      ) : null}

      {modalOpen ? (
        <HabitModal
          habit={editing}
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
