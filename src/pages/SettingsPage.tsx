import { useEffect, useMemo, useState } from 'react';
import type { AppSettings } from '../../shared/types';
import { useApp } from '../app-context';
import { useAsync } from '../hooks';
import { cx, errorText, fmtMinutes, initials } from '../utils';
import { Icon } from '../components/Icon';
import {
  Button,
  Card,
  CardHeader,
  Field,
  Loading,
  PageHeader,
  Select,
  TextInput,
} from '../components/ui';

const GOAL_KEYS: Array<keyof AppSettings> = [
  'dailyStudyTargetMinutes',
  'dailyTasksTarget',
  'habitTargetPct',
  'dayCapacityMinutes',
  'restartAfterDays',
];

const FOCUS_KEYS: Array<keyof AppSettings> = [
  'focusPomodoroMinutes',
  'focusShortBreakMinutes',
  'focusLongBreakMinutes',
];

const PROFILE_KEYS: Array<keyof AppSettings> = ['profileName', 'theme'];

const WEEK_KEYS: Array<keyof AppSettings> = ['weekStartsOn', 'notifications'];

type DataAction = 'exportJson' | 'exportCsv' | 'backup' | 'restore' | 'importJson' | 'reset';

export function SettingsPage() {
  const { settings, updateSettings, toast, confirm, refresh } = useApp();
  const [draft, setDraft] = useState<AppSettings>(settings);
  const [busy, setBusy] = useState<DataAction | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const [lastMessage, setLastMessage] = useState<string | null>(null);

  const info = useAsync(() => window.lifeos.app.info(), []);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const patch = (value: Partial<AppSettings>) =>
    setDraft((current) => ({ ...current, ...value }));

  const dirty = (keys: Array<keyof AppSettings>) =>
    keys.some((key) => draft[key] !== settings[key]);

  const save = async (section: string, keys: Array<keyof AppSettings>) => {
    setSaving(section);
    try {
      const payload: Partial<AppSettings> = {};
      for (const key of keys) {
        (payload as Record<string, unknown>)[key] = draft[key];
      }
      await updateSettings(payload);
      toast('Pengaturan disimpan.');
    } catch (error) {
      toast(errorText(error), 'error');
    } finally {
      setSaving(null);
    }
  };

  const runData = async (action: DataAction) => {
    if (busy) return;
    const confirmations: Partial<
      Record<DataAction, { title: string; message: string; confirmLabel: string }>
    > = {
      restore: {
        title: 'Restore dari backup?',
        message:
          'Data saat ini akan diganti sepenuhnya oleh isi file backup. LifeOS membuat salinan pengaman sebelum restore, tetapi tetap pastikan kamu memilih file yang benar.',
        confirmLabel: 'Pilih file & restore',
      },
      importJson: {
        title: 'Impor data JSON?',
        message:
          'Data pengguna saat ini akan diganti dengan isi file JSON. Pengaturan dan kategori tetap dipertahankan. Buat backup dulu jika ragu.',
        confirmLabel: 'Pilih file & impor',
      },
      reset: {
        title: 'Hapus semua data?',
        message:
          'Seluruh tugas, aktivitas, habit, proyek, mata kuliah, jadwal, dan review akan dihapus permanen. Aplikasi kembali ke kondisi awal. Tindakan ini tidak bisa dibatalkan.',
        confirmLabel: 'Hapus semua data',
      },
    };

    const question = confirmations[action];
    if (question) {
      const ok = await confirm({ ...question, danger: true });
      if (!ok) return;
    }

    setBusy(action);
    setLastMessage(null);
    try {
      if (action === 'exportJson') {
        const result = await window.lifeos.data.exportJson();
        if (result.ok) {
          setLastMessage(result.path ? `Export JSON: ${result.path}` : result.message);
          toast('Export JSON selesai.');
        } else {
          setLastMessage(result.message);
        }
      } else if (action === 'exportCsv') {
        const result = await window.lifeos.data.exportCsv();
        if (result.ok) {
          setLastMessage(
            result.path
              ? `Export CSV: ${result.path}${result.files ? ` (${result.files.length} file)` : ''}`
              : result.message,
          );
          toast('Export CSV selesai.');
        } else {
          setLastMessage(result.message);
        }
      } else if (action === 'backup') {
        const result = await window.lifeos.data.backup();
        setLastMessage(result.message + (result.path ? ` · ${result.path}` : ''));
        toast(result.ok ? 'Backup database dibuat.' : result.message, result.ok ? 'success' : 'error');
      } else if (action === 'restore') {
        const result = await window.lifeos.data.restore();
        setLastMessage(result.message + (result.path ? ` · ${result.path}` : ''));
        toast(result.message, result.ok ? 'success' : 'error');
        if (result.ok) refresh();
      } else if (action === 'importJson') {
        const result = await window.lifeos.data.importJson();
        setLastMessage(result.message);
        toast(result.message, result.ok ? 'success' : 'error');
        if (result.ok) refresh();
      } else {
        const result = await window.lifeos.data.reset();
        setLastMessage(result.message);
        toast(result.message, result.ok ? 'success' : 'error');
        if (result.ok) refresh();
      }
    } catch (error) {
      const message = errorText(error);
      setLastMessage(message);
      toast(message, 'error');
    } finally {
      setBusy(null);
    }
  };

  const capacityHours = useMemo(() => Math.round(settings.dayCapacityMinutes / 60), [settings]);

  return (
    <>
      <PageHeader
        eyebrow="Preferences & data"
        title="Settings"
        subtitle="Atur ritme kerja, target, dan cara data disimpan. Semua data tetap di komputer ini."
        actions={
          <span className="badge outline">
            <Icon name="database" size={11} /> Local-first
          </span>
        }
      />

      <div className="settings-grid">
        <Card>
          <CardHeader
            title="Profil & tampilan"
            subtitle="Nama yang muncul di sidebar"
            icon="user"
            action={
              <Button
                size="sm"
                variant={dirty(PROFILE_KEYS) ? 'primary' : 'default'}
                icon="check"
                disabled={saving === 'profile' || !dirty(PROFILE_KEYS)}
                onClick={() => void save('profile', PROFILE_KEYS)}
              >
                {saving === 'profile' ? 'Menyimpan…' : 'Simpan'}
              </Button>
            }
          />
          <div className="settings-profile">
            <div className="avatar large">{initials(draft.profileName || 'L')}</div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <Field label="Nama panggilan">
                <TextInput
                  value={draft.profileName}
                  maxLength={60}
                  placeholder="Nama kamu"
                  onChange={(event) => patch({ profileName: event.target.value })}
                />
              </Field>
            </div>
          </div>
          <div className="settings-option">
            <div>
              <div className="small strong">Tema</div>
              <div className="tiny muted">Pilih tampilan yang paling nyaman untuk matamu.</div>
            </div>
            <div className="segmented">
              <button
                className={draft.theme === 'dark' ? 'active' : ''}
                onClick={() => patch({ theme: 'dark' })}
              >
                Gelap
              </button>
              <button
                className={draft.theme === 'light' ? 'active' : ''}
                onClick={() => patch({ theme: 'light' })}
              >
                Terang
              </button>
            </div>
          </div>
          <div className="tiny muted mt-12" style={{ lineHeight: 1.55 }}>
            Kamu juga bisa mengganti tema langsung dari tombol matahari/bulan di sidebar.
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Target & kapasitas"
            subtitle="Angka ini dipakai dashboard dan peringatan overplanning"
            icon="target"
            action={
              <Button
                size="sm"
                variant={dirty(GOAL_KEYS) ? 'primary' : 'default'}
                icon="check"
                disabled={saving === 'goals' || !dirty(GOAL_KEYS)}
                onClick={() => void save('goals', GOAL_KEYS)}
              >
                {saving === 'goals' ? 'Menyimpan…' : 'Simpan'}
              </Button>
            }
          />

          <div className="form-grid">
            <Field label="Target belajar harian (menit)" hint={`${fmtMinutes(settings.dailyStudyTargetMinutes)} per hari`}>
              <TextInput
                type="number"
                min={5}
                max={1440}
                value={draft.dailyStudyTargetMinutes}
                onChange={(event) =>
                  patch({ dailyStudyTargetMinutes: Number(event.target.value) || 0 })
                }
              />
            </Field>
            <Field label="Target tugas harian" hint={`${settings.dailyTasksTarget} tugas selesai`}>
              <TextInput
                type="number"
                min={1}
                max={50}
                value={draft.dailyTasksTarget}
                onChange={(event) => patch({ dailyTasksTarget: Number(event.target.value) || 0 })}
              />
            </Field>
            <Field label="Target habit (%)" hint={`${settings.habitTargetPct}% check-in harian`}>
              <TextInput
                type="number"
                min={1}
                max={100}
                value={draft.habitTargetPct}
                onChange={(event) => patch({ habitTargetPct: Number(event.target.value) || 0 })}
              />
            </Field>
            <Field
              label="Kapasitas waktu harian (menit)"
              hint={`Sekitar ${capacityHours} jam realistis per hari`}
            >
              <TextInput
                type="number"
                min={30}
                max={1440}
                step={30}
                value={draft.dayCapacityMinutes}
                onChange={(event) => patch({ dayCapacityMinutes: Number(event.target.value) || 0 })}
              />
            </Field>
            <Field
              label="Batas hari untuk saran restart"
              hint="Setelah sekian hari tanpa aktivitas, dashboard menawarkan mulai ulang ringan."
              className="full"
            >
              <TextInput
                type="number"
                min={1}
                max={30}
                value={draft.restartAfterDays}
                onChange={(event) => patch({ restartAfterDays: Number(event.target.value) || 0 })}
              />
            </Field>
          </div>

          <div className="tiny muted" style={{ lineHeight: 1.55 }}>
            Kapasitas bukan aturan mati. Ini pengingat supaya rencana tidak melebihi energi yang
            benar-benar tersedia.
          </div>
        </Card>
      </div>

      <div className="settings-grid mt-16">
        <Card>
          <CardHeader
            title="Timer fokus"
            subtitle="Durasi default untuk pomodoro dan istirahat"
            icon="focus"
            action={
              <Button
                size="sm"
                variant={dirty(FOCUS_KEYS) ? 'primary' : 'default'}
                icon="check"
                disabled={saving === 'focus' || !dirty(FOCUS_KEYS)}
                onClick={() => void save('focus', FOCUS_KEYS)}
              >
                {saving === 'focus' ? 'Menyimpan…' : 'Simpan'}
              </Button>
            }
          />
          <div className="form-grid">
            <Field label="Pomodoro (menit)">
              <TextInput
                type="number"
                min={1}
                max={180}
                value={draft.focusPomodoroMinutes}
                onChange={(event) => patch({ focusPomodoroMinutes: Number(event.target.value) || 0 })}
              />
            </Field>
            <Field label="Short break (menit)">
              <TextInput
                type="number"
                min={1}
                max={60}
                value={draft.focusShortBreakMinutes}
                onChange={(event) => patch({ focusShortBreakMinutes: Number(event.target.value) || 0 })}
              />
            </Field>
            <Field label="Long break (menit)" className="full">
              <TextInput
                type="number"
                min={1}
                max={120}
                value={draft.focusLongBreakMinutes}
                onChange={(event) => patch({ focusLongBreakMinutes: Number(event.target.value) || 0 })}
              />
            </Field>
          </div>
          <div className="tiny muted">
            Mode custom dan bebas tetap tersedia. Pengaturan ini hanya mengubah default.
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Minggu & notifikasi"
            subtitle="Cara kalender dan pengingat berperilaku"
            icon="calendar"
            action={
              <Button
                size="sm"
                variant={dirty(WEEK_KEYS) ? 'primary' : 'default'}
                icon="check"
                disabled={saving === 'week' || !dirty(WEEK_KEYS)}
                onClick={() => void save('week', WEEK_KEYS)}
              >
                {saving === 'week' ? 'Menyimpan…' : 'Simpan'}
              </Button>
            }
          />
          <div className="form-grid">
            <Field label="Awal minggu">
              <Select
                value={String(draft.weekStartsOn)}
                onChange={(event) => patch({ weekStartsOn: Number(event.target.value) })}
              >
                <option value="1">Senin</option>
                <option value="0">Minggu</option>
              </Select>
            </Field>
            <Field label="Notifikasi">
              <Select
                value={draft.notifications ? 'on' : 'off'}
                onChange={(event) => patch({ notifications: event.target.value === 'on' })}
              >
                <option value="on">Aktif</option>
                <option value="off">Nonaktif</option>
              </Select>
            </Field>
          </div>
          <div className="settings-option">
            <div>
              <div className="small strong">Pengingat sesi fokus</div>
              <div className="tiny muted">
                Notifikasi desktop saat timer selesai. Tidak ada pengingat yang memaksa.
              </div>
            </div>
            <button
              className={cx('switch', draft.notifications && 'on')}
              aria-label="Toggle notifikasi"
              onClick={() => patch({ notifications: !draft.notifications })}
            >
              <span />
            </button>
          </div>
          <div className="tiny muted" style={{ lineHeight: 1.55 }}>
            Awal minggu memengaruhi tampilan mingguan di Habits, Analytics, dan Calendar.
          </div>
        </Card>
      </div>

      <Card className="mt-16">
        <CardHeader
          title="Data & backup"
          subtitle="Semua file dibuat lokal. Tidak ada unggahan ke server."
          icon="database"
        />
        <div className="data-actions">
          <button
            className="data-action"
            disabled={busy !== null}
            onClick={() => void runData('exportJson')}
          >
            <Icon name="download" size={17} />
            <span>
              <strong>Export JSON</strong>
              <small>Backup lengkap semua tabel</small>
            </span>
          </button>
          <button
            className="data-action"
            disabled={busy !== null}
            onClick={() => void runData('exportCsv')}
          >
            <Icon name="columns" size={17} />
            <span>
              <strong>Export CSV</strong>
              <small>Tugas, aktivitas, fokus, habit</small>
            </span>
          </button>
          <button
            className="data-action"
            disabled={busy !== null}
            onClick={() => void runData('backup')}
          >
            <Icon name="download" size={17} />
            <span>
              <strong>Backup database</strong>
              <small>Salin file SQLite utuh</small>
            </span>
          </button>
          <button
            className="data-action"
            disabled={busy !== null}
            onClick={() => void runData('restore')}
          >
            <Icon name="refresh" size={17} />
            <span>
              <strong>Restore backup</strong>
              <small>Ganti data dari file .db</small>
            </span>
          </button>
          <button
            className="data-action"
            disabled={busy !== null}
            onClick={() => void runData('importJson')}
          >
            <Icon name="upload" size={17} />
            <span>
              <strong>Import JSON</strong>
              <small>Pulihkan dari export sebelumnya</small>
            </span>
          </button>
        </div>
        {busy ? <Loading label="Memproses data…" /> : null}
        {lastMessage ? (
          <div className="data-message">
            <Icon name="info" size={13} />
            <span>{lastMessage}</span>
          </div>
        ) : null}
        <div className="tiny muted mt-12" style={{ lineHeight: 1.55 }}>
          Lakukan backup sebelum restore atau import. File backup menyimpan seluruh riwayat dan bisa
          dipindahkan ke komputer lain.
        </div>
      </Card>

      <div className="settings-grid mt-16">
        <Card>
          <CardHeader title="Tentang aplikasi" subtitle="Versi dan lokasi data" icon="info" />
          {info.loading ? <Loading label="Membaca info aplikasi…" /> : null}
          {info.error ? <div className="form-error">{info.error}</div> : null}
          {info.data ? (
            <div>
              <div className="kv">
                <span className="k">Versi LifeOS</span>
                <span className="v">{info.data.version}</span>
              </div>
              <div className="kv">
                <span className="k">Electron</span>
                <span className="v">{info.data.electron}</span>
              </div>
              <div className="kv">
                <span className="k">Platform</span>
                <span className="v">{info.data.platform}</span>
              </div>
              <div className="kv">
                <span className="k">Skema database</span>
                <span className="v">v{info.data.schemaVersion}</span>
              </div>
              <div className="kv" style={{ alignItems: 'flex-start' }}>
                <span className="k">Database</span>
                <span className="v mono tiny" style={{ maxWidth: 260, wordBreak: 'break-all' }}>
                  {info.data.dbPath}
                </span>
              </div>
            </div>
          ) : null}
          <div className="tiny muted mt-12" style={{ lineHeight: 1.55 }}>
            LifeOS berjalan offline. Database SQLite tersimpan di folder data aplikasi.
          </div>
        </Card>

        <Card className="danger-zone">
          <CardHeader title="Zona hati-hati" subtitle="Tindakan permanen" icon="alert" />
          <div className="small soft" style={{ lineHeight: 1.6 }}>
            Menghapus data berarti memulai dari awal. Backup lebih dulu jika kamu mungkin ingin
            kembali ke riwayat ini.
          </div>
          <div className="row wrap mt-12" style={{ gap: 8 }}>
            <Button
              variant="danger"
              size="sm"
              icon="trash"
              disabled={busy !== null}
              onClick={() => void runData('reset')}
            >
              {busy === 'reset' ? 'Menghapus…' : 'Hapus semua data'}
            </Button>
            <Button size="sm" icon="download" disabled={busy !== null} onClick={() => void runData('backup')}>
              Backup dulu
            </Button>
          </div>
          <div className="tiny muted mt-12">
            Menghapus data tidak menghapus file backup yang sudah kamu buat.
          </div>
        </Card>
      </div>
    </>
  );
}
