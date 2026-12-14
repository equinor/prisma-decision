import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ShortcutChoices } from './QuickStart';

const extras = [
	{ label: 'Probabilities', message: 'Also propose the probabilities.' },
	{ label: 'Utility values', message: 'Also propose the utility values.' },
];
const shortcuts = [
	{
		label: 'Build the influence diagram',
		message: 'Build the influence diagram for me.',
		extras,
	},
	{ label: 'Ask me questions first', message: 'Ask me questions first.', extras },
	{ label: 'Skip influence diagram', message: 'done', extras: [] },
];

describe('ShortcutChoices', () => {
	it('sends only the message when nothing is ticked', async () => {
		const onSend = vi.fn();
		render(<ShortcutChoices shortcuts={shortcuts} disabled={false} onSend={onSend} />);
		await userEvent.click(screen.getByRole('button', { name: 'Build the influence diagram' }));
		expect(onSend).toHaveBeenCalledWith('Build the influence diagram for me.');
	});

	it('shows each extra once and appends the ticked ones to the chosen button', async () => {
		const onSend = vi.fn();
		render(<ShortcutChoices shortcuts={shortcuts} disabled={false} onSend={onSend} />);
		expect(screen.getAllByLabelText('Probabilities')).toHaveLength(1);
		await userEvent.click(screen.getByLabelText('Probabilities'));
		await userEvent.click(screen.getByLabelText('Utility values'));
		await userEvent.click(screen.getByRole('button', { name: 'Ask me questions first' }));
		expect(onSend).toHaveBeenCalledWith(
			'Ask me questions first. Also propose the probabilities. Also propose the utility values.',
		);
	});

	it('does not add extras to a button that has none', async () => {
		const onSend = vi.fn();
		render(<ShortcutChoices shortcuts={shortcuts} disabled={false} onSend={onSend} />);
		await userEvent.click(screen.getByLabelText('Probabilities'));
		await userEvent.click(screen.getByRole('button', { name: 'Skip influence diagram' }));
		expect(onSend).toHaveBeenCalledWith('done');
	});
});
