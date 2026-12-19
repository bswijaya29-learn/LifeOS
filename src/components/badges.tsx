import type { ReactNode } from 'react';
import type { Classification, TaskStatus } from '../../shared/types';
import { CLASSIFICATION_LABELS, PRIORITY_LABELS, STATUS_LABELS } from '../../shared/api';
import { cx } from '../utils';
import { Icon } from './Icon';

export function Badge({
  children,
  className,
  tone,
}: {
  children: ReactNode;
  className?: string;
  tone?: 'green' | 'amber' | 'red' | 'accent' | 'muted';
}) {
  return <span className={cx('badge', className, tone && `priority-${tone}`)}>{children}</span>;
}

export function PriorityBadge({ priority }: { priority: keyof typeof PRIORITY_LABELS }) {
  return <span className={`badge priority-${priority}`}>{PRIORITY_LABELS[priority]}</span>;
}

export function StatusBadge({ status }: { status: TaskStatus }) {
  return <span className={`badge status-${status}`}>{STATUS_LABELS[status]}</span>;
}

const CLASSIFICATION_TONE: Record<Classification, string> = {
  productive: 'var(--accent)',
  study: 'var(--cyan)',
  break: 'var(--pink)',
  leisure: 'var(--amber)',
  personal: 'var(--green)',
};

export function ClassificationBadge({ classification }: { classification: Classification }) {
  return (
    <span className="chip small">
      <span className="dot" style={{ background: CLASSIFICATION_TONE[classification] }} />
      {CLASSIFICATION_LABELS[classification]}
    </span>
  );
}

export function classificationColor(classification: Classification): string {
  return CLASSIFICATION_TONE[classification];
}

export function CategoryDot({ color }: { color: string | null | undefined }) {
  return <span className="dot" style={{ background: color ?? 'var(--muted)' }} />;
}

export function HabitCheckButton({
  done,
  onClick,
  label = 'Tandai habit',
}: {
  done: boolean;
  onClick: () => void;
  label?: string;
}) {
  return (
    <button
      type="button"
      className={cx('habit-toggle', done && 'done')}
      onClick={onClick}
      aria-label={label}
      title={label}
    >
      <Icon name="check" size={15} />
    </button>
  );
}
