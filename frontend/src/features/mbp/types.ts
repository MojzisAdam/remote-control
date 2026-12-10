/** Values of data/remote, as kept by the remote control page (reg_N = register N). */
export interface MbpDeviceData {
	[key: string]: number | string | undefined;
	reg_0?: number;
	reg_1?: number;
	reg_2?: number;
	reg_3?: number;
	reg_4?: number;
	reg_5?: number;
	reg_6?: number;
	// Midea only: T1s per zone (11/12), power zone 2/DHW/zone 1/room (14–17), curve per zone (18/19),
	// silent/boost (20), zone 2 custom heating curve (284–287)
	reg_11?: number;
	reg_12?: number;
	reg_14?: number;
	reg_15?: number;
	reg_16?: number;
	reg_17?: number;
	reg_18?: number;
	reg_19?: number;
	reg_20?: number;
	reg_100?: number;
	reg_101?: number;
	reg_102?: number;
	reg_104?: number;
	reg_105?: number;
	reg_106?: number;
	reg_107?: number;
	reg_108?: number;
	reg_109?: number;
	reg_110?: number;
	reg_111?: number;
	reg_112?: number;
	reg_113?: number;
	reg_114?: number;
	reg_115?: number;
	reg_117?: number;
	reg_120?: number;
	reg_121?: number;
	reg_122?: number;
	reg_124?: number;
	reg_128?: number;
	reg_129?: number;
	reg_130?: number;
	reg_132?: number;
	reg_135?: number;
	reg_136?: number;
	reg_137?: number;
	reg_138?: number;
	reg_206?: number;
	reg_210?: number;
	reg_211?: number;
	reg_265?: number;
	reg_266?: number;
	reg_267?: number;
	reg_268?: number;
	reg_284?: number;
	reg_285?: number;
	reg_286?: number;
	reg_287?: number;

	script_version?: string;
	fhi?: number;
}
