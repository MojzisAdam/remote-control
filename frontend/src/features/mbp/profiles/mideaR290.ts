import parametersEN from "@/jsons/parameters_midea_r290.json";
import parametersCZ from "@/jsons/parameters_midea_r290_cz.json";
import { getBit } from "@/utils/utils";
import type { ParameterDefinitions } from "../parameters";
import type { MbpProfile } from "./types";

/**
 * Midea Nature R290. Its raw temperatures scale with the temperature precision (reg 189 BIT8,
 * sent as "precision": 0 = 1 °C, 1 = 0.1 °C).
 *
 * The scaling comes from the gateway's register profiles (python tools/export_profiles.py) –
 * only registers that are sent raw and scaled.
 */
export const mideaR290: MbpProfile = {
	deviceTypeId: "midea",

	scaling: {
		// Reg 3 (Tas): the Midea table marks it ×2 only at precision 1, but the unit sends it ×2 also at
		// precision 0 (raw 48 = 24 °C, range 17–30 °C) – like Daitsu, so it is a fixed ×2 here.
		fixed: { 3: 2, 205: 2, 206: 2, 250: 10, 251: 10, 252: 10, 275: 100, 276: 100 },
		atPrecision1: {
			2: 2, 4: 10, 11: 2, 12: 2, 201: 2, 202: 2, 203: 2, 204: 2,
			207: 10, 208: 10, 212: 10, 213: 10, 215: 10, 216: 10, 218: 10, 219: 10,
			220: 10, 224: 10, 225: 10, 226: 10, 227: 10, 229: 10, 230: 10, 231: 10,
			232: 10, 233: 10, 234: 10, 237: 10, 238: 10, 243: 10, 244: 10, 245: 10,
			246: 10, 258: 10, 260: 10, 261: 10, 262: 10, 263: 10, 264: 10, 265: 10,
			266: 10, 267: 10, 268: 10, 270: 2, 271: 2, 277: 2, 280: 10, 281: 10,
			282: 10, 283: 10, 284: 10, 285: 10, 286: 10, 287: 10, 288: 10,
		},
	},

	parameters: {
		en: parametersEN as unknown as ParameterDefinitions,
		cs: parametersCZ as unknown as ParameterDefinitions,
		inRealUnits: true,
		// user_access in the JSON: basic users get the same parameters as on Daitsu (0–6, 265–268).
		// The per-zone registers 14–17, 11/12 and 18/19 are not user_access – 0/2/6 work like them.
		// Same tabs as Daitsu (zone 1 and zone 2 together in the heating circuit tab). Midea has no 200, 214,
		// 223, 228, 247–249; adds per-zone controls 11–20, 273–279 and the zone 2 custom curve 280–287.
		groups: {
			basicParameters: [0, 1, 5, 7, 8, 9, 10, 13, 14, 15, 16, 17, 20, 209, 210, 211],
			commonRegulatorParameters: [
				224, 225, 226, 227, 229, 230, 231, 232, 233, 234, 235, 237, 238, 240, 243, 244, 245, 246, 250, 251, 252, 255, 256, 257, 258, 259, 260, 269, 270, 271, 274, 275,
				276, 277, 278, 279,
			],
			heatingCircuitParameters: [
				"0_bit_0", "0_bit_1", "0_bit_3", "5_bit_12", "5_bit_13", 2, 6, 11, 12, 18, 19, 201, 202, 203, 204, 261, 262, 263, 264, 265, 266, 267, 268, 272, 280, 281, 282, 283,
				284, 285, 286, 287,
			],
			domesticHotWaterParameters: ["0_bit_2", 4, "5_bit_4", "5_bit_11", 207, 208, 212, 213, 215, 216, 217, 218, 219, 220, 221, 222, 241, 242, 273],
			roomThermostatParameters: [3, 205, 206, 288],
			extendedParameters: ["fhi"],
		},
	},

	// 128 BIT5 and 129 BIT13/BIT15 are reserved; 129 BIT10 is the crankcase heater
	statusBits: { reg_128: [1, 2, 3, 4, 6, 7, 8, 9], reg_129: [10, 11, 12, 14] },
	statusBitLabelOverrides: "mbp.deviceStates.bitsMidea",

	// 128 BIT10 = SG signal, 1 = high price electricity – unless BIT11 (EUV) says free electricity
	isHighPriceBlocked: (data) => getBit(data.reg_128 ?? 0, 11) === 0 && getBit(data.reg_128 ?? 0, 10) === 1,

	// 129 BIT15 is reserved; defrost is 128 BIT1
	isDefrosting: (data) => getBit(data.reg_128 ?? 0, 1) === 1,
};
