import { Icon, Switch } from '@equinor/eds-core-react/next';
import { visibility as visibilityIcon } from '@equinor/eds-icons';
import { ReactNode } from 'react';
import { ToolbarPopoverButton } from '../../../common/DraggableToolbar/Toolbar';
import { VisibilityGroup } from '../model/visibility';

export const VisibilityPopover = <K extends string>({
	groups,
	value,
	onChange,
	note,
}: {
	groups: VisibilityGroup<K>[];
	value: Record<K, boolean>;
	onChange: (key: K, checked: boolean) => void;
	note?: ReactNode;
}) => (
	<ToolbarPopoverButton
		icon
		tooltip='Visibility'
		trigger={<Icon data={visibilityIcon} />}
		contentClassName='w-[min(280px,90vw)]'
	>
		<h2 className='mb-3 text-sm font-medium'>Show in tree</h2>
		<div className='flex flex-col gap-3'>
			{groups.map(group => (
				<fieldset key={group.label} className='flex flex-col gap-1'>
					<legend className='mb-1 text-xs text-(--eds-text-secondary)'>
						{group.label}
					</legend>
					{group.options.map(option => (
						<Switch
							key={option.key}
							label={option.label}
							checked={value[option.key]}
							onChange={event => onChange(option.key, event.target.checked)}
						/>
					))}
				</fieldset>
			))}
		</div>
		{note && <p className='mt-3 text-xs leading-4 text-(--eds-text-secondary)'>{note}</p>}
	</ToolbarPopoverButton>
);
