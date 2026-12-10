import parametersEN from "@/jsons/parameters_daitsu.json";
import parametersCZ from "@/jsons/parameters_daitsu_cz.json";
import { getBit } from "@/utils/utils";
import type { ParameterDefinitions } from "../parameters";
import type { MbpProfile } from "./types";

/** Daitsu Space II. */
export const daitsuSpace2: MbpProfile = {
	deviceTypeId: "daitsu",

	scaling: {
		fixed: { 3: 2, 205: 2, 206: 2, 250: 10, 251: 10, 252: 10, 270: 2, 271: 2 },
	},

	parameters: {
		en: parametersEN as unknown as ParameterDefinitions,
		cs: parametersCZ as unknown as ParameterDefinitions,
		inRealUnits: false,
		groups: {
			basicParameters: [0, 1, 5, 7, 8, 9, 10, 13, 209, 210, 211],
			commonRegulatorParameters: [
				215, 216, 217, 221, 222, 223, 224, 225, 228, 229, 230, 235, 238, 240, 241, 242, 245, 246, 247, 248, 249, 250, 251, 252, 254, 255, 256, 257, 258, 259, 260, 269, 270,
				271,
			],
			heatingCircuitParameters: ["0_bit_0", "0_bit_1", "0_bit_3", "5_bit_12", "5_bit_13", 2, 6, 201, 202, 203, 204, 205, 206, 218, 220, 261, 262, 263, 264, 265, 266, 267, 268],
			domesticHotWaterParameters: ["0_bit_2", 4, "5_bit_4", 207, 208, 212, 213, 214, 219, 226, 227, 231, 232, 233, 234, 237, 243, 244],
			bivalentSourceParameters: [],
			photovoltaicParameters: [],
			roomThermostatParameters: [3],
			basicParameters2: [],
			heatingCircuit2Parameters: [],
			extendedParameters: ["fhi", 200, 272],
		},
	},

	statusBits: { reg_128: [1, 2, 3, 4, 5, 6, 7, 8, 9], reg_129: [11, 12, 13, 14, 15] },

	// 128 BIT10 = SG signal, 0 = high price electricity
	isHighPriceBlocked: (data) => getBit(data.reg_128 ?? 0, 10) === 0,

	// 129 BIT15 = defrost
	isDefrosting: (data) => getBit(data.reg_129 ?? 0, 15) === 1,
};
