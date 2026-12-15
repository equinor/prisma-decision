import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SuggestionCards, type SuggestionCard } from './SuggestionCards';

const issue = (name: string, undone = false): SuggestionCard => ({
	key: `issues.issues[${name.toLowerCase()}]`,
	undone,
	kind: 'issue',
	item: {
		name,
		type: 'Decision',
		boundary: 'in',
		description: `About ${name}`,
		decision: { type: 'Focus', options: [{ name: 'Shore', utility: 0 }] },
		uncertainty: null,
	},
});

const renderCards = (cards: SuggestionCard[]) => {
	const handlers = { onChange: vi.fn(), onUndo: vi.fn(), onRedo: vi.fn() };
	render(<SuggestionCards cards={cards} disabled={false} {...handlers} />);
	return handlers;
};

describe('SuggestionCards', () => {
	it('moves between several cards and undoes all of them', async () => {
		const cards = [issue('Power supply'), issue('Wells'), issue('Tax')];
		const { onUndo } = renderCards(cards);

		expect(screen.getByText('Added 3 issues')).toBeInTheDocument();
		expect(screen.getByText('1 of 3')).toBeInTheDocument();
		await userEvent.click(screen.getByRole('button', { name: 'Next' }));
		expect(screen.getByText('2 of 3')).toBeInTheDocument();

		await userEvent.click(screen.getByRole('button', { name: 'Undo all' }));
		expect(onUndo).toHaveBeenCalledWith(cards.map(card => card.key));
	});

	it('shows each kind of item in its own section', () => {
		const stakeholder: SuggestionCard = {
			key: 'stakeholders.stakeholders[buyer]',
			undone: false,
			kind: 'stakeholder',
			item: {
				name: 'Buyer',
				role: 'Decides',
				affecting_the_decision: 0.9,
				affected_by_the_decision: 0.9,
			},
		};
		renderCards([issue('Power supply'), stakeholder, issue('Wells')]);

		expect(
			screen.getAllByRole('region').map(section => section.getAttribute('aria-label')),
		).toEqual(['Added 1 stakeholder', 'Added 2 issues']);
	});

	it('has one Undo and no counter for a single card', async () => {
		const card = issue('Power supply');
		const { onUndo } = renderCards([card]);

		expect(screen.getByText('Added 1 issue')).toBeInTheDocument();
		expect(screen.queryByText('1 of 1')).not.toBeInTheDocument();
		await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
		expect(onUndo).toHaveBeenCalledWith([card.key]);
	});

	it('offers Redo for an undone card and for an undone batch', async () => {
		const undone = issue('Wells', true);
		const { onRedo } = renderCards([issue('Power supply'), undone]);

		expect(screen.getByText('Added 2 issues, 1 undone')).toBeInTheDocument();
		expect(screen.getByText('Wells removed.')).toBeInTheDocument();
		await userEvent.click(screen.getByRole('button', { name: 'Redo' }));
		expect(onRedo).toHaveBeenCalledWith([undone.key]);
	});

	it('collapses when every card is undone', () => {
		renderCards([issue('Power supply', true), issue('Wells', true)]);

		expect(screen.getByText('Undone. 2 issues removed.')).toBeInTheDocument();
	});

	it('edits the name and the chips in the card', async () => {
		const card = issue('Power supply');
		const { onChange } = renderCards([card]);

		await userEvent.click(screen.getByRole('button', { name: 'Boundary: In' }));
		await userEvent.click(within(screen.getByRole('menu')).getByText('Out'));
		expect(onChange).toHaveBeenCalledWith(card.key, { ...card.item, boundary: 'out' });

		await userEvent.click(screen.getByRole('button', { name: 'Edit name: Power supply' }));
		const name = screen.getByRole('textbox', { name: 'Name' });
		await userEvent.clear(name);
		await userEvent.type(name, 'Power from shore{Enter}');
		expect(onChange).toHaveBeenLastCalledWith(card.key, {
			...card.item,
			name: 'Power from shore',
		});
	});

	it('shows the project information without Undo until there is something to revert', async () => {
		const project: SuggestionCard = {
			key: 'project',
			undone: false,
			undoable: false,
			kind: 'project',
			item: {
				project_name: 'Ormen',
				opportunity_statement: 'Choose a concept.',
				end_date: '2027-03-31',
				public_project: false,
			},
		};
		const { onChange } = renderCards([project]);

		expect(screen.getByText('Project information')).toBeInTheDocument();
		expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument();
		await userEvent.click(screen.getByLabelText('Make project public'));
		expect(onChange).toHaveBeenCalledWith('project', { ...project.item, public_project: true });
	});
});
