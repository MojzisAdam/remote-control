import { Device } from "@/api/devices/model";

/**
 * Which protocol / UI / history table a device uses (devices.display_type). What the device is
 * (Daitsu, Midea, …) is devices.device_type_id. The stored values "1"/"2"/"3" never change.
 */
export enum DisplayType {
	/** CIM firmware on a Raspberry Pi (MQTT cim/v1) */
	CIM_RPI = "1",
	/** CIM on an AMiT controller (MQTT /amit_cim) */
	CIM_AMIT = "2",
	/** mbp gateway (Midea-based protocol) on a Raspberry Pi (MQTT mbp/v1), history in device_history_daitsu */
	MBP = "3",
}

export const isCimDisplay = (device: Device): boolean => {
	return device.display_type === DisplayType.CIM_RPI || device.display_type === DisplayType.CIM_AMIT;
};

export const isMbpDisplay = (device: Device): boolean => {
	return device.display_type === DisplayType.MBP;
};

export const getDisplayTypeName = (deviceOrType: Device | string | number): string => {
	let displayType: string;

	if (typeof deviceOrType === "object" && deviceOrType !== null) {
		displayType = deviceOrType.display_type;
	} else {
		displayType = String(deviceOrType);
	}

	switch (displayType) {
		case DisplayType.CIM_RPI:
			return "RPi (CIM)";
		case DisplayType.CIM_AMIT:
			return "AMiT (CIM)";
		case DisplayType.MBP:
			return "RPi (MBP)";
		default:
			return "Unknown";
	}
};

export const getErrorField = (device: Device): string => {
	return isMbpDisplay(device) ? "reg_124" : "chyba";
};

export const getChartDisplayType = (device: Device): "standard" | "mbp" => {
	return isMbpDisplay(device) ? "mbp" : "standard";
};
