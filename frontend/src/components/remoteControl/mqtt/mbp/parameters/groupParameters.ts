import type { BitfieldParameter, FloatParameter, IntParameter, ParameterDefinitions, ParameterGroups, SwitchParameter } from "@/features/mbp/parameters";
import { getBitValue, getRangeMaxRaw, getRangeValue } from "./bitfield";
import type { ParameterItem, ParameterValues } from "./types";

export type GroupedParameters = Record<string, ParameterItem[]>;

/**
 * Sorts the device's values into the tabs of `groups`. Values without a definition or without a
 * tab are left out. A bitfield register is split into its bits and ranges; each lands in the tab
 * that lists it by its own key ("0_bit_3"), otherwise in the register's tab. Bits and ranges with
 * `user_access: false` are shown only in extended mode.
 */
export const groupParameters = (values: ParameterValues, definitions: ParameterDefinitions, groups: ParameterGroups, isExtendedMode: boolean): GroupedParameters => {
	const result: GroupedParameters = {};

	const add = (groupName: string, item: ParameterItem) => {
		(result[groupName] ??= []).push(item);
	};

	/** Tab listing this exact entry key, if any. */
	const findGroupOfKey = (entryKey: string) => Object.entries(groups).find(([, entries]) => entries.some((entry) => typeof entry === "string" && entry === entryKey))?.[0];

	Object.entries(values).forEach(([key, value]) => {
		if (!(key in definitions)) return;
		const param = definitions[key];

		const groupName = Object.entries(groups).find(([, entries]) =>
			entries.some((entry) => (typeof entry === "number" && entry === param.register) || (typeof entry === "string" && entry === key)),
		)?.[0];
		if (!groupName) return;

		const numericValue = typeof value === "string" ? Number(value) : value;

		if (param.type !== "bitfield") {
			if (value !== undefined) {
				add(groupName, { key, param, value: numericValue ?? null });
			}
			return;
		}

		const parent = { originalParam: param, originalKey: key, originalValue: numericValue };
		addBits(param, numericValue || 0, isExtendedMode, (subKey, item) => add(findGroupOfKey(subKey) ?? groupName, { ...item, ...parent }));
		addRanges(param, numericValue || 0, isExtendedMode, (subKey, item) => add(findGroupOfKey(subKey) ?? groupName, { ...item, ...parent }));
	});

	return result;
};

type AddItem = (subKey: string, item: ParameterItem) => void;

/** Each bit becomes a switch. */
const addBits = (param: BitfieldParameter, registerValue: number, isExtendedMode: boolean, add: AddItem) => {
	Object.entries(param.bits ?? {}).forEach(([bitNumber, bitConfig]) => {
		if (!isExtendedMode && bitConfig.user_access === false) return;
		const bitNum = parseInt(bitNumber);
		const subKey = `${param.register}_bit_${bitNumber}`;

		add(subKey, {
			key: subKey,
			param: { ...param, type: "switch", description: bitConfig.description, options: bitConfig.options } as SwitchParameter,
			value: getBitValue(registerValue, bitNum) ? 1 : 0,
			bitNumber: bitNum,
		});
	});
};

/** Each range becomes an int, or a float if it is scaled (raw = real * multiplied). */
const addRanges = (param: BitfieldParameter, registerValue: number, isExtendedMode: boolean, add: AddItem) => {
	Object.entries(param.ranges ?? {}).forEach(([rangeName, rangeConfig]) => {
		if (!isExtendedMode && rangeConfig.user_access === false) return;
		const subKey = `${param.register}_range_${rangeName}`;

		const multiplier = rangeConfig.multiplied ?? 1;
		const bounds = {
			description: rangeConfig.description,
			min_value: rangeConfig.min_value || 0,
			max_value: rangeConfig.max_value || getRangeMaxRaw(rangeConfig.start_bit, rangeConfig.end_bit) / multiplier,
			unit: rangeConfig.unit,
		};

		add(subKey, {
			key: subKey,
			param:
				multiplier !== 1
					? ({ ...param, ...bounds, type: "float", multiplied: multiplier, increment_value: 1 / multiplier } as FloatParameter)
					: ({ ...param, ...bounds, type: "int" } as IntParameter),
			value: getRangeValue(registerValue, rangeConfig.start_bit, rangeConfig.end_bit),
			rangeName,
			rangeConfig,
		});
	});
};
