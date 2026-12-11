export const formatValue = (value: number) => {
	const rounded = Math.abs(value) >= 100 ? Math.round(value) : Math.round(value * 100) / 100;
	return `${rounded < 0 ? '\u2212' : ''}${Math.abs(rounded).toLocaleString('en-US').replace(/,/g, '\u2009')}`;
};
export const formatProbability = (value: number) => `${Math.round(value * 100) / 100}`;
export const formatCumulative = (value: number) =>
	value > 0 && value < 0.01 ? value.toPrecision(2) : value.toFixed(2);
export const formatCount = (value: number) => value.toLocaleString('en-US').replace(/,/g, '\u2009');

/** One value, or "low–high" where paths differ (judged on the shown, rounded numbers). */
export const formatRange = (
	range: { min: number; max: number },
	format: (value: number) => string = formatValue,
) => {
	const [low, high] = [format(range.min), format(range.max)];
	// Spaced dash, so ranges with negatives stay readable: −32 – −30
	return low === high ? low : `${low}\u202F\u2013\u202F${high}`;
};
