import React from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { LaptopMinimal, History, CircleChevronRight, LucideIcon } from "lucide-react";
import { Device } from "@/api/devices/model";
import { Button, ButtonProps } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import routes from "@/constants/routes";
import { useAuth } from "@/hooks/useAuth";

interface DeviceActionButtonsProps {
	device: Device;
	moreInfo: (device: Device) => void;
	disabled?: boolean;
	/** Class names for every button. */
	buttonClassName?: string;
}

interface ActionButtonProps {
	label: string;
	icon: LucideIcon;
	variant: ButtonProps["variant"];
	className?: string;
	disabled?: boolean;
	onClick: () => void;
}

/** Icon-only button with its label in a tooltip. */
const ActionButton: React.FC<ActionButtonProps> = ({ label, icon: Icon, variant, className, disabled, onClick }) => (
	<Tooltip>
		<TooltipTrigger asChild>
			<Button
				variant={variant}
				className={className}
				disabled={disabled}
				onClick={onClick}
				aria-label={label}
			>
				<Icon className="h-4 w-4" />
			</Button>
		</TooltipTrigger>
		<TooltipContent>
			<p>{label}</p>
		</TooltipContent>
	</Tooltip>
);

/** Remote control, history and device info buttons of a device card. */
const DeviceActionButtons: React.FC<DeviceActionButtonsProps> = ({ device, moreInfo, disabled, buttonClassName }) => {
	const { t } = useTranslation("dashboard");
	const navigate = useNavigate();
	const { hasPermission } = useAuth();

	return (
		<TooltipProvider>
			<ActionButton
				label={t("device-list.remote-control-button")}
				icon={LaptopMinimal}
				variant="default"
				className={buttonClassName}
				disabled={disabled}
				onClick={() => navigate(routes.remoteControl(device.id))}
			/>
			{hasPermission("view-history") && (
				<ActionButton
					label={t("device-list.history-button")}
					icon={History}
					variant="outline"
					className={buttonClassName}
					disabled={disabled}
					onClick={() => navigate(routes.history(device.id))}
				/>
			)}
			<ActionButton
				label={t("device-list.info-button")}
				icon={CircleChevronRight}
				variant="secondary"
				className={buttonClassName}
				disabled={disabled}
				onClick={() => moreInfo(device)}
			/>
		</TooltipProvider>
	);
};

export default DeviceActionButtons;
