import { expect } from 'vitest';
import { userEvent } from 'vitest/browser';

const find = (selector: string) => document.querySelector<HTMLElement>(selector);

async function click(selector: string) {
  await expect.poll(() => find(selector), `${selector} not found`).not.toBeNull();
  await userEvent.click(find(selector)!);
}

/** Opens the table filter `key`, checks its option `option` (`filter-option-<key>-<option>`) and closes it. */
export async function selectFilterOption(key: string, option: string) {
  const optionSelector = `[data-cy="filter-option-${key}-${option}"]`;
  await click(`[data-cy="filter-button-${key}"]`);
  await click(optionSelector);
  await userEvent.keyboard('{Escape}');
  await expect.poll(() => find(optionSelector), `${optionSelector} still shown`).toBeNull();
}

/** Clicks the element whose `data-cy` is `dataCy`, once it shows. */
export function clickDataCy(dataCy: string) {
  return click(`[data-cy="${dataCy}"]`);
}
