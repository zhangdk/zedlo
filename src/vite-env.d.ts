/// <reference types="vite/client" />
import type { ThreeElements } from '@react-three/fiber';

declare module 'react' {
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  interface IntrinsicElements extends ThreeElements {}
}

declare global {
  /** Local Font Access API (Chrome 103+) */
  interface FontData {
    readonly family: string;
    readonly fullName: string;
    readonly postscriptName: string;
    readonly style: string;
    blob(): Promise<Blob>;
  }

  interface Window {
    queryLocalFonts?: () => Promise<FontData[]>;
  }
}
