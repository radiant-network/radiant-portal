import { BrowserRouter } from 'react-router';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { delay, http, HttpResponse } from 'msw';

import NotesPopover from '@/components/base/notes/notes-popover';
import { LoginContext } from '@/components/hooks/use-login';

import { getHTTPMockNotesList, notesListApi } from '../api/api-notes';
import { StorySection } from '../story-section';

const meta = {
  title: 'Features/Notes/Notes Popover',
  component: NotesPopover,
  args: {
    hasNotes: true,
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
} satisfies Meta<typeof NotesPopover>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  parameters: {
    msw: {
      handlers: [
        http.get(notesListApi, async () => {
          await delay(500);
          return getHTTPMockNotesList();
        }),
      ],
    },
  },
  render: args => (
    <StorySection title="Default">
      <NotesPopover {...args} />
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
    seqId: 2,
  },
  render: args => (
    <StorySection title="Loading">
      <NotesPopover {...args} />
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
    hasNotes: false,
    seqId: 3,
  },
  render: args => (
    <StorySection title="Empty">
      <NotesPopover {...args} />
    </StorySection>
  ),
};
