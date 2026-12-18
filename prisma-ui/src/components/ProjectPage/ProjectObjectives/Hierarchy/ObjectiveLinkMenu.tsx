import { Menu } from '@equinor/eds-core-react';
import { useAtom } from 'jotai';
import { useSelectedProjectObjectives } from '../../../../hooks/useSelectedProjectObjectives';
import { getAvailableLinkTargets, linkDirectionLabel } from '../../../../utils/objectiveHierarchy';
import { linkMenuAtom } from './hierarchyAtoms';
import { ObjectiveTypeIcon } from './ObjectiveTypeIcon';
import { useObjectiveLinking } from './useObjectiveLinking';

export const ObjectiveLinkMenu = () => {
	const [linkMenu, setLinkMenu] = useAtom(linkMenuAtom);
	const { selectedObjectives } = useSelectedProjectObjectives();
	const { link, edges } = useObjectiveLinking();
	const objective = selectedObjectives.find(item => item.id === linkMenu?.objectiveId);
	if (!linkMenu || !objective) return null;

	const title = linkDirectionLabel(linkMenu.direction);
	const targets = getAvailableLinkTargets(
		objective,
		linkMenu.direction,
		selectedObjectives,
		edges,
	);

	return (
		<Menu
			open
			anchorEl={linkMenu.anchor}
			placement='bottom-start'
			onClose={() => setLinkMenu(null)}
			aria-label={title}
			className='nodrag nopan nowheel bg-background-default! w-72! [&>div]:p-0!'
		>
			<h5 className='text-text-tertiary px-4 py-1 text-[10px] leading-3 font-medium tracking-[1.1px] uppercase'>
				{title}
			</h5>
			{targets.length === 0 ? (
				<p className='text-text-tertiary px-4 py-3 text-sm'>No available objectives</p>
			) : (
				targets.map(target => (
					<Menu.Item
						key={target.id}
						className='hover:bg-primary-hover-alt! flex! h-11! items-center gap-2 px-4! [&>div]:flex! [&>div]:min-w-0 [&>div]:items-center [&>div]:gap-2'
						onClick={() => {
							link(objective, target);
							setLinkMenu(null);
						}}
					>
						<ObjectiveTypeIcon type={target.type} />
						<span className='truncate'>{target.name}</span>
					</Menu.Item>
				))
			)}
		</Menu>
	);
};
