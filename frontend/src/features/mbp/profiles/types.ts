import type { ParameterDefinitions, ParameterGroups } from "../parameters";
import type { MbpDeviceData } from "../types";

/**
 * Everything that differs between controller models behind an mbp gateway. Registers and MQTT
 * topics are the same on every model; what a register means, how it is scaled and which
 * parameters exist is described here. To support a new model, add a profile next to the others
 * and register it in profiles/index.ts.
 */
export interface MbpProfile {
	/** devices.device_type_id of devices with this controller (the parameter log has no live model). */
	deviceTypeId: string;

	/** Raw → real scaling of the registers sent raw (real = raw / divisor). */
	scaling: {
		/** Fixed divisor per register. */
		fixed: Record<number, number>;
		/** Extra divisor applied only at precision 1; these registers can't be scaled until the precision is known. */
		atPrecision1?: Record<number, 2 | 10>;
	};

	parameters: {
		en: ParameterDefinitions;
		cs: ParameterDefinitions;
		/**
		 * true: limits in the JSON are real units (°C) and the register scaling is applied in the UI;
		 * false: the JSON already holds the raw limits and multipliers.
		 */
		inRealUnits: boolean;
		/** Tabs of the parameters page. */
		groups: ParameterGroups;
	};

	/** Bits of register 128 (status 1) and 129 (load output) shown in the extended device states. */
	statusBits: { reg_128: number[]; reg_129: number[] };

	/**
	 * Translation key with labels of status bits that mean something else on this model
	 * (e.g. "mbp.deviceStates.bitsMidea"); other bits use mbp.deviceStates.bits.
	 */
	statusBitLabelOverrides?: string;

	/** The unit is blocked by the high-price tariff signal (SG / HDO). */
	isHighPriceBlocked: (data: MbpDeviceData) => boolean;

	/** The outdoor unit is defrosting. */
	isDefrosting: (data: MbpDeviceData) => boolean;
}
