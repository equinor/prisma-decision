import { Icon } from '@equinor/eds-core-react/next';
import { download } from '@equinor/eds-icons';
import { useState } from 'react';
import { apiClient } from '../../../api';
import { showErrorToast } from '../../ShowToast';
import { ToolbarButton } from '../../common/DraggableToolbar/Toolbar';
import { useSelectedProject } from '../ProjectContext';

export const DownloadPyagrumModel = () => {
	const project = useSelectedProject();
	const [isDownloading, setIsDownloading] = useState(false);

	const downloadModel = async () => {
		setIsDownloading(true);
		try {
			const response = await apiClient.get<Record<string, unknown>>(
				`/solvers/project/${project.id}/export`,
			);
			const blob = new Blob([JSON.stringify(response.data, null, 2)], {
				type: 'application/json',
			});
			const url = URL.createObjectURL(blob);
			const link = document.createElement('a');
			link.href = url;
			link.download = `${project.name.replace(/ /g, '_')}_pyagrum_model.json`;
			link.click();
			URL.revokeObjectURL(url);
		} catch {
			showErrorToast('Failed to export pyAgrum model');
		} finally {
			setIsDownloading(false);
		}
	};

	return (
		<ToolbarButton
			icon
			tooltip='Download pyAgrum model'
			disabled={isDownloading}
			onClick={downloadModel}
		>
			<Icon data={download} size='md' />
		</ToolbarButton>
	);
};
