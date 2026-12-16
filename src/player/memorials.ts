// Memorial trees (survival.md §16.6; backend1's PR C): where settlers died for good, each with the name of the life
// that ended. The server sends them all on arrival and again when one appears; they never go. The map shows them;
// the tree in the world is visuals'.
import type { ServerMessage } from '../../shared/messages.ts';

export type Memorial = Extract<ServerMessage, { type: 'memorials' }>['memorials'][number];

let trees: Memorial[] = [];

export function setMemorials(list: readonly Memorial[]): void {
  trees = [...list];
}
export const memorials = (): readonly Memorial[] => trees;
