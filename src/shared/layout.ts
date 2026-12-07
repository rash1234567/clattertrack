/** The railway always runs left to right. Controls must not change this. */
export const BOARD_ORIENTATION = 'horizontal' as const;

export function boardLayoutStyle(): {
  transform: 'none';
  writingMode: 'horizontal-tb';
} {
  return {
    transform: 'none',
    writingMode: 'horizontal-tb',
  };
}
