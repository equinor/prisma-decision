import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test, vi } from 'vitest';
import { apiClient } from '../../../api';
import { showErrorToast } from '../../ShowToast';
import { DownloadPyagrumModel } from './DownloadPyagrumModel';

vi.mock('../../../api', () => ({
	apiClient: { get: vi.fn() },
}));
vi.mock('../ProjectContext', () => ({
	useSelectedProject: () => ({ id: 'project-id', name: 'Test Project' }),
}));
vi.mock('../../ShowToast', () => ({
	showErrorToast: vi.fn(),
}));

afterEach(() => {
	vi.restoreAllMocks();
});

test('downloads the exported pyAgrum model as JSON', async () => {
	vi.mocked(apiClient.get).mockResolvedValue({ data: { name: 'model' } });
	const createObjectUrl = vi.fn(() => 'blob:model');
	const revokeObjectUrl = vi.fn();
	Object.defineProperties(URL, {
		createObjectURL: { configurable: true, value: createObjectUrl },
		revokeObjectURL: { configurable: true, value: revokeObjectUrl },
	});
	const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

	render(<DownloadPyagrumModel />);
	await userEvent.click(screen.getByRole('button', { name: 'Download pyAgrum model' }));

	expect(apiClient.get).toHaveBeenCalledWith('/solvers/project/project-id/export');
	expect(createObjectUrl).toHaveBeenCalledOnce();
	expect(click).toHaveBeenCalledOnce();
	expect(revokeObjectUrl).toHaveBeenCalledWith('blob:model');
});

test('shows an error when the export request fails', async () => {
	vi.mocked(apiClient.get).mockRejectedValue(new Error('Export failed'));

	render(<DownloadPyagrumModel />);
	await userEvent.click(screen.getByRole('button', { name: 'Download pyAgrum model' }));

	expect(showErrorToast).toHaveBeenCalledWith('Failed to export pyAgrum model');
});
