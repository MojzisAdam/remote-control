/**
 * Heat pump gateways ("mbp" – Midea-based protocol, display type 3), MQTT mbp/v1/{device_id}/...
 * Contract: DaitsuMQTT repo, docs/mqtt_contract.md.
 *
 * The connected controller is named in every payload's "model" field (MbpModel). Writable
 * registers in data/remote and data/parameters arrive RAW and are written back RAW; read-only
 * sensor values arrive in real units. How a raw value is scaled is part of the model's profile
 * (profiles/) and, on some models, depends on the temperature precision sent as "precision".
 */
import { getMbpProfile } from "./profiles";

export const getMbpTopicRoot = (deviceId: string): string => `mbp/v1/${deviceId}`;

export type MbpModel = "daitsu_space2" | "midea_r290" | "unset";

/** Every model that has a profile, i.e. all but "unset". */
export type MbpControllerModel = Exclude<MbpModel, "unset">;

export interface MbpFormat {
	model?: MbpModel;
	/** 0 = 1 °C, 1 = 0.1 °C (Midea reg 189 BIT8); always 0 on Daitsu; null = not read yet. */
	precision?: number | null;
}

/** Model not chosen yet in the gateway's setup page – only data/status is published. */
export const isModelUnset = (format: MbpFormat): boolean => format.model === "unset";

/** Two 8-bit values: zone 1 in the low byte, zone 2 in the high byte (divisor applies to each byte). */
const PACKED = new Set([2, 6, 201, 202, 203, 204, 270, 273, 277, 278]);

/**
 * Divisor raw → real for a register (real = raw / divisor, input step = 1 / divisor).
 * Null if it depends on a precision that is not known yet – such a value must neither be
 * shown nor written.
 */
export const getRegisterDivisor = (format: MbpFormat, register: number): number | null => {
	const { scaling } = getMbpProfile(format.model);

	let divisor = scaling.fixed[register] ?? 1;
	const precisionDivisor = scaling.atPrecision1?.[register];
	if (precisionDivisor) {
		if (format.precision !== 0 && format.precision !== 1) return null;
		if (format.precision === 1) divisor *= precisionDivisor;
	}
	return divisor;
};

/**
 * Real value of a raw register; for packed registers pass the zone (1 = low byte, 2 = high byte).
 * Undefined if the value or its scaling is unknown.
 */
export const toReal = (format: MbpFormat, register: number, raw: number | undefined, zone?: 1 | 2): number | undefined => {
	if (raw === undefined || raw === null) return undefined;
	const divisor = getRegisterDivisor(format, register);
	if (divisor === null) return undefined;

	let value = raw;
	if (zone !== undefined && PACKED.has(register)) {
		value = zone === 1 ? raw & 0xff : (raw >> 8) & 0xff;
	}
	return value / divisor;
};
