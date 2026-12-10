import type { MbpControllerModel, MbpModel } from "../protocol";
import { daitsuSpace2 } from "./daitsuSpace2";
import { mideaR290 } from "./mideaR290";
import type { MbpProfile } from "./types";

export type { MbpProfile } from "./types";

/** One profile per model; TypeScript reports a model of MbpModel that has none. */
const PROFILES: Record<MbpControllerModel, MbpProfile> = {
	daitsu_space2: daitsuSpace2,
	midea_r290: mideaR290,
};

/** Used while the model is not known (no payload yet, no "model" field, or a model this web does not know). */
const DEFAULT_PROFILE = daitsuSpace2;

export const getMbpProfile = (model?: MbpModel): MbpProfile => (model && model !== "unset" ? PROFILES[model] : undefined) ?? DEFAULT_PROFILE;

/** Profile by devices.device_type_id, for pages without live data (the model is not sent there). */
export const getMbpProfileByDeviceType = (deviceTypeId?: string | null): MbpProfile =>
	Object.values(PROFILES).find((profile) => profile.deviceTypeId === deviceTypeId) ?? DEFAULT_PROFILE;
