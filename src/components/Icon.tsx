import type { SVGProps } from 'react';

export type IconName =
  | 'dashboard'
  | 'tasks'
  | 'activity'
  | 'focus'
  | 'habits'
  | 'calendar'
  | 'learning'
  | 'projects'
  | 'analytics'
  | 'settings'
  | 'plus'
  | 'minus'
  | 'close'
  | 'check'
  | 'play'
  | 'pause'
  | 'stop'
  | 'clock'
  | 'timer'
  | 'search'
  | 'chevronLeft'
  | 'chevronRight'
  | 'chevronDown'
  | 'chevronUp'
  | 'edit'
  | 'trash'
  | 'archive'
  | 'more'
  | 'arrowRight'
  | 'arrowLeft'
  | 'arrowUpRight'
  | 'sun'
  | 'moon'
  | 'alert'
  | 'sparkles'
  | 'refresh'
  | 'target'
  | 'flame'
  | 'book'
  | 'code'
  | 'folder'
  | 'chart'
  | 'download'
  | 'upload'
  | 'database'
  | 'coffee'
  | 'calendarPlus'
  | 'list'
  | 'columns'
  | 'external'
  | 'link'
  | 'note'
  | 'award'
  | 'zap'
  | 'filter'
  | 'checkCircle'
  | 'xCircle'
  | 'info'
  | 'bell'
  | 'user'
  | 'trendUp'
  | 'trendDown'
  | 'restart'
  | 'graduation'
  | 'layers';

const paths: Record<IconName, React.ReactNode> = {
  dashboard: (
    <>
      <rect x="3" y="3" width="7.5" height="8.5" rx="1.6" />
      <rect x="13.5" y="3" width="7.5" height="5" rx="1.6" />
      <rect x="13.5" y="11" width="7.5" height="10" rx="1.6" />
      <rect x="3" y="14.5" width="7.5" height="6.5" rx="1.6" />
    </>
  ),
  tasks: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="4" />
      <path d="m8 12 2.6 2.6L16.5 9" />
    </>
  ),
  activity: (
    <>
      <path d="M3 12h3.5l2.3-6 5 12 2.4-6H21" />
    </>
  ),
  focus: (
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="5" />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
    </>
  ),
  habits: (
    <>
      <path d="M12 21.5c4.2 0 7-2.8 7-6.6 0-3-1.9-5.2-3.6-7.2C14.1 6.2 13 4.3 13 2.5c-1.3.8-2.2 2.2-2.4 3.9-1-.6-1.7-1.5-2-2.6C6.9 5.6 5 8.3 5 11.2c0 2.2.8 4 2 5.4" />
      <path d="M12 21.5c-2 0-3.5-1.4-3.5-3.3 0-1.7 1.2-2.9 2.4-4.2.7-.8 1.2-1.6 1.3-2.6 1.5 1.2 3.3 3.3 3.3 5.5 0 2.4-1.5 4.6-3.5 4.6Z" />
    </>
  ),
  calendar: (
    <>
      <rect x="3" y="4.5" width="18" height="16.5" rx="3" />
      <path d="M8 2.5v4M16 2.5v4M3 9.5h18" />
      <path d="M7.5 13h2M11 13h2M14.5 13h2M7.5 16.5h2M11 16.5h2" />
    </>
  ),
  learning: (
    <>
      <path d="M3 5.5A17 17 0 0 1 12 8a17 17 0 0 1 9-2.5V18a17 17 0 0 0-9 2.5A17 17 0 0 0 3 18Z" />
      <path d="M12 8v12.5" />
    </>
  ),
  projects: (
    <>
      <path d="M3 7.5A2.5 2.5 0 0 1 5.5 5H10l2 2.5h6.5A2.5 2.5 0 0 1 21 10v8a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 18Z" />
    </>
  ),
  analytics: (
    <>
      <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
    </>
  ),
  settings: (
    <>
      <path d="M4 6h7M17 6h3M4 12h3M13 12h7M4 18h9M19 18h1" />
      <circle cx="14" cy="6" r="2.2" />
      <circle cx="10" cy="12" r="2.2" />
      <circle cx="16" cy="18" r="2.2" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  check: <path d="m4.5 12.5 5 5L19.5 7" />,
  play: <path d="M8 5.5v13l11-6.5Z" fill="currentColor" stroke="none" />,
  pause: (
    <>
      <rect x="7" y="5" width="3.5" height="14" rx="1.2" fill="currentColor" stroke="none" />
      <rect x="13.5" y="5" width="3.5" height="14" rx="1.2" fill="currentColor" stroke="none" />
    </>
  ),
  stop: <rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" stroke="none" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5.2l3.2 2" />
    </>
  ),
  timer: (
    <>
      <circle cx="12" cy="13.5" r="7.5" />
      <path d="M12 10v3.5l2.2 1.6M9 2.5h6M12 2.5V6" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-4-4" />
    </>
  ),
  chevronLeft: <path d="m14.5 5-7 7 7 7" />,
  chevronRight: <path d="m9.5 5 7 7-7 7" />,
  chevronDown: <path d="m5 9.5 7 7 7-7" />,
  chevronUp: <path d="m5 14.5 7-7 7 7" />,
  edit: (
    <>
      <path d="M4 20h4.5L20 8.5a2.1 2.1 0 0 0-3-3L5.5 17Z" />
      <path d="m14.5 6.5 3 3" />
    </>
  ),
  trash: (
    <>
      <path d="M4 7h16M9.5 7V4.5h5V7M6 7l1 13h10l1-13" />
      <path d="M10 11v5M14 11v5" />
    </>
  ),
  archive: (
    <>
      <rect x="3" y="4" width="18" height="5" rx="1.5" />
      <path d="M5 9v10.5h14V9M10 13h4" />
    </>
  ),
  more: (
    <>
      <circle cx="5" cy="12" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="19" cy="12" r="1.4" fill="currentColor" stroke="none" />
    </>
  ),
  arrowRight: <path d="M4 12h15m-5.5-5.5L19 12l-5.5 5.5" />,
  arrowLeft: <path d="M20 12H5m5.5-5.5L5 12l5.5 5.5" />,
  arrowUpRight: <path d="M7 17 17 7M8 7h9v9" />,
  sun: (
    <>
      <circle cx="12" cy="12" r="4.2" />
      <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.2 5.2l1.4 1.4M17.4 17.4l1.4 1.4M18.8 5.2l-1.4 1.4M6.6 17.4l-1.4 1.4" />
    </>
  ),
  moon: <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" />,
  alert: (
    <>
      <path d="M10.3 3.6 2.4 17a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.6a2 2 0 0 0-3.4 0Z" />
      <path d="M12 9v4.5M12 17h.01" />
    </>
  ),
  sparkles: (
    <>
      <path d="M12 3.5 13.6 8 18 9.5 13.6 11 12 15.5 10.4 11 6 9.5 10.4 8Z" />
      <path d="M19 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8ZM5 3l.5 1.5L7 5l-1.5.5L5 7l-.5-1.5L3 5l1.5-.5Z" />
    </>
  ),
  refresh: (
    <>
      <path d="M20 11a8 8 0 0 0-14.5-4.5L3 9" />
      <path d="M3 4v5h5M4 13a8 8 0 0 0 14.5 4.5L21 15" />
      <path d="M21 20v-5h-5" />
    </>
  ),
  target: (
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="5" />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
    </>
  ),
  flame: (
    <>
      <path d="M12 22c4 0 7-2.6 7-6.4 0-2.8-1.7-5-3.3-6.8C14.1 6.8 13 4.8 13 3c-1.4.8-2.3 2.1-2.5 3.8-.9-.6-1.6-1.4-1.9-2.5C6.8 6 5 8.6 5 11.4 5 16 8 22 12 22Z" />
      <path d="M12 22c-1.9 0-3.3-1.4-3.3-3.2 0-1.6 1.1-2.8 2.3-4 .7-.8 1.1-1.5 1.2-2.5 1.5 1.2 3.1 3.1 3.1 5.2 0 2.4-1.4 4.5-3.3 4.5Z" />
    </>
  ),
  book: (
    <>
      <path d="M4 4.5h6a2 2 0 0 1 2 2V21a2 2 0 0 0-2-2H4Z" />
      <path d="M20 4.5h-6a2 2 0 0 0-2 2V21a2 2 0 0 1 2-2h6Z" />
    </>
  ),
  code: <path d="m8.5 8-4.5 4 4.5 4M15.5 8l4.5 4-4.5 4M13.5 4l-3 16" />,
  folder: (
    <>
      <path d="M3 7.5A2.5 2.5 0 0 1 5.5 5H10l2 2.5h6.5A2.5 2.5 0 0 1 21 10v8a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 18Z" />
    </>
  ),
  chart: (
    <>
      <path d="M4 19.5V14M10 19.5V8M16 19.5v-4M22 19.5H2" />
      <path d="M3 8.5 9 4l5 3.5L21 2" />
    </>
  ),
  download: <path d="M12 3v12m0 0 4.5-4.5M12 15l-4.5-4.5M4 17v3.5h16V17" />,
  upload: <path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5M4 17v3.5h16V17" />,
  database: (
    <>
      <ellipse cx="12" cy="5.5" rx="8" ry="3" />
      <path d="M4 5.5V18c0 1.7 3.6 3 8 3s8-1.3 8-3V5.5" />
      <path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3" />
    </>
  ),
  coffee: (
    <>
      <path d="M4 8h13v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5Z" />
      <path d="M17 9h2.5a2.5 2.5 0 0 1 0 5H17M6 2.5v2M10 2.5v2M14 2.5v2" />
    </>
  ),
  calendarPlus: (
    <>
      <rect x="3" y="4.5" width="18" height="16.5" rx="3" />
      <path d="M8 2.5v4M16 2.5v4M3 9.5h18M12 12.5v5M9.5 15h5" />
    </>
  ),
  list: <path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01" />,
  columns: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2.5" />
      <path d="M9.5 4v16M15 4v16" />
    </>
  ),
  external: <path d="M14 4h6v6M20 4l-8.5 8.5M18 14v5.5H4.5V6H10" />,
  link: (
    <>
      <path d="M10 13.5a4 4 0 0 0 5.7 0l2.8-2.8a4 4 0 0 0-5.7-5.7L11.5 6.3" />
      <path d="M14 10.5a4 4 0 0 0-5.7 0l-2.8 2.8a4 4 0 0 0 5.7 5.7l1.3-1.3" />
    </>
  ),
  note: (
    <>
      <path d="M5 3.5h14a1.5 1.5 0 0 1 1.5 1.5v9L14 21H5A1.5 1.5 0 0 1 3.5 19.5v-14A1.5 1.5 0 0 1 5 3.5Z" />
      <path d="M14 21v-5.5a1.5 1.5 0 0 1 1.5-1.5H21M7.5 8h9M7.5 12h5" />
    </>
  ),
  award: (
    <>
      <circle cx="12" cy="9" r="5.5" />
      <path d="m8.5 13.5-1 7 4.5-2.5 4.5 2.5-1-7" />
    </>
  ),
  zap: <path d="M13 2 4.5 13.5H11L10 22l8.5-11.5H12Z" />,
  filter: <path d="M3 5h18l-7 8v6l-4 2v-8Z" />,
  checkCircle: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m8 12 2.6 2.6L16.5 9" />
    </>
  ),
  xCircle: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m9 9 6 6M15 9l-6 6" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5.5M12 7.5h.01" />
    </>
  ),
  bell: (
    <>
      <path d="M6 9a6 6 0 0 1 12 0c0 4 1.5 5.5 1.5 5.5h-15S6 13 6 9Z" />
      <path d="M10 18.5a2.2 2.2 0 0 0 4 0" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4.5 21a7.5 7.5 0 0 1 15 0" />
    </>
  ),
  trendUp: <path d="m3 17 6-6 4 4 8-8M15 7h6v6" />,
  trendDown: <path d="m3 7 6 6 4-4 8 8M15 17h6v-6" />,
  restart: <path d="M3.5 12a8.5 8.5 0 1 0 2.5-6L3 9M3 4v5h5" />,
  graduation: (
    <>
      <path d="m2 8 10-4 10 4-10 4Z" />
      <path d="M6 10.5V16c0 1.5 2.7 2.5 6 2.5s6-1 6-2.5v-5.5M22 8v6" />
    </>
  ),
  layers: (
    <>
      <path d="m12 3 9 4.5-9 4.5-9-4.5Z" />
      <path d="m3 12 9 4.5 9-4.5M3 16.5 12 21l9-4.5" />
    </>
  ),
};

interface IconProps extends Omit<SVGProps<SVGSVGElement>, 'name'> {
  name: IconName;
  size?: number;
}

export function Icon({ name, size = 18, ...rest }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      {paths[name]}
    </svg>
  );
}
