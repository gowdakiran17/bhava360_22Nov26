import { createContext, useContext } from 'react';

export const SoundLabels = createContext<Record<string, string>>({});

export function useSoundLabel() {
  const labels = useContext(SoundLabels);
  return (token: string) => labels[token] ?? token;
}
