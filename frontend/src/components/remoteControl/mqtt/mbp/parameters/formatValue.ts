import type { Parameter } from "@/features/mbp/parameters";

/** Decimal places for a float parameter, from its input step. */
export const getDecimals = (param: Parameter): number => {
	const step = "increment_value" in param && param.increment_value ? param.increment_value : 0.1;
	return step < 0.1 ? 2 : step < 1 ? 1 : 0;
};

/** A raw value as shown to the user: option label, scaled number with unit, or hex for a bitfield. */
export const formatDisplayValue = (param: Parameter, value: number | null) => {
	if (value === null) return "—";

	if (param.type === "options" || param.type === "switch") {
		return param.options[value.toString()] || value;
	} else if (param.type === "float" && param.multiplied) {
		const floatValue = value / param.multiplied;
		return `${floatValue.toFixed(getDecimals(param))} ${param.unit || ""}`;
	} else if (param.type === "bitfield") {
		return `0x${value.toString(16).toUpperCase().padStart(2, "0")}`;
	} else if (param.type === "int" || param.type === "float") {
		return `${value} ${param.unit || ""}`;
	}

	return value.toString();
};
