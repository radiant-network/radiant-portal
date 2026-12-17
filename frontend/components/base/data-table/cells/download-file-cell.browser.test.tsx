import { delay, http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import { renderWithProviders, TEST_TENANT } from '@/components/tests/render-with-providers';
import { worker } from '@/components/tests/setup-browser';

import DownloadFileCell from './download-file-cell';

const DOCUMENT_ID = 7;
const DOWNLOAD_URL = 'https://files.example.org/documents/7.cram?signature=abc';
const DOWNLOAD_PATH = '*/api/:tenant/documents/:documentId/download_url';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Download file cell', () => {
  it('opens the pre-signed URL of the document in a new tab', async () => {
    const openWindow = vi.spyOn(window, 'open').mockReturnValue(null);
    const requests: unknown[] = [];
    worker.use(
      http.get(DOWNLOAD_PATH, ({ params }) => {
        requests.push({ tenant: params.tenant, documentId: params.documentId });
        return HttpResponse.json({ url: DOWNLOAD_URL });
      }),
    );
    await renderWithProviders(<DownloadFileCell documentId={DOCUMENT_ID} />);

    await userEvent.click(page.getByRole('button', { name: 'Download File' }));

    await expect.poll(() => openWindow.mock.calls).toEqual([[DOWNLOAD_URL, '_blank']]);
    expect(requests).toEqual([{ tenant: TEST_TENANT, documentId: String(DOCUMENT_ID) }]);
  });

  it('disables the button while the URL is being fetched', async () => {
    const openWindow = vi.spyOn(window, 'open').mockReturnValue(null);
    worker.use(
      http.get(DOWNLOAD_PATH, async () => {
        await delay(300);
        return HttpResponse.json({ url: DOWNLOAD_URL });
      }),
    );
    await renderWithProviders(<DownloadFileCell documentId={DOCUMENT_ID} />);
    const button = page.getByRole('button', { name: 'Download File' });

    await userEvent.click(button);

    await expect.element(button).toBeDisabled();
    await expect.poll(() => openWindow.mock.calls.length).toBe(1);
    await expect.element(button).toBeEnabled();
  });

  it('shows an error dialog that can be closed when the download fails', async () => {
    const openWindow = vi.spyOn(window, 'open').mockReturnValue(null);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    worker.use(http.get(DOWNLOAD_PATH, () => new HttpResponse(null, { status: 500 })));
    await renderWithProviders(<DownloadFileCell documentId={DOCUMENT_ID} />);

    await userEvent.click(page.getByRole('button', { name: 'Download File' }));

    const dialog = page.getByRole('alertdialog');
    await expect.element(dialog.getByText('Download Error')).toBeInTheDocument();
    await expect.element(dialog.getByText(/Something went wrong while downloading the file/)).toBeInTheDocument();
    expect(openWindow).not.toHaveBeenCalled();

    await userEvent.click(dialog.getByRole('button', { name: 'Close' }));

    await expect.element(page.getByRole('alertdialog')).not.toBeInTheDocument();
    await expect.element(page.getByRole('button', { name: 'Download File' })).toBeEnabled();
  });
});
