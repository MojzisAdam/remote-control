import { ColumnDef } from "@tanstack/react-table";
import { Device } from "@/api/devices/model";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Plus, FilePenLine, Users, ArrowBigDown, UserPlus } from "lucide-react";
import { getStatusColor } from "@/components/dashboard/DeviceCard";
import { getDisplayTypeName } from "@/utils/displayTypeUtils";
import { formatDateTime, formatRelativeTime } from "@/utils/utils";

export type DeviceActions = {
	viewDeviceUsers: (device: Device) => void;
	editDeviceDescription: (device: Device) => void;
	addDeviceToList: (device: Device) => void;
	addDeviceToUser: (device: Device) => void;
};

const isColumnActions = (meta: unknown): meta is DeviceActions => {
	return (
		typeof meta === "object" &&
		meta !== null &&
		"viewDeviceUsers" in meta &&
		"editDeviceDescription" in meta &&
		"addDeviceToList" in meta &&
		"addDeviceToUser" in meta &&
		typeof (meta as DeviceActions).viewDeviceUsers === "function" &&
		typeof (meta as DeviceActions).editDeviceDescription === "function" &&
		typeof (meta as DeviceActions).addDeviceToList === "function" &&
		typeof (meta as DeviceActions).addDeviceToUser === "function"
	);
};
export const getColumns = (t: (key: string) => string): ColumnDef<Device, DeviceActions>[] => [
	{
		accessorKey: "status",
		header: t("table.status"),
		cell: ({ row }) => (
			<span className={`whitespace-nowrap text-white px-3 py-1 rounded-full text-xs ${getStatusColor(row.original.status)}`}>
				{t("status." + row.original.status).toUpperCase()}
			</span>
		),
	},
	{
		accessorKey: "id",
		header: t("table.id"),
		cell: ({ row }) => <span className="whitespace-nowrap">{row.original.id}</span>,
	},
	{
		accessorKey: "display",
		header: t("table.display"),
		cell: ({ row }) => <span className="whitespace-nowrap">{getDisplayTypeName(Number(row.original.display_type || 0))}</span>,
	},
	{
		accessorKey: "device_type_name",
		header: t("table.deviceType"),
		cell: ({ row }) => {
			const name = row.original.device_type_name;
			if (!name) {
				return <span className="text-muted-foreground">—</span>;
			}
			return (
				<div
					className="truncate max-w-40"
					title={name}
				>
					{name}
				</div>
			);
		},
	},
	{
		accessorKey: "last_activity",
		header: t("table.lastActivity"),
		cell: ({ row }) => {
			const lastActivity = row.original.last_activity;
			if (!lastActivity) {
				return <span className="whitespace-nowrap text-muted-foreground">{t("table.never")}</span>;
			}
			return (
				<span
					className="whitespace-nowrap"
					title={formatDateTime(lastActivity)}
				>
					{formatRelativeTime(lastActivity)}
				</span>
			);
		},
	},
	{
		accessorKey: "owner",
		header: t("table.owner"),
		cell: ({ row }) => {
			const owner = row.original.description?.owner || "";
			return (
				<div
					className="truncate max-w-40"
					title={owner}
				>
					{owner}
				</div>
			);
		},
	},
	{
		accessorKey: "description",
		header: t("table.description"),
		cell: ({ row }) => {
			const text = row.original.description?.description || "";
			return (
				<div
					className="truncate max-w-64"
					title={text}
				>
					{text}
				</div>
			);
		},
	},
	{
		accessorKey: "location",
		header: t("table.location"),
		cell: ({ row }) => {
			const location = [row.original.description?.address, row.original.description?.city, row.original.description?.zip_code].filter(Boolean).join(", ");
			return (
				<div
					className="truncate max-w-56"
					title={location}
				>
					{location}
				</div>
			);
		},
	},

	{
		id: "actions",
		meta: t("table.actions"),
		cell: ({ row, column }) => {
			const device = row.original;
			const { viewDeviceUsers, editDeviceDescription, addDeviceToList, addDeviceToUser } = isColumnActions(column.columnDef.meta)
				? column.columnDef.meta
				: {
						viewDeviceUsers: () => {},
						editDeviceDescription: () => {},
						addDeviceToList: () => {},
						addDeviceToUser: () => {},
				  };
			return (
				<DropdownMenu modal={false}>
					<DropdownMenuTrigger asChild>
						<Button
							variant="secondary"
							className=""
						>
							<ArrowBigDown />
						</Button>
					</DropdownMenuTrigger>
					<DropdownMenuContent
						align="end"
						onCloseAutoFocus={(e) => e.preventDefault()}
						className="w-full"
					>
						<DropdownMenuLabel>{t("table.actions")}</DropdownMenuLabel>
						<DropdownMenuItem onClick={() => navigator.clipboard.writeText(device.id)}>{t("table.copyId")}</DropdownMenuItem>
						<DropdownMenuSeparator />
						<DropdownMenuItem onClick={() => viewDeviceUsers(device)}>
							<Users />
							{t("table.viewUsers")}
						</DropdownMenuItem>
						<DropdownMenuItem onClick={() => editDeviceDescription(device)}>
							<FilePenLine />
							{t("table.editDescription")}
						</DropdownMenuItem>
						<DropdownMenuItem onClick={() => addDeviceToList(device)}>
							<Plus /> {t("table.addDevice")}
						</DropdownMenuItem>
						<DropdownMenuItem onClick={() => addDeviceToUser(device)}>
							<UserPlus />
							{t("table.addToUser")}
						</DropdownMenuItem>
					</DropdownMenuContent>
				</DropdownMenu>
			);
		},
	},
];
