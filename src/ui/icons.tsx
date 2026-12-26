import type { ReactNode } from 'react';

const I = ({ children }: { children: ReactNode }) => (
  <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);

export const Wardrobe = () => <I><path d="M12 9.5V8a2.2 2.2 0 1 0-2.2-2.2M12 9.5 3.6 15.4c-1 .7-.5 2.1.7 2.1h15.4c1.2 0 1.7-1.4.7-2.1L12 9.5Z" /></I>;
export const Outfits = () => <I><rect x="4" y="3" width="16" height="18" rx="2" /><path d="m9.6 6.6-2.4 1.6 1 2 1-.5v3.6h5.6V9.700l1 .5 1-2-2.400-1.600c-1.200 1-3.600 1-4.800 0ZM9.400 16.500h5.200" /></I>;
export const Shuffle = () => <I><path d="M3 7h3.200c1.600 0 3 .8 3.900 2.100l3.800 5.800c.9 1.300 2.300 2.100 3.900 2.100H21M3 17h3.200c1.600 0 3-.8 3.900-2.100M13.900 9.100C14.800 7.800 16.200 7 17.800 7H21M18.500 4.500 21 7l-2.500 2.500M18.500 14.500 21 17l-2.500 2.500" /></I>;
export const Tag = () => <I><path d="M12.200 3.500H19a1.500 1.500 0 0 1 1.500 1.500v6.800c0 .4-.2.8-.4 1.100l-7.200 7.200a1.500 1.500 0 0 1-2.200 0l-6.800-6.800a1.500 1.500 0 0 1 0-2.200l7.200-7.200c.3-.2.7-.4 1.100-.4Z" /><circle cx="16.200" cy="7.800" r="1.300" /></I>;
export const Backup = () => <I><path d="M12 3.500v10.500M8 10.200l4 4 4-4M4 15.500V18a2.500 2.500 0 0 0 2.500 2.500h11A2.500 2.500 0 0 0 20 18v-2.500" /></I>;
export const Plus = () => <I><path d="M12 5v14M5 12h14" /></I>;
export const Back = () => <I><path d="m14.500 5-7 7 7 7" /></I>;
export const Next = () => <I><path d="m9.500 5 7 7-7 7" /></I>;
export const Undo = () => <I><path d="M8.500 5 4.500 9l4 4M5 9h9a5.500 5.500 0 0 1 0 11h-3" /></I>;
export const Lock = () => <I><rect x="5" y="10.500" width="14" height="9.500" rx="2" fill="currentColor" /><path d="M8 10.500V8a4 4 0 0 1 8 0v2.500" /></I>;
export const Unlock = () => <I><rect x="5" y="10.500" width="14" height="9.500" rx="2" /><path d="M8 10.500V8a4 4 0 0 1 7.600-1.700" /></I>;
export const Trash = () => <I><path d="M4.500 6.500h15M9.500 6.500V4.500h5v2M6.500 6.500l.8 12.200a1.500 1.500 0 0 0 1.500 1.300h6.400a1.500 1.500 0 0 0 1.500-1.300l.8-12.200M10.300 10.500v5.500M13.700 10.500v5.500" /></I>;
export const Forward = () => <I><rect x="9" y="9" width="11" height="11" rx="1.500" fill="currentColor" /><path d="M15 6V5.500A1.500 1.500 0 0 0 13.500 4h-8A1.500 1.500 0 0 0 4 5.500v8A1.500 1.500 0 0 0 5.500 15H6" /></I>;
export const Backward = () => <I><path d="M9 9V5.500A1.500 1.500 0 0 0 7.500 4h-2A1.500 1.500 0 0 0 4 5.500v8A1.500 1.500 0 0 0 5.500 15H9Z" fill="currentColor" /><path d="M9 6V5.500A1.500 1.500 0 0 1 10.500 4M4 13.500A1.500 1.500 0 0 0 5.500 15" /><rect x="9" y="9" width="11" height="11" rx="1.500" /></I>;
export const Bigger = () => <I><circle cx="10.500" cy="10.500" r="6.500" /><path d="m15.500 15.500 5 5M10.500 8v5M8 10.500h5" /></I>;
export const Smaller = () => <I><circle cx="10.500" cy="10.500" r="6.500" /><path d="m15.500 15.500 5 5M8 10.500h5" /></I>;
export const More = () => <I><g fill="currentColor" stroke="none"><circle cx="5.500" cy="12" r="1.700" /><circle cx="12" cy="12" r="1.700" /><circle cx="18.500" cy="12" r="1.700" /></g></I>;
export const Yes = () => <I><path d="m5 12.500 4.500 4.500L19 7.500" /></I>;
export const No = () => <I><path d="m6.500 6.500 11 11M17.500 6.500l-11 11" /></I>;
export const Camera = () => <I><path d="M4 8.500A1.500 1.500 0 0 1 5.500 7h2l1.300-2h6.400l1.300 2h2A1.500 1.500 0 0 1 20 8.500v9a1.500 1.500 0 0 1-1.500 1.500h-13A1.500 1.500 0 0 1 4 17.500Z" /><circle cx="12" cy="13" r="3.500" /></I>;
export const Photos = () => <I><rect x="3.500" y="5" width="17" height="14" rx="2" /><circle cx="8.500" cy="10" r="1.500" /><path d="m4 17 5-4 3.500 2.500L16 12l4.500 4" /></I>;
export const Sliders = () => <I><path d="M4 7.500h9M17.500 7.500H20M4 16.500h2.500M11 16.500h9" /><circle cx="15.200" cy="7.500" r="2.200" /><circle cx="8.700" cy="16.500" r="2.200" /></I>;
export const Grid = () => <I><rect x="4" y="4" width="6.500" height="6.500" rx="1" /><rect x="13.500" y="4" width="6.500" height="6.500" rx="1" /><rect x="4" y="13.500" width="6.500" height="6.500" rx="1" /><rect x="13.500" y="13.500" width="6.500" height="6.500" rx="1" /></I>;

/** The shop's swing tag, still on anything not bought yet. */
export const SwingTag = () => (
  <svg className="swingtag" viewBox="0 0 26 38" aria-hidden="true">
    <path d="M13 11C12 5 16 1.500 22 1" fill="none" stroke="#1b1f20" strokeWidth="1.100" />
    <path d="M8.500 7h9L22 12v22a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V12Z" fill="#fff" stroke="#1b1f20" strokeWidth="1.100" strokeLinejoin="round" />
    <circle cx="13" cy="12" r="1.900" fill="#e4e7e6" stroke="#1b1f20" strokeWidth="1" />
    <path d="M8 21h10M8 25h10M8 29h6" stroke="#1b1f20" strokeWidth="1.100" />
  </svg>
);
