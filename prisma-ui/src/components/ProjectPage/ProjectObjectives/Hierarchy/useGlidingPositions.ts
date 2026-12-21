import { XYPosition } from '@xyflow/react';
import { useLayoutEffect, useRef, useState } from 'react';

const durationMs = 220;
const ease = (progress: number) => 1 - (1 - progress) ** 3;

export type PositionedCard = { id: string; position: XYPosition };

/** Animates cards to new positions so they glide instead of jumping. */
export const useGlidingPositions = (targets: PositionedCard[]) => {
	const [cards, setCards] = useState(targets);
	const currentRef = useRef(targets);
	const destination = useRef(targets);
	const frame = useRef(0);

	const display = (next: PositionedCard[]) => {
		currentRef.current = next;
		setCards(next);
	};

	const placeCard = (dropped: PositionedCard) => {
		cancelAnimationFrame(frame.current);
		display(currentRef.current.map(card => (card.id === dropped.id ? dropped : card)));
	};

	const glide = () => {
		cancelAnimationFrame(frame.current);
		const previous = Object.fromEntries(
			currentRef.current.map(card => [card.id, card.position]),
		);
		const moves = destination.current.map(target => {
			const from = previous[target.id];
			if (from?.x === target.position.x && from.y === target.position.y)
				return { card: target };
			return { card: target, from };
		});
		if (!moves.some(move => move.from)) {
			display(destination.current);
			return;
		}
		const start = performance.now();
		const tick = (now: number) => {
			const progress = ease(Math.min((now - start) / durationMs, 1));
			const next = moves.map(({ card, from }) => {
				if (!from) return card;
				const { id, position } = card;
				return {
					id,
					position: {
						x: from.x + (position.x - from.x) * progress,
						y: from.y + (position.y - from.y) * progress,
					},
				};
			});
			display(next);
			if (progress < 1) frame.current = requestAnimationFrame(tick);
		};
		tick(start);
	};

	useLayoutEffect(() => {
		const previous = destination.current;
		if (previous === targets) return;
		const unchanged =
			previous.length === targets.length &&
			targets.every(({ id, position }, index) => {
				const card = previous[index];
				return (
					card.id === id &&
					card.position.x === position.x &&
					card.position.y === position.y
				);
			});
		if (unchanged) return;
		destination.current = targets;
		glide();
	}, [targets]);

	useLayoutEffect(() => () => cancelAnimationFrame(frame.current), []);

	return { cards, placeCard, glide };
};
