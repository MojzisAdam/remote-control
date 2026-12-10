import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerClose, DrawerContent, DrawerDescription, DrawerFooter, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { BitfieldEditor, NumberEditor, OptionsEditor, SwitchEditor } from "./ParameterEditors";
import type { ParameterItem } from "./types";

/** What the user edits: text for int/float/options (real units), a switch, or a whole bitfield register. */
interface EditState {
	text: string;
	switchOn: boolean;
	bitfield: number;
}

const getInitialEditState = ({ param, value }: ParameterItem): EditState => {
	const state: EditState = { text: "", switchOn: false, bitfield: 0 };

	if (param.type === "switch") {
		state.switchOn = value === 1;
	} else if (param.type === "bitfield") {
		state.bitfield = value ?? 0;
	} else if (param.type === "float" && param.multiplied && value !== null) {
		state.text = (value / param.multiplied).toString();
	} else {
		state.text = value !== null ? value.toString() : param.default_value.toString();
	}

	return state;
};

/**
 * The raw value to write, clamped to the parameter's limits. For a bit or range this is the value
 * of the bit/range alone – merging it into the register is up to the caller.
 */
const getNewRawValue = (item: ParameterItem, edit: EditState): number | undefined => {
	const { param } = item;

	if (item.originalParam?.type === "bitfield") {
		if (item.bitNumber !== undefined) {
			return param.type === "switch" ? (edit.switchOn ? 1 : 0) : undefined;
		}
		if (item.rangeConfig) {
			// raw = real * multiplied
			const { min_value, max_value, multiplied = 1 } = item.rangeConfig;
			let raw = Math.round(parseFloat(edit.text) * multiplied);
			if (min_value !== undefined && raw < min_value * multiplied) raw = Math.round(min_value * multiplied);
			if (max_value !== undefined && raw > max_value * multiplied) raw = Math.round(max_value * multiplied);
			return raw;
		}
		return undefined;
	}

	switch (param.type) {
		case "switch":
			return edit.switchOn ? 1 : 0;
		case "bitfield":
			return edit.bitfield;
		case "float": {
			const multiplier = param.multiplied || 1;
			let raw = parseFloat(edit.text);
			if (param.multiplied) raw = Math.round(raw * param.multiplied);
			if (param.min_value !== undefined && raw < param.min_value * multiplier) raw = Math.round(param.min_value * multiplier);
			if (param.max_value !== undefined && raw > param.max_value * multiplier) raw = Math.round(param.max_value * multiplier);
			return raw;
		}
		case "int": {
			let raw = parseInt(edit.text, 10);
			if (param.min_value !== undefined && raw < param.min_value) raw = param.min_value;
			if (param.max_value !== undefined && raw > param.max_value) raw = param.max_value;
			return raw;
		}
		default:
			return parseInt(edit.text, 10);
	}
};

interface ParameterEditDrawerProps {
	/** The parameter being edited. Mount a new drawer (key) for each opening, so edits start from its value. */
	item: ParameterItem;
	open: boolean;
	onOpenChange: (open: boolean) => void;
	/** Called on save with the new raw value (see getNewRawValue); the drawer closes either way. */
	onSave: (newValue: number) => void;
}

const ParameterEditDrawer: React.FC<ParameterEditDrawerProps> = ({ item, open, onOpenChange, onSave }) => {
	const { t } = useTranslation("remote-control");
	const [initial] = useState(() => getInitialEditState(item));
	const [text, setText] = useState(initial.text);
	const [switchOn, setSwitchOn] = useState(initial.switchOn);
	const [bitfield, setBitfield] = useState(initial.bitfield);
	const { param } = item;

	const save = () => {
		const newValue = getNewRawValue(item, { text, switchOn, bitfield });
		if (newValue !== undefined) onSave(newValue);
		onOpenChange(false);
	};

	return (
		<Drawer
			open={open}
			onOpenChange={onOpenChange}
		>
			<DrawerContent className="pb-4">
				<div className="mx-auto w-full max-w-md mt-2">
					<DrawerHeader>
						<DrawerTitle className="text-xl font-semibold dark:text-white">{param.description}</DrawerTitle>
						<DrawerDescription className="opacity-80 dark:text-gray-300"></DrawerDescription>
					</DrawerHeader>

					<div className="p-4 mb-4">
						<div className="mb-4" />

						{(param.type === "int" || param.type === "float") && (
							<NumberEditor
								param={param}
								value={text}
								setValue={setText}
							/>
						)}
						{param.type === "options" && (
							<OptionsEditor
								param={param}
								value={text}
								setValue={setText}
							/>
						)}
						{param.type === "switch" && (
							<SwitchEditor
								param={param}
								checked={switchOn}
								setChecked={setSwitchOn}
							/>
						)}
						{param.type === "bitfield" && (
							<BitfieldEditor
								param={param}
								value={bitfield}
								setValue={setBitfield}
							/>
						)}
					</div>

					<DrawerFooter className="flex-col justify-center w-full gap-4 mt-2">
						<Button
							onClick={save}
							className="rounded-lg transition-colors py-5"
						>
							{t("common.saveChanges")}
						</Button>
						<DrawerClose asChild>
							<Button
								variant="outline"
								className="rounded-lg transition-colors py-5"
							>
								{t("common.cancel")}
							</Button>
						</DrawerClose>
					</DrawerFooter>
				</div>
			</DrawerContent>
		</Drawer>
	);
};

export default ParameterEditDrawer;
