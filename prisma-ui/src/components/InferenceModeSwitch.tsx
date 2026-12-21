import { Switch } from '@equinor/eds-core-react/next';
import { isInferenceModeSelectionAvailable, useInferenceMode } from '../hooks/useInferenceMode';

export const InferenceModeSwitch = () => {
	const { enforceNoForgetting, setEnforceNoForgetting } = useInferenceMode();
	if (!isInferenceModeSelectionAvailable()) return null;

	return (
		<div className='flex items-center gap-2 text-sm'>
			<span className={!enforceNoForgetting ? 'font-semibold' : undefined}>LIMID</span>
			<Switch
				label='Inference method'
				aria-label='Inference method'
				className='[&>label]:sr-only'
				checked={enforceNoForgetting}
				onChange={() => setEnforceNoForgetting(current => !current)}
			/>
			<span className={enforceNoForgetting ? 'font-semibold' : undefined}>
				Influence Diagram
			</span>
		</div>
	);
};
