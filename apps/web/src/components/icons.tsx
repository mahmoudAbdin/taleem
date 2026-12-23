const paths = {
  search: "M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13ZM15.5 15.5 21 21",
  play: "M4 4h16v16H4ZM10 8.5v7l5.5-3.5Z",
  verified: "M12 3 20 6v6c0 4.500-3.500 7.500-8 9-4.500-1.500-8-4.500-8-9V6ZM8.500 12l2.500 2.500 4.500-5",
  audio: "M4 15v-2a8 8 0 0 1 16 0v2M4 14h3v6H4ZM17 14h3v6h-3Z",
  plan: "M4 6h16v14H4ZM4 10.500h16M8 3v5M16 3v5",
  progress: "M4 20V13h4v7M10 20V9h4v11M16 20V4h4v16M3 20h18",
  hidden: "M3 12s3.500-6 9-6 9 6 9 6-3.500 6-9 6-9-6-9-6ZM12 14.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5ZM4 20 20 4",
  shown: "M3 12s3.500-6 9-6 9 6 9 6-3.500 6-9 6-9-6-9-6ZM12 14.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5Z",
  pay: "M3 6h18v12H3ZM3 10h18M6.500 14.500h4",
  check: "M5 12.500 10 17.500 19.500 7",
  student: "M2 9.500 12 5l10 4.500L12 14ZM6 11.500V17c3.500 2.500 8.500 2.500 12 0v-5.500M22 9.500V15",
  teacher: "M3 4h18v11H3ZM7 8h7M7 11.500h4M12 15v5M8 20h8",
  phone: "M7 3h10v18H7ZM11 18h2",
  exam: "M5 3h14v18H5ZM8.500 8h7M8.500 12h7M8.500 16l1.500 1.500 3-3",
  book: "M12 7c-2-2-5-3-9-3v14c4 0 7 1 9 3 2-2 5-3 9-3V4c-4 0-7 1-9 3ZM12 7v14",
  school: "M3 21h18M5 21V10l7-5 7 5v11M10 21v-5h4v5M12 5V2h4",
  physics: "M12 13.500a1.500 1.500 0 1 0 0-3 1.500 1.500 0 0 0 0 3ZM12 7.500c5.500 0 10 2 10 4.500s-4.500 4.500-10 4.500S2 14.500 2 12s4.500-4.500 10-4.500ZM8.100 9.750c2.750-4.760 6.750-7.670 8.900-6.420s1.650 6.170-1.100 10.920-6.750 7.670-8.900 6.420S5.350 14.500 8.100 9.750Z",
  maths: "M3 13h3l3 7L13 4h8M14 11l5 6M19 11l-5 6",
  chemistry: "M9 3h6M10 3v6L4.500 19c-.500 1 .2 2 1.300 2h12.400c1.100 0 1.800-1 1.300-2L14 9V3M7.500 15h9",
  biology: "M12 21v-9M12 14c-5 0-8-3-8-8 5 0 8 3 8 8ZM12 11c0-4 3-7 8-7 0 5-3 8-8 8",
  geography: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM3 12h18M12 3c3 2.500 4 5.500 4 9s-1 6.500-4 9c-3-2.500-4-5.500-4-9s1-6.500 4-9Z",
  arabic: "M3 11v2c0 3 2 4.500 5 4.500h8c3 0 5-1.500 5-4.500v-2M9.500 5 11 6.500 9.500 8 8 6.500ZM14.500 5 16 6.500 14.500 8 13 6.500Z",
  english: "M3 18 8 6l5 12M5 14h6M21 11v7M21 14.500a3.500 3.500 0 1 1-7 0 3.500 3.500 0 0 1 7 0Z",
  history: "M6 3h12M6 21h12M7 3v4l5 5 5-5V3M7 21v-4l5-5 5 5v4",
  "islamic-studies": "M19 14.500A8 8 0 1 1 10 4a6.500 6.500 0 0 0 9 10.500Z",
  computer: "M3 4h18v12H3ZM12 16v4M8 20h8M9.500 8 7.500 10l2 2M14.500 8l2 2-2 2",
  up: "M12 19V5M6 11l6-6 6 6",
  down: "M12 5v14M6 13l6 6 6-6",
  alert: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 7.500v5.500M12 16v.500",
  plus: "M12 5v14M5 12h14",
  close: "M6 6l12 12M18 6 6 18",
  grid: "M4 4h7v7H4ZM13 4h7v7h-7ZM4 13h7v7H4ZM13 13h7v7h-7Z",
  list: "M4 5h4v4H4ZM4 15h4v4H4ZM11 7h9M11 17h9",
  forward: "M9 5l7 7-7 7",
  back: "M15 5l-7 7 7 7",
  drag: "M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01",
  upload: "M12 16V4M7 9l5-5 5 5M4 16v4h16v-4",
  edit: "M4 20h4L19 9l-4-4L4 16ZM13.500 6.500l4 4",
  trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6",
  home: "M3 11 12 4l9 7M5 10v10h5v-6h4v6h5V10",
  settings: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM19.400 13a7.500 7.500 0 0 0 0-2l2-1.600-2-3.400-2.400 1a7.500 7.500 0 0 0-1.700-1L15 3.500h-4l-.3 2.500a7.500 7.500 0 0 0-1.700 1l-2.400-1-2 3.400 2 1.600a7.500 7.500 0 0 0 0 2l-2 1.600 2 3.400 2.400-1a7.500 7.500 0 0 0 1.700 1l.3 2.500h4l.3-2.500a7.500 7.500 0 0 0 1.700-1l2.400 1 2-3.400Z",
  signOut: "M15 4h4v16h-4M10 8l-4 4 4 4M6 12h11",
  users: "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM2 21c0-4 3-6 7-6s7 2 7 6M16 3.500a4 4 0 0 1 0 7.500M22 21c0-3-1.500-5-4-5.800",
  info: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 11v5.500M12 7.500v.500",
  skipBack: "M4.500 12a7.500 7.500 0 1 0 2.200-5.300M6.700 2.500v4.200h4.200",
  skipForward: "M19.500 12a7.500 7.500 0 1 1-2.200-5.300M17.300 2.500v4.200h-4.200",
  volume: "M4 9h4l5-4v14l-5-4H4ZM16.500 8.500a5 5 0 0 1 0 7M19 6a8.500 8.500 0 0 1 0 12",
  volumeLow: "M4 9h4l5-4v14l-5-4H4ZM16.500 8.500a5 5 0 0 1 0 7",
  muted: "M4 9h4l5-4v14l-5-4H4ZM16.500 9.500l5 5M21.500 9.500l-5 5",
};

export type IconName = keyof typeof paths;

const drawn = ["arabic", "english", "maths", "physics", "chemistry", "biology", "geography", "history", "islamic-studies", "computer"] as const;

/** A subject's drawing. Admins add subjects, so one without its own drawing gets a book. */
export const subjectIcon = (id: string): IconName => drawn.find((name) => name === id) ?? "book";

/** Simple line drawings, part of the page itself so they cost no extra request. */
export function Icon({ name, size = 24, className = "" }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={name === "drag" ? 3.25 : 1.75}
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <path d={paths[name]} />
    </svg>
  );
}
