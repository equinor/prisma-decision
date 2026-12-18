import { boundaryLabels, BoundaryType } from '../../../validators';
import { CardLabelMenu } from './CardLabelMenu';

export const BoundaryLabel = ({ boundary, onChange }: BoundaryLabelProps) => {
	return (
		<CardLabelMenu
			title='BOUNDARY'
			label={`Boundary: ${boundaryLabels[boundary]}`}
			value={boundary}
			options={['in', 'on', 'out']}
			getLabel={boundary => boundaryLabels[boundary]}
			onChange={onChange}
			variant={boundary === 'in' ? 'default' : 'outlined'}
			className={
				boundary === 'on'
					? 'border-unassigned-border border border-dashed shadow-none'
					: boundary === 'out'
						? 'outline-none!'
						: undefined
			}
		>
			{boundaryLabels[boundary]}
		</CardLabelMenu>
	);
};

type BoundaryLabelProps = {
	boundary: BoundaryType;
	onChange?: (boundary: BoundaryType) => void;
};
