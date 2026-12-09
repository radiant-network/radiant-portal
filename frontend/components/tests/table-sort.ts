import { userEvent } from 'vitest/browser';

/**
 * Clicks the sort button of the column whose header starts with `label`, in the table matched by `tableSelector`.
 * The button only shows on hover or keyboard focus: it is focused and triggered with Enter.
 */
export async function sortBy(tableSelector: string, label: string) {
  const header = Array.from(document.querySelectorAll<HTMLElement>(`${tableSelector} thead th`)).find(th =>
    th.textContent?.trim().startsWith(label),
  );
  if (!header) throw new Error(`No "${label}" column in ${tableSelector}`);
  header.querySelector<HTMLButtonElement>('button[aria-label^="Sort"]')!.focus();
  await userEvent.keyboard('{Enter}');
}

/** The text of one column (the first by default) in each row of the table, top to bottom. Read it with `expect.poll`. */
export function columnTexts(tableSelector: string, columnIndex = 0) {
  return Array.from(document.querySelectorAll(`${tableSelector} tbody tr`)).map(row =>
    row.querySelectorAll('td')[columnIndex]?.textContent?.trim(),
  );
}
