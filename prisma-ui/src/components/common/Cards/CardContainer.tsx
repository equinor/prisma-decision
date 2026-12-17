import React from 'react';
import { cn } from '../../../utils/cn';

export const CardContainer = ({ className, expandWidth, ...props }: CardContainerProps) => {
	return (
		<div
			className={cn(
				'bg-background-default border-border-default relative flex w-full min-w-60.25 cursor-grab flex-col gap-2 rounded-sm border px-2 py-1',
				{ 'w-auto': expandWidth },
				className,
			)}
			{...props}
		/>
	);
};

type CardContainerProps = {
	children: React.ReactNode;
	expandWidth?: boolean;
} & React.ComponentProps<'div'>;
