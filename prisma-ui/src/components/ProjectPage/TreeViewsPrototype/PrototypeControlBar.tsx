import {
	Toolbar,
	ToolbarSeparator,
	ToolbarToolButton,
	ToolbarToolGroup,
} from '../../common/DraggableToolbar/Toolbar';
import { TreeView, useTreeViewsPrototypeSettings } from './usePrototypeSettings';

const segment =
	'h-7! min-h-7! px-2! text-sm! data-[active=true]:bg-(--eds-color-bg-fill-muted-active)!';
const group =
	'gap-0 rounded-sm border border-(--eds-color-border-subtle) bg-(--eds-color-bg-input) px-1 py-[3px] [&>.eds-tooltip-anchor]:flex';

/** DEV-only switcher for the tree views prototype. Not part of the design. */
export const PrototypeControlBar = ({ view }: { view: TreeView }) => {
	const { variant, reading, update } = useTreeViewsPrototypeSettings();
	const compact = variant === 'prototype' && view === 'compact';

	return (
		<Toolbar
			aria-label='Prototype controls'
			className='nodrag nopan nowheel absolute bottom-3 left-3 z-30 max-w-[calc(100%-24px)] flex-wrap gap-2'
		>
			<span className='text-xs text-(--eds-text-tertiary)'>DEV</span>
			<ToolbarToolGroup aria-label='Tree views variant' className={group}>
				<ToolbarToolButton
					tone='neutral'
					tooltip='Today’s tree view'
					selected={variant === 'current'}
					onClick={() => update({ variant: 'current' })}
					className={segment}
				>
					Current
				</ToolbarToolButton>
				<ToolbarToolButton
					tone='neutral'
					tooltip='Tree views prototype'
					selected={variant === 'prototype'}
					onClick={() => update({ variant: 'prototype' })}
					className={segment}
				>
					Prototype
				</ToolbarToolButton>
			</ToolbarToolGroup>
			{compact && (
				<>
					<ToolbarSeparator />
					<ToolbarToolGroup aria-label='Compact reading' className={group}>
						<ToolbarToolButton
							tone='neutral'
							tooltip='One line; every option/outcome drawn as leading to the same next node'
							selected={reading === 'A1'}
							onClick={() => update({ reading: 'A1' })}
							className={segment}
						>
							A1
						</ToolbarToolButton>
						<ToolbarToolButton
							tone='neutral'
							tooltip='Splits by itself where options/outcomes lead to different nodes'
							selected={reading === 'A2'}
							onClick={() => update({ reading: 'A2' })}
							className={segment}
						>
							A2
						</ToolbarToolButton>
					</ToolbarToolGroup>
				</>
			)}
		</Toolbar>
	);
};
