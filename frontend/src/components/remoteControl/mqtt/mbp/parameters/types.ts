import type { BitfieldRange, Parameter } from "@/features/mbp/parameters";

/** Current raw values keyed "reg_N" (plus "fhi"). */
export interface ParameterValues {
	[key: string]: number | string | undefined;
}

/**
 * One editable entry of a tab. A bitfield register is split into one entry per bit (shown as a
 * switch) and per bit range (shown as a number); those keep the register they belong to in
 * originalParam / originalKey / originalValue.
 */
export interface ParameterItem {
	/** "reg_N" for a whole register, "N_bit_B" for a bit, "N_range_name" for a bit range. */
	key: string;
	param: Parameter;
	/** Raw value (for a bit 0/1, for a range the raw value of the range). */
	value: number | null;
	bitNumber?: number;
	rangeName?: string;
	rangeConfig?: BitfieldRange;
	originalParam?: Parameter;
	/** deviceData key of the parent bitfield register (e.g. "reg_0"). */
	originalKey?: string;
	originalValue?: number | null;
}

/** A write sent to the device and not yet confirmed by the data coming back. */
export interface PendingUpdate {
	register: number;
	oldValue: number | null;
	newValue: number;
	timestamp: number;
	/** No confirmation within the timeout. */
	error?: boolean;
	remove?: boolean;
	// For bits and ranges of a bitfield register
	bitNumber?: number;
	rangeName?: string;
	/** The item key (e.g. "0_bit_3"); set only for bits and ranges. */
	parameterKey?: string;
}
