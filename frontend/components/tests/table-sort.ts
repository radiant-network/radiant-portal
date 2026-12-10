import { userEvent } from 'vitest/browser';

/**
 * Clicks the sort button of the column whose header is `label`, or else starts with it (a header tooltip adds its
 * text), in the table matched by `tableSelector`.
 * `occurrence` picks one of several matching headers (e.g. the same label under each header group).
 * The button only shows on hover or keyboard focus: it is focused and triggered with Enter.
 */
export async function sortBy(tableSelector: string, label: string, occurrence = 0) {
  const headers = Array.from(document.querySelectorAll<HTMLElement>(`${tableSelector} thead th`));
  const exact = headers.filter(th => th.textContent?.trim() === label);
  const header = (exact.length > 0 ? exact : headers.filter(th => th.textContent?.trim().startsWith(label)))[
    occurrence
  ];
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
