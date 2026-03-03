/**
 * Command Pattern for undo/redo support.
 * Phase 1: interface definition only. Full history stack in Phase 2.
 */
export interface Command {
  readonly type: string;
  execute(): void;
  undo(): void;
  /** Merge consecutive same-type operations (e.g. continuous drag). Return null if not mergeable. */
  merge?(prev: Command): Command | null;
}
