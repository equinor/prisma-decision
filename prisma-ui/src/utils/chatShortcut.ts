import { z } from 'zod';
import type { ChatSection } from './chatPageContext';

// A button under the chat; `extras` are checkboxes whose messages are added to the message.
export const chatShortcutSchema = z.object({
	label: z.string().min(1),
	message: z.string().min(1),
	extras: z.array(z.object({ label: z.string().min(1), message: z.string().min(1) })).default([]),
});

// Offered under the chat on the page of the section it suggests items for.
export const suggestShortcuts: Partial<Record<ChatSection, z.infer<typeof chatShortcutSchema>>> = {
	stakeholders: {
		label: 'Suggest stakeholders',
		message:
			'Suggest stakeholders that are relevant to this decision and not yet in the project.',
		extras: [],
	},
	objectives: {
		label: 'Suggest objectives',
		message:
			'Suggest objectives that are relevant to this decision and not yet in the project.',
		extras: [],
	},
	issues: {
		label: 'Suggest issues',
		message: 'Suggest issues that are relevant to this decision and not yet in the project.',
		extras: [],
	},
};
