import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createStore, Provider } from 'jotai';
import { expect, test } from 'vitest';
import {
	enforceNoForgettingAtom,
	isInferenceModeSelectionAvailable,
} from '../hooks/useInferenceMode';
import { InferenceModeSwitch } from './InferenceModeSwitch';

test.each(['production', 'public'])('is unavailable in %s mode', mode => {
	expect(isInferenceModeSelectionAvailable(mode)).toBe(false);
});

test('switches between LIMID and Influence Diagram inference', async () => {
	const store = createStore();
	store.set(enforceNoForgettingAtom, false);
	const user = userEvent.setup();

	render(
		<Provider store={store}>
			<InferenceModeSwitch />
		</Provider>,
	);

	const modeSwitch = screen.getByRole('switch', { name: 'Inference method' });
	expect(modeSwitch).not.toBeChecked();
	expect(screen.getByText('LIMID')).toHaveClass('font-semibold');

	await user.click(modeSwitch);

	expect(modeSwitch).toBeChecked();
	expect(store.get(enforceNoForgettingAtom)).toBe(true);
	expect(screen.getByText('Influence Diagram')).toHaveClass('font-semibold');
});
