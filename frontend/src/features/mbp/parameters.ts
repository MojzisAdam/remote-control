/**
 * Parameter definitions of mbp controllers – the shape of src/jsons/parameters_<model>[_cz].json,
 * keyed "reg_N" – and how a model's definitions are prepared for the current precision.
 */
import { getRegisterDivisor, MbpFormat } from "./protocol";
import { getMbpProfile } from "./profiles";

export interface ParameterOption {
	[key: string]: string;
}

// `user_access: false` on a bit/range hides it outside extended mode (default: visible)
export interface BitfieldBit {
	description: string;
	options: ParameterOption;
	user_access?: boolean;
}

export interface BitfieldRange {
	description: string;
	start_bit: number;
	end_bit: number;
	min_value?: number;
	max_value?: number;
	unit?: string;
	user_access?: boolean;
	/** raw = real * multiplied (min/max are real values) */
	multiplied?: number;
}

interface BaseParameter {
	register: number;
	default_value: number;
	/** Shown outside extended mode, i.e. to users without the edit-all-parameters permission. */
	user_access: boolean;
	description: string;
	type: string;
}

export interface IntParameter extends BaseParameter {
	type: "int";
	min_value: number;
	max_value: number;
	increment_value?: number;
	unit?: string;
}

export interface FloatParameter extends BaseParameter {
	type: "float";
	min_value: number;
	max_value: number;
	increment_value?: number;
	/** raw = real * multiplied (min/max are real values) */
	multiplied?: number;
	unit?: string;
}

export interface OptionsParameter extends BaseParameter {
	type: "options";
	options: ParameterOption;
}

export interface SwitchParameter extends BaseParameter {
	type: "switch";
	options: ParameterOption;
}

export interface BitfieldParameter extends BaseParameter {
	type: "bitfield";
	bits?: { [bitNumber: string]: BitfieldBit };
	ranges?: { [rangeName: string]: BitfieldRange };
}

export type Parameter = IntParameter | FloatParameter | OptionsParameter | SwitchParameter | BitfieldParameter;

/** Parameters keyed "reg_N". */
export type ParameterDefinitions = Record<string, Parameter>;

/**
 * Tabs of the parameters page: tab name → its entries, each a register number, a bitfield bit
 * ("0_bit_3"), a bitfield range ("5_range_name") or another data key ("fhi"). Tabs are shown in
 * this order; a tab with no entry in the device's data is hidden.
 */
export type ParameterGroups = Record<string, (number | string)[]>;

/**
 * Definitions written in real units (°C) get the register's scaling here: such parameters become
 * float with multiplied = divisor and an input step of 1 / divisor (0.1 °C / 0.5 °C at precision 1).
 * Parameters whose scaling is not known yet (precision not read) are left out.
 */
const applyRegisterScaling = (definitions: ParameterDefinitions, format: MbpFormat): ParameterDefinitions => {
	const result: ParameterDefinitions = {};
	for (const [key, param] of Object.entries(definitions)) {
		if (typeof param.register !== "number") {
			result[key] = param;
			continue;
		}
		const divisor = getRegisterDivisor(format, param.register);
		if (divisor === null) continue;
		if (divisor === 1) {
			result[key] = param;
		} else if (param.type === "int" || param.type === "float") {
			result[key] = { ...param, type: "float", multiplied: divisor, increment_value: 1 / divisor };
		} else if (param.type === "bitfield" && param.ranges) {
			// packed registers: the divisor applies to each byte
			const ranges = Object.fromEntries(Object.entries(param.ranges).map(([name, range]) => [name, { ...range, multiplied: divisor }]));
			result[key] = { ...param, ranges };
		} else {
			result[key] = param;
		}
	}
	return result;
};

/** Parameter definitions of the connected model, in the UI language, ready for its precision. */
export const getParameterDefinitions = (format: MbpFormat, czech: boolean): ParameterDefinitions => {
	const { parameters } = getMbpProfile(format.model);
	const definitions = czech ? parameters.cs : parameters.en;
	return parameters.inRealUnits ? applyRegisterScaling(definitions, format) : definitions;
};
