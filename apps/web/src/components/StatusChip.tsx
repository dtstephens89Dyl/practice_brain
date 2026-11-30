import type { ItemStatus } from '@practice-brain/core';

const CHIP: Record<ItemStatus, { icon: string; word: string }> = {
  known: { icon: '●', word: 'Known' },
  learning: { icon: '◐', word: 'Learning' },
};

/** ● Known / ◐ Learning. Always an icon and a word, never colour alone. */
export function StatusChip({ status }: { status: ItemStatus }) {
  const { icon, word } = CHIP[status];
  return (
    <span className={`chip chip--${status}`}>
      <span aria-hidden="true">{icon}</span> {word}
    </span>
  );
}
