import { useMutation } from '@tanstack/react-query';
import { aiClient } from '../../aiApi';
import { quickStartResponseSchema, type QuickStartResponse } from '../../utils/quickStart';

type QuickStartRequest = {
	state: QuickStartResponse['state'] | null;
	action: 'answer' | 'confirm' | 'undo' | 'update';
	transcribe: boolean;
	message?: string;
	path?: string;
	// `undo` removes these items; `update` changes them or adds undone ones back.
	paths?: string[];
	items?: { path: string; value: unknown }[];
};

export const useSendQuickStartMessage = () =>
	useMutation({
		mutationFn: async ({ transcribe, ...request }: QuickStartRequest) => {
			const response = await aiClient.post<unknown>('/quick-start', request, {
				timeout: 180000,
				headers: { 'X-Transcribe': String(transcribe) },
			});
			return quickStartResponseSchema.parse(response.data);
		},
	});
