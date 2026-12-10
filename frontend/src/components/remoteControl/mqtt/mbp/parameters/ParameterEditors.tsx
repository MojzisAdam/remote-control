/** Inputs of the edit drawer, one per parameter type. Values are edited in real units. */
import React from "react";
import { Minus, Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import type { BitfieldParameter, FloatParameter, IntParameter, OptionsParameter, SwitchParameter } from "@/features/mbp/parameters";
import { getBitValue, getRangeMaxRaw, getRangeValue, setBitValue, setRangeValue } from "./bitfield";
import { getDecimals } from "./formatValue";

type SetText = React.Dispatch<React.SetStateAction<string>>;

const unitSuffix = (unit?: string) => unit && ` ${unit}`;

/** Slider with −/+ buttons, for int and float parameters. */
export const NumberEditor: React.FC<{ param: IntParameter | FloatParameter; value: string; setValue: SetText }> = ({ param, value, setValue }) => {
	const isFloat = param.type === "float";
	const parse = (text: string) => (isFloat ? parseFloat(text) : parseInt(text, 10));
	const format = (number: number) => (isFloat ? number.toFixed(getDecimals(param)) : String(number));
	const step = param.increment_value ?? (isFloat ? 0.1 : 1);

	return (
		<div className="flex gap-4 w-full py-4">
			<Button
				variant="outline"
				size="sm"
				className="px-2 py-1 rounded-full"
				onClick={() => setValue((prev) => format(Math.max(parse(prev) - step, param.min_value)))}
			>
				<Minus className="h-4 w-4" />
			</Button>
			<div className="space-y-2 w-full">
				<Label className="flex justify-center text-center mb-6 text-lg font-medium dark:text-white">
					{value} {param.unit && `${param.unit}`}
				</Label>
				<Slider
					defaultValue={[parse(value)]}
					value={[parse(value)]}
					min={param.min_value}
					max={param.max_value}
					onValueChange={(values) => setValue(String(values[0]))}
					step={param.increment_value || (isFloat ? 0.1 : 1)}
					className="h-2 cursor-pointer"
				/>
				{param.min_value !== undefined && param.max_value !== undefined && (
					<div className="flex items-center justify-between mt-2">
						<p className="text-xs text-gray-500 dark:text-gray-400 font-medium">
							{param.min_value}
							{unitSuffix(param.unit)}
						</p>
						<p className="text-xs text-gray-500 dark:text-gray-400 font-medium">
							{param.max_value}
							{unitSuffix(param.unit)}
						</p>
					</div>
				)}
			</div>
			<Button
				variant="outline"
				size="sm"
				className="px-2 py-1 rounded-full"
				onClick={() => setValue((prev) => format(Math.min(parse(prev) + step, param.max_value)))}
			>
				<Plus className="h-4 w-4" />
			</Button>
		</div>
	);
};

/** Select of the parameter's options; the value is the option key. */
export const OptionsEditor: React.FC<{ param: OptionsParameter; value: string; setValue: SetText }> = ({ param, value, setValue }) => {
	const { t } = useTranslation("remote-control");

	return (
		<div className="space-y-6 pb-2">
			<div className="mb-1 w-full text-center">
				<div className="font-medium text-gray-800 dark:text-white">{param.options && param.options[value]}</div>
			</div>
			<Separator className="my-4 w-4/5 mx-auto" />
			<Select
				value={value}
				onValueChange={setValue}
			>
				<SelectTrigger className="w-full p-3 border rounded-lg shadow-sm">
					<SelectValue placeholder={t("dialog.selectPlaceholder")} />
				</SelectTrigger>
				<SelectContent>
					{param.options &&
						Object.entries(param.options).map(([optionValue, label]) => (
							<SelectItem
								key={optionValue}
								value={optionValue}
							>
								{label}
							</SelectItem>
						))}
				</SelectContent>
			</Select>
		</div>
	);
};

/** On/off switch; options "0" / "1" describe the two states. */
export const SwitchEditor: React.FC<{ param: SwitchParameter; checked: boolean; setChecked: (checked: boolean) => void }> = ({ param, checked, setChecked }) => (
	<div className="p-4 rounded-lg bg-gray-100 dark:bg-zinc-900">
		<div className="flex items-center justify-between mb-2">
			<Label
				htmlFor="param-switch"
				className="text-base font-medium dark:text-white"
			>
				{param.description}
			</Label>
			<Switch
				id="param-switch"
				checked={checked}
				onCheckedChange={setChecked}
				className="data-[state=unchecked]:bg-zinc-700"
			/>
		</div>
		<p className="text-sm text-gray-600 dark:text-gray-300 mt-2 italic">{checked ? param.options["1"] : param.options["0"]}</p>
	</div>
);

/** A whole bitfield register: a switch per bit and a number input per range (raw values). */
export const BitfieldEditor: React.FC<{ param: BitfieldParameter; value: number; setValue: (value: number) => void }> = ({ param, value, setValue }) => {
	const { t } = useTranslation("remote-control");

	return (
		<div className="space-y-4">
			<div className="p-4 rounded-lg bg-gray-100 dark:bg-zinc-900">
				<div className="mb-4">
					<Label className="text-base font-medium dark:text-white">
						{t("parameterEdit.currentValue")}: 0x{value.toString(16).toUpperCase().padStart(2, "0")}
					</Label>
				</div>

				{param.bits &&
					Object.entries(param.bits).map(([bitNumber, bitConfig]) => {
						const bitNum = parseInt(bitNumber);
						const isSet = getBitValue(value, bitNum);

						return (
							<div
								key={bitNumber}
								className="flex items-center justify-between mb-3 p-2 border rounded"
							>
								<div>
									<Label className="text-sm font-medium dark:text-white">
										{t("parameterEdit.bit")} {bitNumber}: {bitConfig.description}
									</Label>
									<p className="text-xs text-gray-600 dark:text-gray-300">{isSet ? bitConfig.options["1"] : bitConfig.options["0"]}</p>
								</div>
								<Switch
									checked={isSet}
									onCheckedChange={(checked) => setValue(setBitValue(value, bitNum, checked))}
									className="data-[state=unchecked]:bg-zinc-700"
								/>
							</div>
						);
					})}

				{param.ranges &&
					Object.entries(param.ranges).map(([rangeName, rangeConfig]) => {
						const maxValue = rangeConfig.max_value || getRangeMaxRaw(rangeConfig.start_bit, rangeConfig.end_bit);

						return (
							<div
								key={rangeName}
								className="mb-4 p-3 border rounded"
							>
								<Label className="text-sm font-medium dark:text-white block mb-2">
									{rangeConfig.description} (bits {rangeConfig.start_bit}-{rangeConfig.end_bit})
								</Label>
								<div className="flex items-center gap-2">
									<input
										type="number"
										min={rangeConfig.min_value || 0}
										max={maxValue}
										value={getRangeValue(value, rangeConfig.start_bit, rangeConfig.end_bit)}
										onChange={(e) => {
											const newRangeValue = parseInt(e.target.value, 10);
											if (!isNaN(newRangeValue)) {
												setValue(setRangeValue(value, rangeConfig.start_bit, rangeConfig.end_bit, newRangeValue));
											}
										}}
										className="w-20 p-2 border rounded text-center"
									/>
									{rangeConfig.unit && <span className="text-sm text-gray-600 dark:text-gray-300">{rangeConfig.unit}</span>}
								</div>
								{(rangeConfig.min_value !== undefined || rangeConfig.max_value !== undefined) && (
									<p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
										Range: {rangeConfig.min_value || 0} - {maxValue}
									</p>
								)}
							</div>
						);
					})}
			</div>
		</div>
	);
};
