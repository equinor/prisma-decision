/**
 * Lets a click anywhere on a branch segment do its action (close, branch off), on top of the
 * button on the line. Mouse only; keyboard users use the button. To be judged in testing.
 */
export const segActionProps = (onAction: () => void) => ({
	'data-action': '',
	onClick: onAction,
});
