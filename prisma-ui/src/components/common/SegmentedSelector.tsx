import { Radio, RadioGroup, RadioProvider } from '@ariakit/react';
import { Button, Tooltip } from '@equinor/eds-core-react/next';
import { ChangeEventHandler, FocusEventHandler, ReactNode, Ref, useId } from 'react';

export const SegmentedSelector = <Value extends string>({
	label,
	name,
	value,
	options,
	onChange,
	onBlur,
	ref,
	description,
	compact = false,
	iconOnly = false,
}: SegmentedSelectorProps<Value>) => {
	const descriptionId = useId();

	return (
		<RadioProvider value={value}>
			<RadioGroup
				render={<fieldset />}
				className='w-full min-w-0'
				aria-describedby={description ? descriptionId : undefined}
			>
				<legend
					className={
						compact
							? 'sr-only'
							: 'mb-2 pt-0.5 font-(family-name:--eds-font-family-ui) text-sm font-normal text-(--eds-color-text-strong) tabular-nums [text-box:trim-both_cap_alphabetic]'
					}
				>
					{label}
				</legend>
				<div className='relative flex flex-wrap rounded-sm bg-(--eds-color-bg-input) after:pointer-events-none after:absolute after:inset-0 after:rounded-sm after:border after:border-(--eds-color-border-subtle) [&>.eds-tooltip-anchor]:flex [&>.eds-tooltip-anchor]:min-w-max [&>.eds-tooltip-anchor]:flex-1'>
					{options.map(option => (
						<Tooltip key={option.value} title={option.tooltip}>
							<Radio
								render={props => (
									<Button
										asChild
										variant='ghost'
										icon={iconOnly}
										className='has-focus-visible:outline-primary-resting relative min-h-9 min-w-max flex-1 has-checked:bg-(--eds-color-bg-accent-fill-muted-default) has-focus-visible:z-1 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-disabled:cursor-default has-disabled:opacity-50'
									>
										<label>
											<input {...props} className='sr-only' />
											{option.label}
										</label>
									</Button>
								)}
								name={name}
								value={option.value}
								checked={value === option.value}
								ref={ref}
								onChange={onChange}
								onBlur={onBlur}
							/>
						</Tooltip>
					))}
				</div>
				{description && (
					<p
						id={descriptionId}
						className='text-text-tertiary mt-1 text-xs font-medium tracking-[0.2px]'
					>
						{description}
					</p>
				)}
			</RadioGroup>
		</RadioProvider>
	);
};

type SegmentedSelectorProps<Value extends string> = {
	label: string;
	name: string;
	value: Value;
	options: readonly { value: Value; label: ReactNode; tooltip?: string }[];
	onChange?: ChangeEventHandler<HTMLInputElement>;
	onBlur?: FocusEventHandler<HTMLInputElement>;
	ref?: Ref<HTMLInputElement>;
	description?: string;
	compact?: boolean;
	iconOnly?: boolean;
};
