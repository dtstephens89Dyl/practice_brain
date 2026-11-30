import { otherStatus, type ItemStatus } from '@practice-brain/core';

const CHIP: Record<ItemStatus, { icon: string; word: string }> = {
  known: { icon: '●', word: 'Known' },
  learning: { icon: '◐', word: 'Learning' },
};

interface StatusChipProps {
  status: ItemStatus;
  /** When set, the chip is a button that switches the status. */
  onToggle?: () => void;
}

/** ● Known / ◐ Learning. Always an icon and a word, never colour alone. */
export function StatusChip({ status, onToggle }: StatusChipProps) {
  const { icon, word } = CHIP[status];
  const content = (
    <>
      <span className="glyph" aria-hidden="true">
        {icon}
      </span>{' '}
      <span>{word}</span>
    </>
  );
  if (onToggle === undefined) return <span className={`chip chip--${status}`}>{content}</span>;
  return (
    <button
      type="button"
      className={`chip chip--${status} chip--button`}
      onClick={onToggle}
      title={`Switch to ${CHIP[otherStatus(status)].word}`}
    >
      {content}
    </button>
  );
}
