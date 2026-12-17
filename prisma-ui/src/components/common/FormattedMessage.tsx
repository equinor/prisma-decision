import { Popover } from '@equinor/eds-core-react';
import { useState } from 'react';
import Markdown from 'react-markdown';
import { IssueBadge } from './IssueBadge';
import { IssueCardView, type IssueLike } from './SuggestionCards';

const allowedElements = ['p', 'strong', 'em', 'ul', 'ol', 'li', 'a'];
const issueHref = '#issue';

type FormattedMessageProps = {
	text: string;
	issues?: ReadonlyMap<string, IssueLike>;
};

const IssueLink = ({ issue }: { issue: IssueLike }) => {
	const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
	const [open, setOpen] = useState(false);
	return (
		<>
			<button
				ref={setAnchor}
				type='button'
				aria-haspopup='dialog'
				aria-expanded={open}
				onClick={() => setOpen(isOpen => !isOpen)}
				className='mx-0.5 cursor-pointer align-middle'
			>
				<IssueBadge type={issue.type ?? 'Unassigned'}>{issue.name}</IssueBadge>
			</button>
			<Popover
				open={open}
				onClose={() => setOpen(false)}
				anchorEl={anchor}
				placement='bottom-start'
			>
				<Popover.Content className='w-80'>
					<IssueCardView issue={issue} />
				</Popover.Content>
			</Popover>
		</>
	);
};

export const FormattedMessage = ({ text, issues }: FormattedMessageProps) => (
	<div className='flex flex-col gap-3'>
		<Markdown
			allowedElements={allowedElements}
			unwrapDisallowed
			// The list styles are set here, not on the wrapper, so that they do not reach
			// the issue card in the popup, which is inside this element.
			components={{
				ul: ({ children }) => <ul className='list-disc pl-5'>{children}</ul>,
				ol: ({ children }) => <ol className='list-decimal pl-5'>{children}</ol>,
				a: ({ href, children }) => {
					const name = String(children);
					const issue = href === issueHref ? issues?.get(name) : undefined;
					return issue ? <IssueLink issue={issue} /> : children;
				},
			}}
		>
			{text.replace(/\[\[(.+?)\]\]/g, `[$1](${issueHref})`)}
		</Markdown>
	</div>
);
