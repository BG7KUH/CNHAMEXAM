import { createElement, type SVGProps } from 'react';

type IconNode = [string, Record<string, string | number>];
export type IconProps = SVGProps<SVGSVGElement> & {
  size?: number | string;
  strokeWidth?: number | string;
};

function makeIcon(nodes: IconNode[]) {
  return function Icon({ size = 24, strokeWidth = 2, ...rest }: IconProps) {
    return (
      <svg
        viewBox="0 0 24 24"
        width={size}
        height={size}
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        {...rest}
      >
        {nodes.map(([tag, attrs], i) => createElement(tag, { key: i, ...attrs }))}
      </svg>
    );
  };
}

export const AlertTriangle = makeIcon([["path", { d: "M12 4 2 20h20L12 4Z" }], ["path", { d: "M12 10v4" }], ["path", { d: "M12 17v.01" }]]);
export const ArrowLeft = makeIcon([["path", { d: "M19 12H5" }], ["path", { d: "m11 6-6 6 6 6" }]]);
export const ArrowRight = makeIcon([["path", { d: "M5 12h14" }], ["path", { d: "m13 6 6 6-6 6" }]]);
export const Award = makeIcon([["circle", { cx: 12, cy: 9, r: 6 }], ["path", { d: "m8 15-1 6 5-3 5 3-1-6" }]]);
export const BookOpen = makeIcon([["path", { d: "M12 6C10 4 7 4 4 4v14c3 0 6 0 8 2 2-2 5-2 8-2V4c-3 0-6 0-8 2Z" }], ["path", { d: "M12 6v14" }]]);
export const Bookmark = makeIcon([["path", { d: "M6 3h12v18l-6-4-6 4V3Z" }]]);
export const Check = makeIcon([["path", { d: "m4 12 5 5L20 6" }]]);
export const CheckCircle2 = makeIcon([["circle", { cx: 12, cy: 12, r: 9 }], ["path", { d: "m8 12 3 3 5-6" }]]);
export const ChevronLeft = makeIcon([["path", { d: "m15 5-7 7 7 7" }]]);
export const ChevronRight = makeIcon([["path", { d: "m9 5 7 7-7 7" }]]);
export const Clock = makeIcon([["circle", { cx: 12, cy: 12, r: 9 }], ["path", { d: "M12 7v5l3 2" }]]);
export const Download = makeIcon([["path", { d: "M12 3v12" }], ["path", { d: "m7 10 5 5 5-5" }], ["path", { d: "M4 20h16" }]]);
export const Eye = makeIcon([["path", { d: "M2 12s4-6 10-6 10 6 10 6-4 6-10 6-10-6-10-6Z" }], ["circle", { cx: 12, cy: 12, r: 2.5 }]]);
export const FileJson = makeIcon([["path", { d: "M5 3h9l5 5v13H5V3Z" }], ["path", { d: "M14 3v5h5" }], ["path", { d: "M9 15h6" }]]);
export const Flag = makeIcon([["path", { d: "M5 21V4" }], ["path", { d: "M5 4h13l-3 4 3 4H5" }]]);
export const Flame = makeIcon([["path", { d: "M12 3c2 3 5 5 5 9a5 5 0 0 1-10 0c0-2 1-3.5 2-5 0 2 1 3 2 3 0-3 0-5 1-7Z" }]]);
export const Grid3X3 = makeIcon([["rect", { x: 3, y: 3, width: 18, height: 18, rx: 2 }], ["path", { d: "M12 3v18" }], ["path", { d: "M3 12h18" }]]);
export const HardDrive = makeIcon([["rect", { x: 3, y: 5, width: 18, height: 14, rx: 2 }], ["path", { d: "M3 14h18" }], ["path", { d: "M7 17h.01" }]]);
export const History = makeIcon([["path", { d: "M4 8a9 9 0 1 1 0 8" }], ["path", { d: "M4 4v4h4" }], ["path", { d: "M12 8v4l3 2" }]]);
export const Home = makeIcon([["path", { d: "M3 11 12 3l9 8" }], ["path", { d: "M5 10v10h14V10" }], ["path", { d: "M10 20v-6h4v6" }]]);
export const Lightbulb = makeIcon([["path", { d: "M8 14a5 5 0 1 1 8 0c-1 1-1 2-1 3H9c0-1 0-2-1-3Z" }], ["path", { d: "M9 20h6" }]]);
export const ListOrdered = makeIcon([["path", { d: "M9 6h12" }], ["path", { d: "M9 12h12" }], ["path", { d: "M9 18h12" }], ["path", { d: "M4 6h.01" }], ["path", { d: "M4 12h.01" }], ["path", { d: "M4 18h.01" }]]);
export const Maximize2 = makeIcon([["path", { d: "M4 9V4h5" }], ["path", { d: "M20 9V4h-5" }], ["path", { d: "M4 15v5h5" }], ["path", { d: "M20 15v5h-5" }]]);
export const Pencil = makeIcon([["path", { d: "m4 20 1-4L16 5l3 3L8 19l-4 1Z" }], ["path", { d: "m14 7 3 3" }]]);
export const RotateCcw = makeIcon([["path", { d: "M4 9a8 8 0 1 1 0 6" }], ["path", { d: "M4 4v5h5" }]]);
export const Save = makeIcon([["rect", { x: 4, y: 4, width: 16, height: 16, rx: 2 }], ["path", { d: "M8 4v5h7" }], ["path", { d: "M8 20v-6h8v6" }]]);
export const Search = makeIcon([["circle", { cx: 11, cy: 11, r: 7 }], ["path", { d: "m16 16 5 5" }]]);
export const ShieldCheck = makeIcon([["path", { d: "M12 3 4 6v6c0 5 3 8 8 9 5-1 8-4 8-9V6l-8-3Z" }], ["path", { d: "m9 12 2 2 4-4" }]]);
export const Shuffle = makeIcon([["path", { d: "M3 7h4l10 10h4" }], ["path", { d: "M3 17h4l3-3" }], ["path", { d: "M14 10l3-3h4" }], ["path", { d: "m17 4 3 3-3 3" }], ["path", { d: "m17 14 3 3-3 3" }]]);
export const Star = makeIcon([["path", { d: "m12 3 2.7 5.7 6.3.9-4.5 4.4 1 6.2-5.5-3-5.5 3 1-6.2L3 9.6l6.3-.9L12 3Z" }]]);
export const Target = makeIcon([["circle", { cx: 12, cy: 12, r: 9 }], ["circle", { cx: 12, cy: 12, r: 5 }], ["circle", { cx: 12, cy: 12, r: 1.5 }]]);
export const Timer = makeIcon([["circle", { cx: 12, cy: 14, r: 8 }], ["path", { d: "M12 14V9" }], ["path", { d: "M9 3h6" }]]);
export const Trash2 = makeIcon([["path", { d: "M4 7h16" }], ["path", { d: "M7 7l1 13h8l1-13" }], ["path", { d: "M9 7V4h6v3" }]]);
export const Trophy = makeIcon([["path", { d: "M7 4h10v5a5 5 0 0 1-10 0V4Z" }], ["path", { d: "M7 6H4v2a3 3 0 0 0 3 3" }], ["path", { d: "M17 6h3v2a3 3 0 0 1-3 3" }], ["path", { d: "M12 14v4" }], ["path", { d: "M8 21h8" }]]);
export const Upload = makeIcon([["path", { d: "M12 16V4" }], ["path", { d: "m7 9 5-5 5 5" }], ["path", { d: "M4 20h16" }]]);
export const UserRound = makeIcon([["circle", { cx: 12, cy: 8, r: 4 }], ["path", { d: "M5 20a7 7 0 0 1 14 0" }]]);
export const X = makeIcon([["path", { d: "M5 5l14 14" }], ["path", { d: "M19 5 5 19" }]]);
export const XCircle = makeIcon([["circle", { cx: 12, cy: 12, r: 9 }], ["path", { d: "m9 9 6 6" }], ["path", { d: "m15 9-6 6" }]]);
