export const fitNodeNames = (container: HTMLElement) => {
	const names = [...container.querySelectorAll<HTMLElement>('[data-beside-name]')];
	names.forEach(name => (name.style.maxWidth = ''));

	// The inline span measures the widest wrapped line, independent of canvas zoom.
	// Allow for offsetWidth rounding down so tightening the box never adds a line.
	const widths = names.map(name => {
		const width = name.querySelector('span')!.offsetWidth + 1;
		return width < name.offsetWidth ? `${width}px` : '';
	});
	names.forEach((name, index) => (name.style.maxWidth = widths[index]));
};
