import { atom, PrimitiveAtom } from 'jotai';
import { atomFamily } from 'jotai-family';
import { LinkDirection } from '../../../../utils/objectiveHierarchy';

export const hoveredObjectiveIdAtom = atom<string | null>(null);
export const hoveredEdgeIdAtom = atom<string | null>(null);

let clearHoveredEdge: ReturnType<typeof setTimeout> | undefined;
/** Clears the hovered edge after a short delay so the pointer can reach its remove button. */
export const hoverEdgeAtom = atom(null, (_get, set, id: string | null) => {
	clearTimeout(clearHoveredEdge);
	if (id) set(hoveredEdgeIdAtom, id);
	else clearHoveredEdge = setTimeout(() => set(hoveredEdgeIdAtom, null), 150);
});
export const selectedEdgeIdAtom = atomFamily<string, PrimitiveAtom<string | null>>(() =>
	atom<string | null>(null),
);
export const openCardAtom = atom<{ id: string; showContent: boolean; showLinks: boolean } | null>(
	null,
);
export const toggleCardAtom = atom(
	null,
	(get, set, id: string, section: 'showContent' | 'showLinks') => {
		const open = get(openCardAtom);
		const card = open?.id === id ? open : { id, showContent: false, showLinks: false };
		const next = { ...card, [section]: !card[section] };
		set(openCardAtom, next.showContent || next.showLinks ? next : null);
	},
);
export const editingObjectiveIdAtom = atom<string | null>(null);

export type LinkMenuState = {
	objectiveId: string;
	direction: LinkDirection;
	anchor: HTMLElement;
};
export const linkMenuAtom = atom<LinkMenuState | null>(null);
