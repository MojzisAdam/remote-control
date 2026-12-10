import React from "react";
import { Card } from "@/components/ui/card";
import { useTranslation } from "react-i18next";
import { getBit } from "@/utils/utils";
import { getMbpProfile } from "@/features/mbp/profiles";
import { MbpFormat, toReal } from "@/features/mbp/protocol";
import type { MbpDeviceData } from "@/features/mbp/types";
import { ColdIcon, DefrostIcon, FaucetIcon, HeatIcon, HomeSvg, OutdoorUnitIcon, RadiatorIcon, TemperatureMeterIcon, ThermostatIcon } from "@/components/remoteControl/shared/HomeIcons";

interface HomePageProps {
	deviceData: MbpDeviceData;
	format: MbpFormat;
}

const HomePage: React.FC<HomePageProps> = ({ deviceData, format }) => {
	const { t } = useTranslation("remote-control");
	const getTemperatureDisplay = (temp?: number) => (temp === 255 || temp === undefined ? "---" : `${temp} °C`);
	const profile = getMbpProfile(format.model);

	const status1 = deviceData.reg_128 ?? 0;
	const hdoBlocked = profile.isHighPriceBlocked(deviceData);
	const thermostatOn = getBit(status1, 7) === 1 || getBit(status1, 6) === 1;
	// Outdoor unit runs whenever the compressor frequency (100) is non-zero
	const outdoorUnitRunning = (deviceData.reg_100 ?? 0) !== 0;
	const defrosting = profile.isDefrosting(deviceData);

	const stateBarParts: string[] = [];

	if (hdoBlocked && thermostatOn) {
		stateBarParts.push(t("home.blocked.thermostatAndHdo"));
	} else if (hdoBlocked) {
		stateBarParts.push(t("home.blocked.hdo"));
	} else if (thermostatOn) {
		stateBarParts.push(t("home.blocked.thermostat"));
	}

	// Writable setpoints arrive raw, scaled by model / precision
	const zone1Setpoint = toReal(format, 2, deviceData.reg_2, 1);
	const roomSetpoint = toReal(format, 3, deviceData.reg_3);
	const dhwSetpoint = toReal(format, 4, deviceData.reg_4);

	const stateBar = stateBarParts.join(", ");

	return (
		<Card
			className="w-full relative max-w-[800px] container-home bg-background-secondary-950 max-sm:!rounded-none max-sm:!-mx-[calc((100vw-100%)/2)] max-sm:!w-screen"
			id="cim-page-home"
		>
			{/* Outdoor Temperature */}
			<div className="outdoor-temp">
				<p className="flex items-center space-x-1">
					<TemperatureMeterIcon />
					<span>{getTemperatureDisplay(deviceData.reg_107)}</span>
				</p>
			</div>

			{/* Home Image Section */}
			<div className="home-image space-y-2 min-[900px]:space-y-4">
				<HomeSvg />
				<p>
					<span className={getBit(deviceData.reg_129 ?? 0, 5) === 1 ? "home_tuvto-on" : "home_tuvto-off"}></span>
					<RadiatorIcon />
					<span
						className="want-temp-home"
						data-descr={`${(() => {
							if (deviceData.reg_136 === undefined || deviceData.reg_136 == 255) {
								return `${zone1Setpoint ?? "---"} °C`;
							}
							return `${deviceData.reg_136} °C`;
						})()}`}
					>
						{(() => {
							return getTemperatureDisplay(deviceData.reg_110);
						})()}
					</span>
				</p>

				{/* Additional temperature displays */}
				{getBit(deviceData.reg_210 ?? 0, 15) === 1 && (
					<p>
						<span className={getBit(deviceData.reg_129 ?? 0, 4) === 1 ? "home_tuvto-on" : "home_tuvto-off"}></span>
						<FaucetIcon />
						<span
							className="want-temp-home"
							data-descr={`${dhwSetpoint ?? "---"} °C`}
						>
							{getTemperatureDisplay(deviceData.reg_115)}
						</span>
					</p>
				)}

				{getBit(deviceData.reg_210 ?? 0, 4) === 1 ? (
					<p>
						<span className={getBit(deviceData.reg_128 ?? 0, 6) === 1 ? "home_tuvto-on" : getBit(deviceData.reg_128 ?? 0, 7) === 1 ? "home_tuvto-cool" : "home_tuvto-off"}></span>
						<ThermostatIcon />
						<span
							className="want-temp-home"
							data-descr={`${roomSetpoint ?? "---"} °C`}
						>
							{getTemperatureDisplay(deviceData.reg_114)}
						</span>
					</p>
				) : null}
			</div>

			{/* Outdoor Unit */}
			<div className="outdoor-unit">
				<span className={outdoorUnitRunning ? "outdoor-unit-on" : "outdoor-unit-off"}></span>
				<OutdoorUnitIcon />
				<p>{deviceData.reg_100} Hz</p>
				{(() => {
					if (deviceData.reg_101 === 3) {
						return (
							<p className="stav_venk">
								<HeatIcon />
							</p>
						);
					} else if (deviceData.reg_101 === 2) {
						return (
							<p className="stav_venk">
								<ColdIcon />
							</p>
						);
					} else if (defrosting) {
						return (
							<p className="stav_venk">
								<DefrostIcon />
							</p>
						);
					}
					return null;
				})()}
			</div>

			{/* State Bar */}
			<div className="state-bar">
				<p>{stateBar}</p>
			</div>
		</Card>
	);
};

export default HomePage;
