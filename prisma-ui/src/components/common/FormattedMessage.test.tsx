import userEvent from '@testing-library/user-event';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { FormattedMessage } from './FormattedMessage';

describe('FormattedMessage', () => {
	it('renders the supported formatting', () => {
		render(
			<FormattedMessage
				text={
					'You are **two steps** away, per *the study*.\n\n1. Add probabilities\n2. Add utilities\n\n- Gas price\n- Oil price'
				}
			/>,
		);

		expect(screen.getByText('two steps').tagName).toBe('STRONG');
		expect(screen.getByText('the study').tagName).toBe('EM');
		expect(screen.getAllByRole('list')).toHaveLength(2);
		expect(screen.getAllByRole('listitem')).toHaveLength(4);
	});

	it('shows an issue name as a badge with its type, and plain text when the issue is unknown', () => {
		render(
			<FormattedMessage
				text='Add probabilities to [[Gas price]] and [[Unknown issue]].'
				issues={
					new Map([['Gas price', { name: 'Gas price', type: 'Uncertainty' as const }]])
				}
			/>,
		);

		expect(screen.getByTitle('Uncertainty')).toHaveTextContent('Gas price');
		expect(screen.queryByText(/\[\[/)).toBeNull();
		expect(screen.getByText(/Unknown issue/)).toBeInTheDocument();
	});

	it('opens the card of a complete issue with its states when its badge is clicked', async () => {
		const issue = {
			name: 'Gas price',
			type: 'Uncertainty' as const,
			boundary: 'in' as const,
			description: 'Price in 2030',
			decision: null,
			uncertainty: {
				is_key: true,
				outcomes: [
					{ name: 'High', utility: 0 },
					{ name: 'Low', utility: 0 },
				],
			},
		};
		render(
			<FormattedMessage
				text='Add probabilities to [[Gas price]].'
				issues={new Map([['Gas price', issue]])}
			/>,
		);

		await userEvent.click(screen.getByRole('button', { name: /Gas price/ }));

		expect(await screen.findByText('Price in 2030')).toBeInTheDocument();
		expect(screen.getByText('High: utility 0')).toBeInTheDocument();
		expect(screen.getByText('Low: utility 0')).toBeInTheDocument();
	});

	it('opens an unfinished issue with only the details known so far', async () => {
		const name = 'Should I test the car before buying it?';
		render(
			<FormattedMessage
				text={`I named this issue [[${name}]].`}
				issues={new Map([[name, { name, type: 'Decision' as const, boundary: null }]])}
			/>,
		);

		await userEvent.click(screen.getByRole('button', { name: new RegExp(name.slice(0, 20)) }));

		expect(await screen.findByText('Decision')).toBeInTheDocument();
		expect(screen.queryByText(/^(In|On|Out)$/)).not.toBeInTheDocument();
	});

	it('does not render headings, links, code or html', () => {
		const { container } = render(
			<FormattedMessage
				text={'# Heading\n\n[link](https://example.com) and `code` <b>raw</b>'}
			/>,
		);

		expect(container.querySelector('h1, a, code, b')).toBeNull();
		expect(container).toHaveTextContent('Heading');
		expect(container).toHaveTextContent('link and code');
	});
});
