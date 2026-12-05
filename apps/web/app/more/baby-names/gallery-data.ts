import { createContext } from 'react';

export const GalleryData = createContext<typeof import('./sample') | null>(
  null,
);
