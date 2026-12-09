import {
	Menu as AriakitMenu,
	MenuButton,
	MenuGroup,
	MenuGroupLabel,
	MenuItem as AriakitMenuItem,
	MenuItemProps,
	MenuProps,
	MenuProvider,
	MenuSeparator,
} from '@ariakit/react';
import { Icon, Menu, MenuItem } from '@equinor/eds-core-react/next';
import { chevron_right } from '@equinor/eds-icons';
import { ReactNode } from 'react';
import { cn } from '../../../../utils/cn';

const stopPropagation = (event: React.SyntheticEvent) => event.stopPropagation();

// EDS Menu ships Autocomplete anchor positioning; Ariakit positions it here instead.
// EDS Menu lets className replace its own, so eds-menu is added back.
export const TableMenu = ({ className, ...props }: MenuProps) => (
	<AriakitMenu
		portal
		gutter={4}
		fitViewport
		overflowPadding={8}
		render={<Menu />}
		className={cn(
			'eds-menu nodrag nopan nowheel static z-[1100] max-h-(--popover-available-height) w-max min-w-40 overflow-y-auto shadow-md outline-none',
			className,
		)}
		onClick={stopPropagation}
		onPointerDown={stopPropagation}
		onKeyDown={stopPropagation}
		{...props}
	/>
);

export const TableMenuItem = ({ className, ...props }: MenuItemProps) => (
	<AriakitMenuItem
		render={<MenuItem />}
		className={cn('flex items-center justify-between gap-4 whitespace-nowrap', className)}
		{...props}
	/>
);

export const TableSubmenu = ({ label, children }: { label: ReactNode; children: ReactNode }) => (
	<MenuProvider placement='right-start'>
		<TableMenuItem render={<MenuButton render={<MenuItem />} />}>
			{label}
			<Icon data={chevron_right} size='sm' />
		</TableMenuItem>
		<TableMenu gutter={0} shift={-4}>
			{children}
		</TableMenu>
	</MenuProvider>
);

/** EDS Menu has no group title yet: a group of items under a small secondary label */
export const TableMenuGroup = ({ label, children }: { label: ReactNode; children: ReactNode }) => (
	<MenuGroup>
		<MenuGroupLabel className='px-4 pt-2 pb-1 text-xs text-(--eds-text-secondary)'>
			{label}
		</MenuGroupLabel>
		{children}
	</MenuGroup>
);

export const TableMenuSeparator = () => (
	<MenuSeparator className='my-1 border-0 border-t border-(--eds-border-non-interactive-neutral-muted)' />
);
