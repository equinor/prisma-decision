import { Icon } from '@equinor/eds-core-react';
import { build_wrench, flag, star_outlined } from '@equinor/eds-icons';
import { ObjectiveType, objectiveTypeLabel } from '../../../../utils/objectiveHierarchy';
import { cn } from '../../../../utils/cn';

const icons = { Strategic: flag, Fundamental: star_outlined, Mean: build_wrench };

export const ObjectiveTypeIcon = ({
	type,
	className,
}: {
	type: ObjectiveType;
	className?: string;
}) => (
	<span
		className={cn(
			'flex size-6 shrink-0 items-center justify-center rounded-sm border',
			type === 'Fundamental'
				? 'border-(--eds-color-border-accent-medium) bg-(--eds-color-bg-accent-canvas) text-(--eds-color-text-strong)'
				: 'border-(--eds-color-border-neutral-medium) bg-(--eds-color-bg-neutral-canvas) text-(--eds-color-text-subtle)',
			className,
		)}
		title={objectiveTypeLabel(type)}
	>
		<Icon data={icons[type]} size={16} />
	</span>
);
