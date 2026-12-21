import { createElement } from 'react';
import { afterEach, beforeAll, expect } from 'vitest';
import { page } from 'vitest/browser';
import '@fontsource-variable/inter';
import * as a11yAddonAnnotations from '@storybook/addon-a11y/preview';
import { type Decorator, setProjectAnnotations } from '@storybook/react-vite';
import * as projectAnnotations from './preview';

type ScreenshotParams =
  | false
  | { fullWidth?: boolean; portals?: boolean; viewports?: Record<string, [number, number]> };

const SCREENSHOT_ROOT = 'data-screenshot-root';

const withScreenshotRoot: Decorator = (Story, { parameters }) => {
  const screenshot = parameters.screenshot as ScreenshotParams | undefined;
  const fullWidth = screenshot !== false && screenshot?.fullWidth === true;
  return createElement(
    'div',
    { [SCREENSHOT_ROOT]: '', style: { display: fullWidth ? 'block' : 'inline-block', padding: 8 } },
    createElement(Story),
  );
};

// This is an important step to apply the right configuration when testing your stories.
// More info at: https://storybook.js.org/docs/api/portable-stories/portable-stories-vitest#setprojectannotations
// Storybook itself stays in a11y "todo" mode; the test run fails on any axe violation.
// Colour contrast is skipped: the palette is imposed by the theme and cannot be fixed per component.
const a11y = { test: 'error', options: { rules: { 'color-contrast': { enabled: false } } } };

const project = setProjectAnnotations([
  a11yAddonAnnotations,
  projectAnnotations,
  { decorators: [withScreenshotRoot], parameters: { a11y } },
]);

beforeAll(project.beforeAll);

// Screenshots must not depend on where a transition or an animation happens to be when captured.
const disableMotion = document.createElement('style');
disableMotion.textContent =
  '*, *::before, *::after { transition: none !important; animation: none !important; caret-color: transparent !important; }';
document.head.appendChild(disableMotion);

// The design font, bundled: the system fallback differs between machines (in Docker, a centered ellipsis).
const designFont = document.createElement('style');
designFont.textContent = "body { font-family: 'Inter Variable', sans-serif; }";
document.head.appendChild(designFont);

const settle = async () => {
  await document.fonts.ready;
  await new Promise(requestAnimationFrame);
};

const DARK_THEME_CLASS = 'dark';

/** Compares the story with its light, then its dark reference screenshot; both run even when the first one fails. */
const matchScreenshotInBothThemes = async (root: ReturnType<typeof page.elementLocator>, name: string) => {
  const errors: unknown[] = [];
  const capture = async (reference: string) => {
    await settle();
    await expect
      .element(root)
      .toMatchScreenshot(reference)
      .catch(error => errors.push(error));
  };

  await capture(name);
  document.documentElement.classList.add(DARK_THEME_CLASS);
  try {
    await capture(`${name}-dark`);
  } finally {
    document.documentElement.classList.remove(DARK_THEME_CLASS);
  }
  if (errors.length) throw errors[0];
};

afterEach(async context => {
  const { task } = context;
  const { storyId } = task.meta as { storyId?: string };
  const story = (context as { story?: { parameters?: { screenshot?: ScreenshotParams } } }).story;
  const screenshot = story?.parameters?.screenshot;
  if (!storyId || task.result?.state === 'fail' || screenshot === false) return;

  // A tooltip or a popover renders in a portal under <body>, outside the story root.
  const storyRoot = screenshot?.portals ? null : document.querySelector(`[${SCREENSHOT_ROOT}]`);
  const root = page.elementLocator(storyRoot ?? document.body);
  const viewports = Object.entries(screenshot?.viewports ?? {});

  if (!viewports.length) {
    await matchScreenshotInBothThemes(root, storyId);
    return;
  }

  const initial: [number, number] = [window.innerWidth, window.innerHeight];
  try {
    for (const [name, [width, height]] of viewports) {
      await page.viewport(width, height);
      await matchScreenshotInBothThemes(root, `${storyId}-${name}`);
    }
  } finally {
    await page.viewport(...initial);
  }
});
