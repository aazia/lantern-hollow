// Short notes at the bottom of the screen that fade after a few seconds: what just happened to you (a meal, a find,
// a gift, a report taken). At most four at once. Text only (§15).
import { chime, soundOn } from '../audio/audio.ts';

let notes: HTMLElement | null = null;

/** How long a note stays: long enough to read (about 70 ms a character), never under 5 s nor over 12 s. */
export const noteMs = (text: string): number => Math.min(12_000, Math.max(5_000, text.length * 70));

export function note(text: string, sound = false): void {
  if (!notes) {
    notes = document.createElement('div');
    notes.id = 'notes';
    notes.setAttribute('aria-live', 'polite');
    document.body.append(notes);
  }
  const p = document.createElement('p');
  p.textContent = text;
  notes.append(p);
  while (notes.children.length > 4) notes.firstElementChild?.remove();
  setTimeout(() => p.remove(), noteMs(text));
  if (sound && soundOn) {
    chime(660, 0.12, 0);
    setTimeout(() => chime(990, 0.1, 0), 140);
  }
}

/** For tests. */
export const notesShown = (): string[] => [...(notes?.children ?? [])].map((p) => p.textContent ?? '');
