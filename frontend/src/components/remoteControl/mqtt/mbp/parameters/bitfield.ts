/** Reading and writing single bits and bit ranges of a register value. */

export const getBitValue = (value: number, bit: number): boolean => {
	return (value & (1 << bit)) !== 0;
};

export const setBitValue = (value: number, bit: number, enable: boolean): number => {
	return enable ? value | (1 << bit) : value & ~(1 << bit);
};

export const getRangeValue = (value: number, startBit: number, endBit: number): number => {
	const mask = (1 << (endBit - startBit + 1)) - 1;
	return (value >> startBit) & mask;
};

export const setRangeValue = (value: number, startBit: number, endBit: number, rangeValue: number): number => {
	const mask = (1 << (endBit - startBit + 1)) - 1;
	const clearedValue = value & ~(mask << startBit);
	return clearedValue | ((rangeValue & mask) << startBit);
};

/** Largest raw value a bit range can hold. */
export const getRangeMaxRaw = (startBit: number, endBit: number): number => (1 << (endBit - startBit + 1)) - 1;
