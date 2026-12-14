import { describe, expect, it } from 'vitest';
import { chatInterviewResponseSchema } from './chatInterview';

const response = {
	status: 'interview',
	reply: 'Which issues depend on each other?',
	stage: 'influence_diagram',
	state: { project_id: '3f2504e0-4f89-41d3-9a0c-0305e82c3301', stage: 'influence_diagram' },
	pending: null,
	can_finish: false,
};

describe('chatInterviewResponseSchema', () => {
	it('has no shortcuts when the response has none', () => {
		expect(chatInterviewResponseSchema.parse(response).shortcuts).toEqual([]);
	});

	it('keeps the shortcuts and their extras', () => {
		const shortcut = {
			label: 'Ask me questions first',
			message: 'Ask me questions first.',
			extras: [{ label: 'Probabilities', message: 'Also propose the probabilities.' }],
		};

		const parsed = chatInterviewResponseSchema.parse({ ...response, shortcuts: [shortcut] });

		expect(parsed.shortcuts).toEqual([shortcut]);
	});
});
