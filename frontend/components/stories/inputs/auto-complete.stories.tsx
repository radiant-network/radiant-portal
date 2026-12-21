/* eslint-disable react-hooks/rules-of-hooks */
import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import { AutoComplete, type Option } from '@/components/base/data-entry/auto-complete';

import { StorySection } from '../story-section';

import { StoryErrorField } from './story-error-field';

const FRAMEWORKS: Option[] = [
  {
    value: 'next.js',
    label: 'Next.js',
  },
  {
    value: 'sveltekit',
    label: 'SvelteKit',
  },
  {
    value: 'nuxt.js',
    label: 'Nuxt.js',
  },
  {
    value: 'remix',
    label: 'Remix',
  },
  {
    value: 'astro',
    label: 'Astro',
  },
  {
    value: 'wordpress',
    label: 'WordPress',
  },
  {
    value: 'express.js',
    label: 'Express.js',
  },
  {
    value: 'nest.js',
    label: 'Nest.js',
  },
];

const meta = {
  title: 'Components/Inputs/Auto Complete',
  component: AutoComplete,
  tags: ['vitest'],
  args: {
    value: '',
    options: FRAMEWORKS,
    onChange: fn(),
    onSearch: fn(),
    placeholder: 'Placeholder',
  },
} satisfies Meta<typeof AutoComplete>;

export default meta;

type Story = StoryObj<typeof meta>;

const optionLabels = (canvasElement: HTMLElement) =>
  within(canvasElement)
    .queryAllByRole('option')
    .map(option => option.textContent);

async function expectSelectedOption(canvasElement: HTMLElement, label: string) {
  await waitFor(() =>
    expect(within(canvasElement).getByRole('option', { name: label })).toHaveAttribute('aria-selected', 'true'),
  );
}

function ControlledAutoComplete({
  args,
  title,
  description,
}: {
  args: { onChange?: (value: string) => void };
  title: string;
  description: string;
}) {
  const [value, setValue] = useState<string | undefined>('nest.js');

  return (
    <StorySection title={title} description={description}>
      <AutoComplete
        value={value}
        onChange={value => {
          setValue(value);
          args.onChange?.(value);
        }}
        className="max-w-[300px]"
        placeholder="Placeholder"
        options={FRAMEWORKS}
      />
    </StorySection>
  );
}

async function typePrefix(canvasElement: HTMLElement) {
  const input = within(canvasElement).getByRole('combobox');
  await expect(input).toHaveValue('Nest.js');
  await userEvent.clear(input);
  await userEvent.type(input, 'ne');
  await waitFor(() => expect(optionLabels(canvasElement)).toEqual(['Next.js', 'Nest.js']));
  return input;
}

export const Default: Story = {
  render: args => (
    <ControlledAutoComplete
      args={args}
      title="Default"
      description="The arrow keys move through the options and Enter picks the highlighted one."
    />
  ),
  play: async ({ canvasElement, args }) => {
    const input = await typePrefix(canvasElement);

    await expectSelectedOption(canvasElement, 'Next.js');
    await userEvent.keyboard('{ArrowDown}');
    await expectSelectedOption(canvasElement, 'Nest.js');
    await userEvent.keyboard('{ArrowUp}');
    await expectSelectedOption(canvasElement, 'Next.js');
    await userEvent.keyboard('{ArrowDown}');
    await expectSelectedOption(canvasElement, 'Nest.js');
    await userEvent.keyboard('{Enter}');

    await waitFor(() => expect(args.onChange).toHaveBeenLastCalledWith('nest.js'));
    await waitFor(() => expect(input).not.toHaveFocus());
    await expect(input).toHaveValue('Nest.js');
  },
};

export const Suggestions: Story = {
  render: args => (
    <ControlledAutoComplete
      args={args}
      title="Suggestions"
      description="Typing lists the options whose label contains the text, the first one highlighted."
    />
  ),
  play: async ({ canvasElement }) => {
    await typePrefix(canvasElement);
    await expectSelectedOption(canvasElement, 'Next.js');
  },
};

export const Async: Story = {
  render: args => {
    const [value, setValue] = useState<string | undefined>('');
    const [loading, setLoading] = useState(false);
    const [options, setOptions] = useState<Option[]>([]);

    const handleSearch = async (searchValue: string) => {
      setLoading(true);
      args.onSearch?.(searchValue);

      return new Promise<Option[]>(resolve => {
        setTimeout(() => resolve(FRAMEWORKS), 1000);
      })
        .then(results => setOptions(results))
        .finally(() => setLoading(false));
    };

    return (
      <StorySection
        title="Async"
        description="The typed prefix is sent to onSearch once typing pauses, and the options it returns are listed."
      >
        <AutoComplete
          value={value}
          onChange={value => {
            setValue(value);
            args.onChange?.(value);
          }}
          options={options}
          loading={loading}
          onSearch={handleSearch}
          debounceDelay={300}
          className="max-w-[300px]"
          placeholder="Placeholder"
        />
      </StorySection>
    );
  },
  play: async ({ canvasElement, args }) => {
    const input = within(canvasElement).getByRole('combobox');
    // Keys come faster than the 300 ms debounce, so only the whole prefix is searched
    await userEvent.setup({ delay: 50 }).type(input, 'as');

    await waitFor(() => expect(optionLabels(canvasElement)).toEqual(['Astro']), { timeout: 3000 });
    await expect(args.onSearch).toHaveBeenCalledOnce();
    await expect(args.onSearch).toHaveBeenCalledWith('as');

    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(args.onChange).toHaveBeenLastCalledWith('astro'));
    await waitFor(() => expect(input).not.toHaveFocus());
    await expect(input).toHaveValue('Astro');
  },
};

export const ErrorState: Story = {
  render: args => {
    const [value, setValue] = useState<string | undefined>('');

    return (
      <StorySection title="Error">
        <StoryErrorField label="Framework" invalid={!value}>
          <AutoComplete
            aria-invalid={!value}
            value={value}
            onChange={value => {
              setValue(value);
              args.onChange?.(value);
            }}
            placeholder="Placeholder"
            options={FRAMEWORKS}
          />
        </StoryErrorField>
      </StorySection>
    );
  },
};
