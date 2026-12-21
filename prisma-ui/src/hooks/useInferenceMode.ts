import { useAtom } from 'jotai';
import { atomWithStorage } from 'jotai/utils';

export const enforceNoForgettingAtom = atomWithStorage(
	'prisma:enforce-no-forgetting',
	false,
	undefined,
	{ getOnInit: true },
);

export const isInferenceModeSelectionAvailable = (mode = import.meta.env.MODE) =>
	mode !== 'production' && mode !== 'public';

export const useInferenceMode = () => {
	const [storedEnforceNoForgetting, setEnforceNoForgetting] = useAtom(enforceNoForgettingAtom);
	const enforceNoForgetting = isInferenceModeSelectionAvailable()
		? storedEnforceNoForgetting
		: false;
	return { enforceNoForgetting, setEnforceNoForgetting };
};
