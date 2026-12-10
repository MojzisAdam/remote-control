import React from "react";
import { Card } from "@/components/ui/card";
import { useTranslation } from "react-i18next";
import { ColdIcon, DefrostIcon, FaucetIcon, HeatIcon, HomeSvg, OutdoorUnitIcon, RadiatorIcon, TemperatureMeterIcon, ThermostatIcon } from "./HomeIcons";

interface DeviceData {
	reg_33?: number;
	reg_35?: number;
	reg_36?: number;
	reg_38?: number;
	reg_64?: number;
	reg_65?: number;
	reg_66?: number;
	reg_68?: number;
	reg_71?: number;
	reg_75?: number;
	reg_76?: number;
	reg_77?: number;
	reg_78?: number;
	reg_96?: number;
	reg_97?: number;
	reg_99?: number;
	reg_108?: number;
	reg_109?: number;
	reg_110?: number;
	reg_111?: number;
	reg_128?: number;
	reg_133?: number;
	reg_192?: number;
	reg_193?: number;
	reg_195?: number;
	reg_257?: number;
	reg_258?: number;
	reg_260?: number;
	reg_512?: number;
	reg_608?: number;
	reg_610?: number;
	reg_640?: number;
	reg_646?: number;
	reg_673?: number;
	reg_674?: number;
	reg_675?: number;
	reg_676?: number;
	reg_677?: number;
	reg_678?: number;
	reg_679?: number;
	reg_680?: number;
	reg_681?: number;
	reg_685?: number;
	reg_704?: number;
	reg_705?: number;
	reg_707?: number;
	reg_708?: number;
	reg_736?: number;
	reg_737?: number;
	reg_739?: number;
	reg_740?: number;
	reg_741?: number;
	reg_745?: number;
	reg_746?: number;
	reg_834?: number;
	she_hum?: number;
	fw_v?: string;
	fhi?: number;
}

interface HomePageProps {
	deviceData: DeviceData;
}

const HomePage: React.FC<HomePageProps> = ({ deviceData }) => {
	const { t } = useTranslation("remote-control");
	const getTemperatureDisplay = (temp?: number) => (temp === -128 || temp === undefined ? "---" : `${temp} °C`);

	const stateBarParts: string[] = [];

	if (deviceData.reg_741 === 0) {
		stateBarParts.push(t("home.season.winter"));
	} else {
		stateBarParts.push(t("home.season.summer"));
	}
	if (deviceData.reg_739 === 1 && deviceData.reg_740 === 1) {
		stateBarParts.push(t("home.blocked.thermostatAndHdo"));
	} else {
		if (deviceData.reg_739 === 1) {
			stateBarParts.push(t("home.blocked.thermostat"));
		} else if (deviceData.reg_740 === 1) {
			stateBarParts.push(t("home.blocked.hdo"));
		}
	}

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
					<span>{getTemperatureDisplay(deviceData.reg_674)}</span>
				</p>
			</div>

			{/* Home Image Section */}
			<div className="home-image space-y-2 min-[900px]:space-y-4">
				<HomeSvg />
				<p>
					<span className={deviceData.reg_736 && [2, 3, 4, 5, 6, 7, 8].includes(deviceData.reg_736) ? "home_tuvto-on" : "home_tuvto-off"}></span>
					<RadiatorIcon />
					<span
						className="want-temp-home"
						data-descr={`${deviceData.reg_704} °C`}
					>
						{(() => {
							const reg_66 = deviceData.reg_66;
							const reg_673 = deviceData.reg_673;
							const reg_675 = deviceData.reg_675;
							const reg_678 = deviceData.reg_678;

							if (reg_66 === undefined || reg_66 === null) {
								return getTemperatureDisplay(reg_675);
							} else if (reg_66 === 0) {
								return getTemperatureDisplay(reg_673);
							} else if (reg_66 === 1) {
								return getTemperatureDisplay(reg_675);
							} else if (reg_66 === 2) {
								return getTemperatureDisplay(reg_675);
							} else {
								return getTemperatureDisplay(reg_678);
							}
						})()}
					</span>
				</p>

				{/* Additional temperature displays */}
				{deviceData.reg_96 === 1 && (
					<p>
						<span className={deviceData.reg_736 === 1 || [6, 7, 8].includes(deviceData.reg_736 ?? 0) ? "home_tuvto-on" : "home_tuvto-off"}></span>
						<FaucetIcon />
						<span
							className="want-temp-home"
							data-descr={`${deviceData.reg_705} °C`}
						>
							{getTemperatureDisplay(deviceData.reg_676)}
						</span>
					</p>
				)}

				{deviceData.reg_192 === 1 ? (
					<p>
						<span className={deviceData.reg_739 === 0 && deviceData.reg_741 === 0 ? "home_tuvto-on" : "home_tuvto-off"}></span>
						<ThermostatIcon />
						<span
							className="want-temp-home"
							data-descr={`${deviceData.reg_707} °C`}
						>
							{getTemperatureDisplay(deviceData.reg_677)}
						</span>
					</p>
				) : deviceData.reg_192 === 2 ? (
					<p>
						<span className={deviceData.reg_739 === 0 && deviceData.reg_741 === 0 ? "home_tuvto-on" : "home_tuvto-off"}></span>
						<ThermostatIcon />
						<span
							className="want-temp-home"
							data-descr={`${deviceData.reg_707} °C`}
						>
							{getTemperatureDisplay(deviceData.reg_681)}
						</span>
					</p>
				) : null}
			</div>

			{/* Outdoor Unit */}
			<div className="outdoor-unit">
				<span className={deviceData.reg_608 === 0 ? "outdoor-unit-off" : "outdoor-unit-on"}></span>
				<OutdoorUnitIcon />
				<p>{deviceData.reg_610} %</p>
				{deviceData.reg_737 === 1 && (
					<p className="stav_venk">
						<HeatIcon />
					</p>
				)}
				{deviceData.reg_737 === 2 && (
					<p className="stav_venk">
						<DefrostIcon />
					</p>
				)}
				{deviceData.reg_737 === 3 && (
					<p className="stav_venk">
						<ColdIcon />
					</p>
				)}
			</div>

			{/* State Bar */}
			<div className="state-bar">
				<p>{stateBar}</p>
			</div>
		</Card>
	);
};

export default HomePage;
