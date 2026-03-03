import type { Command } from '../types';

/**
 * Groups multiple sub-commands into a single undoable unit.
 * execute() runs sub-commands in order; undo() runs them in reverse order.
 */
export class CompoundCommand implements Command {
  readonly type = 'compound';
  private readonly commands: Command[];

  constructor(commands: Command[]) {
    this.commands = commands;
  }

  execute(): void {
    for (const cmd of this.commands) {
      cmd.execute();
    }
  }

  undo(): void {
    for (let i = this.commands.length - 1; i >= 0; i--) {
      this.commands[i].undo();
    }
  }

  /**
   * Merge with the previous command if it's also a CompoundCommand
   * with the same number of sub-commands and each pair is mergeable.
   */
  merge(prev: Command): Command | null {
    if (prev.type !== 'compound') return null;
    const prevCompound = prev as CompoundCommand;
    if (prevCompound.commands.length !== this.commands.length) return null;

    const merged: Command[] = [];
    for (let i = 0; i < this.commands.length; i++) {
      const cur = this.commands[i];
      const pre = prevCompound.commands[i];
      if (cur.type !== pre.type) return null;
      if (!cur.merge) return null;
      const m = cur.merge(pre);
      if (!m) return null;
      merged.push(m);
    }
    return new CompoundCommand(merged);
  }
}
