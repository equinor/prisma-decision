const formatter = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });

export const formatValueOfInformation = (value: number) => formatter.format(value);
