import { Select } from '@equinor/eds-core-react/next';
import { useTreeViewsPrototypeSettings } from '../usePrototypeSettings';
import { NodeLayout } from './TreeParts';

export const segmentGroupClass =
	'gap-0 rounded-sm border border-(--eds-color-border-subtle) bg-(--eds-color-bg-input) px-1 py-[3px] [&>.eds-tooltip-anchor]:flex';
export const segmentClass =
	'h-7! min-h-7! px-2! text-sm! data-[active=true]:bg-(--eds-color-bg-fill-muted-active)!';

const layouts: { value: NodeLayout; label: string }[] = [
	{ value: 'beside', label: 'Name beside' },
	{ value: 'above', label: 'Name above' },
	{ value: 'fan', label: 'Name over fan' },
];

/** Node style, shared by the tree views, so people can try which reads best for them. */
export const NodeLayoutSelect = () => {
	const { nodeLayout, update } = useTreeViewsPrototypeSettings();
	return (
		<Select
			aria-label='Node style'
			title='Node style: where the node name goes'
			className='w-40'
			options={layouts}
			getOptionLabel={(option: (typeof layouts)[number]) => option.label}
			getOptionValue={(option: (typeof layouts)[number]) => option.value}
			value={nodeLayout}
			onChange={event => update({ node: event.target.value })}
		/>
	);
};
