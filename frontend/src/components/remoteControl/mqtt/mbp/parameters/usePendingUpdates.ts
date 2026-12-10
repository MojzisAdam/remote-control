import { useCallback, useEffect, useState } from "react";
import type { ParameterDefinitions } from "@/features/mbp/parameters";
import { setBitValue, setRangeValue } from "./bitfield";
import type { GroupedParameters } from "./groupParameters";
import type { ParameterValues, PendingUpdate } from "./types";

/** A write not confirmed by the device data within this time is marked as failed. */
const CONFIRMATION_TIMEOUT_MS = 20000;

/** The item currently showing a pending update's parameter, with its value. */
const findCurrentValue = (groupedParameters: GroupedParameters, update: PendingUpdate): { key: string; value: number | undefined } | null => {
	let found: { key: string; value: number | undefined } | null = null;
	Object.values(groupedParameters).forEach((items) => {
		items.forEach(({ key, param, value }) => {
			const matches = update.parameterKey ? key === update.parameterKey : param.register === update.register;
			if (matches) found = { key, value: value !== null ? value : undefined };
		});
	});
	return found;
};

/**
 * Writes sent to the device and waiting for the device data to confirm them. An update is
 * dropped once the data shows the new value (or another value set elsewhere), and marked as
 * failed after CONFIRMATION_TIMEOUT_MS; a failed one can be retried or cancelled.
 *
 * Bits and ranges of a bitfield register are tracked by their item key (parameterKey), whole
 * registers by register number.
 */
export const usePendingUpdates = (deviceData: ParameterValues, groupedParameters: GroupedParameters, definitions: ParameterDefinitions) => {
	const [pendingUpdates, setPendingUpdates] = useState<PendingUpdate[]>([]);
	const [prevDeviceData, setPrevDeviceData] = useState<ParameterValues>(deviceData);

	// Every time new data arrives: drop confirmed updates, mark timed-out ones as failed
	useEffect(() => {
		const now = Date.now();

		setPendingUpdates((prev) =>
			prev
				.map((update) => {
					const current = findCurrentValue(groupedParameters, update);

					if (update.parameterKey) {
						// Bit or range: confirmed when the item shows the new value
						if (current?.value !== undefined && current.value === update.newValue) {
							return { ...update, remove: true };
						}
					} else {
						if (!current) return update;

						if (current.value !== undefined && current.value === update.newValue) {
							return { ...update, remove: true };
						}

						// The value changed to something else (set from elsewhere): stop waiting
						const prevValue = prevDeviceData[current.key] as number | undefined;
						if (current.value !== undefined && prevValue !== undefined && current.value !== prevValue && current.value !== update.newValue) {
							return { ...update, remove: true };
						}
					}

					if (now - update.timestamp > CONFIRMATION_TIMEOUT_MS && !update.error) {
						return { ...update, error: true };
					}

					return update;
				})
				.filter((update) => !update.remove),
		);

		setPrevDeviceData(deviceData);
	}, [deviceData, prevDeviceData, groupedParameters]);

	const getPendingUpdate = (register: number, parameterKey?: string) =>
		pendingUpdates.find((update) => (parameterKey && update.parameterKey ? update.parameterKey === parameterKey : update.register === register && !update.parameterKey));

	/**
	 * Current value of a bitfield register with still-pending bit/range writes applied on top,
	 * so that changing one bit doesn't overwrite another bit changed moments before.
	 */
	const getEffectiveBitfieldValue = (originalKey: string, register: number): number => {
		const raw = deviceData[originalKey];
		let value = (typeof raw === "string" ? Number(raw) : raw) || 0;
		const bitfieldParam = definitions[originalKey];

		pendingUpdates.forEach((update) => {
			if (update.register !== register || !update.parameterKey || update.error) return;
			if (update.bitNumber !== undefined) {
				value = setBitValue(value, update.bitNumber, update.newValue === 1);
			} else if (update.rangeName && bitfieldParam?.type === "bitfield") {
				const range = bitfieldParam.ranges?.[update.rangeName];
				if (range) value = setRangeValue(value, range.start_bit, range.end_bit, update.newValue);
			}
		});

		return value;
	};

	/** Starts waiting for a write; replaces an earlier update of the same bit/range or register. */
	const addPendingUpdate = (update: Omit<PendingUpdate, "timestamp">) => {
		setPendingUpdates((prev) => [
			...prev.filter((existing) => (update.parameterKey ? existing.parameterKey !== update.parameterKey : existing.register !== update.register)),
			{ ...update, timestamp: Date.now() },
		]);
	};

	/** Waits again for a failed update (after it was sent again). */
	const retryPendingUpdate = (update: PendingUpdate) => {
		setPendingUpdates((prev) =>
			prev.map((existing) => {
				const same = update.parameterKey ? existing.parameterKey === update.parameterKey : existing.register === update.register && !existing.parameterKey;
				return same ? { ...existing, error: false, timestamp: Date.now() } : existing;
			}),
		);
	};

	/** Stops showing a failed update. */
	const cancelPendingUpdate = (update: PendingUpdate) => {
		setPendingUpdates((prev) =>
			prev.filter((existing) =>
				update.parameterKey ? existing.parameterKey !== update.parameterKey : !(existing.register === update.register && !existing.parameterKey),
			),
		);
	};

	/** Puts back updates saved before leaving the page. */
	const restorePendingUpdates = useCallback((updates: PendingUpdate[]) => setPendingUpdates(updates), []);

	return {
		pendingUpdates,
		getPendingUpdate,
		getEffectiveBitfieldValue,
		addPendingUpdate,
		retryPendingUpdate,
		cancelPendingUpdate,
		restorePendingUpdates,
	};
};
