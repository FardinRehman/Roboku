// TAJ LABS liquid-glass identity: soft surfaces, blue-violet accent,
// matte frosted panels. Light + dark variants.

export interface Theme {
  dark: boolean;
  bg: [string, string, string];
  surface: string;
  surfaceStrong: string;
  border: string;
  text: string;
  muted: string;
  accent: string;
  accent2: string;
  onAccent: string;
  danger: string;
  success: string;
  heart: string;
  boardFrame: string;
  zoneBorder: string;
  zones: string[];
  robotBody: string;
  robotFace: string;
  robotEye: string;
  xMark: string;
}

export const lightTheme: Theme = {
  dark: false,
  bg: ['#eef1fb', '#e6ebfa', '#f4f0fb'],
  surface: 'rgba(255,255,255,0.62)',
  surfaceStrong: 'rgba(255,255,255,0.88)',
  border: 'rgba(99,102,241,0.18)',
  text: '#1c1f3a',
  muted: '#5b6080',
  accent: '#4f46e5',
  accent2: '#7c3aed',
  onAccent: '#ffffff',
  danger: '#e11d48',
  success: '#059669',
  heart: '#f43f5e',
  boardFrame: 'rgba(255,255,255,0.75)',
  zoneBorder: 'rgba(28,31,58,0.55)',
  zones: [
    '#c7d2fe', // indigo
    '#bae6fd', // sky
    '#a7f3d0', // mint
    '#fde68a', // amber
    '#fecdd3', // rose
    '#ddd6fe', // violet
    '#99f6e4', // teal
    '#fed7aa', // peach
    '#fbcfe8', // pink
  ],
  robotBody: '#eef2ff',
  robotFace: '#312e81',
  robotEye: '#67e8f9',
  xMark: 'rgba(28,31,58,0.45)',
};

export const darkTheme: Theme = {
  dark: true,
  bg: ['#0b0e24', '#111433', '#1a1033'],
  surface: 'rgba(255,255,255,0.07)',
  surfaceStrong: 'rgba(30,34,72,0.92)',
  border: 'rgba(165,180,252,0.22)',
  text: '#eef0ff',
  muted: '#a5aad0',
  accent: '#818cf8',
  accent2: '#a78bfa',
  onAccent: '#14173a',
  danger: '#fb7185',
  success: '#34d399',
  heart: '#fb7185',
  boardFrame: 'rgba(255,255,255,0.08)',
  zoneBorder: 'rgba(238,240,255,0.65)',
  zones: [
    '#3730a3',
    '#075985',
    '#065f46',
    '#92400e',
    '#881337',
    '#5b21b6',
    '#115e59',
    '#9a3412',
    '#831843',
  ],
  robotBody: '#e0e7ff',
  robotFace: '#1e1b4b',
  robotEye: '#67e8f9',
  xMark: 'rgba(238,240,255,0.55)',
};
