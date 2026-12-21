import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { useGlidingPositions } from './useGlidingPositions';

afterEach(() => {
	vi.useRealTimers();
});

test('a same-column drop glides back from the release position', () => {
	vi.useFakeTimers();
	const targets = [{ id: 'a', position: { x: 0, y: 0 } }];
	const dragged = { id: 'a', position: { x: 100, y: 0 } };
	const { result } = renderHook(() => useGlidingPositions(targets));
	act(() => {
		result.current.placeCard(dragged);
		result.current.glide();
	});
	expect(result.current.cards).toEqual([dragged]);
	act(() => {
		vi.advanceTimersByTime(100);
	});
	expect(result.current.cards[0].position.x).toBeGreaterThan(0);
	expect(result.current.cards[0].position.x).toBeLessThan(100);
	act(() => {
		vi.advanceTimersByTime(150);
	});
	expect(result.current.cards).toEqual(targets);
});
