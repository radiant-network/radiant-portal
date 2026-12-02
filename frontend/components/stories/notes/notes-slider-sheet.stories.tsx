import { BrowserRouter } from 'react-router';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { delay, http, HttpResponse } from 'msw';

import NotesSliderSheet from '@/components/base/notes/notes-slider-sheet';
import { LoginContext } from '@/components/hooks/use-login';

import { getHTTPMockNotesList, notesListApi } from '../api/api-notes';
import { StorySection } from '../story-section';

const meta = {
  title: 'Features/Notes/Notes Slider Sheet',
  component: NotesSliderSheet,
  args: {
    caseId: 1,
    seqId: 1,
    taskId: 1,
    occurrenceId: '1',
  },
  decorators: [
    Story => (
      <BrowserRouter>
        <LoginContext value={{ sub: '1', email: 'johndoe@email.com', name: 'John Doe' }}>
          <Story />
        </LoginContext>
      </BrowserRouter>
    ),
  ],
} satisfies Meta<typeof NotesSliderSheet>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  parameters: {
    msw: {
      handlers: [
        http.get(notesListApi, async () => {
          await delay(1000);
          return getHTTPMockNotesList();
        }),
      ],
    },
  },
  render: args => (
    <StorySection title="Default">
      <NotesSliderSheet {...args} />
    </StorySection>
  ),
};

export const Loading: Story = {
  parameters: {
    msw: {
      handlers: [
        http.get(notesListApi, async () => {
          await delay(10000);
          return getHTTPMockNotesList();
        }),
      ],
    },
  },
  args: {
    seqId: 3,
  },
  render: args => (
    <StorySection title="Loading">
      <NotesSliderSheet {...args} />
    </StorySection>
  ),
};

export const Empty: Story = {
  parameters: {
    msw: {
      handlers: [
        http.get(notesListApi, async () => {
          await delay(1000);
          return HttpResponse.json([]);
        }),
      ],
    },
  },
  args: {
    seqId: 4,
  },
  render: args => (
    <StorySection title="Empty">
      <NotesSliderSheet {...args} />
    </StorySection>
  ),
};
