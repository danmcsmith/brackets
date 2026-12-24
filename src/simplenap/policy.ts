// The privacy policy's text may hold a note in [brackets] that waits for the owner. It must never be published with one.

/** The first note, if there is one. Links, [like](/this), are not notes. */
export const findNote = (text: string): string | undefined => text.match(/\[[^\]]+\](?!\()/)?.[0];

/**
 * Where a note may stay: the development server, a Vercel preview, or a draft build (npm run build:draft).
 * Every other build stops, whatever computer or host it runs on.
 */
export const allowsNotes = ({ command, mode, vercel }: { command: 'build' | 'serve'; mode: string; vercel?: string }): boolean =>
  command === 'serve' || mode === 'draft' || vercel === 'preview';
