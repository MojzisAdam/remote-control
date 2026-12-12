"use client";

import React, { useState } from "react";
import { ColumnDef, SortingState, flexRender, getCoreRowModel, useReactTable, VisibilityState, Column } from "@tanstack/react-table";

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { Loader2, ListFilter, X } from "lucide-react";
import { DeviceActions } from "@/components/device-management/columns";
import { useTranslation } from "react-i18next";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectGroup, SelectItem } from "@/components/ui/select";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { DeviceType } from "@/api/devices/model";
import { DisplayType, getDisplayTypeName } from "@/utils/displayTypeUtils";
import { cn } from "@/utils/utils";

export type DeviceStatusFilter = "all" | "online" | "offline" | "error";

/** Every body row has this height, so a page with fewer devices is padded with empty rows to the same height. */
const ROW_HEIGHT_CLASS = "h-14";

interface DataTableProps<TData> {
	columns: ColumnDef<TData, DeviceActions>[];
	data: TData[];
	sorting: SortingState;
	pageSize: number;
	onSortingChange: (sorting: SortingState) => void;
	onPageSizeChange: (pageSize: number) => void;
	loading: boolean;
	isInitialLoad: boolean;
	deviceSearch: string;
	onDeviceSearchChange: (value: string) => void;
	emailSearch: string;
	onEmailSearchChange: (value: string) => void;
	statusFilter: DeviceStatusFilter;
	onStatusFilterChange: (value: DeviceStatusFilter) => void;
	/** "all" or a devices.display_type value */
	displayTypeFilter: string;
	onDisplayTypeFilterChange: (value: string) => void;
	/** "all", "none" or a devices.device_type_id value */
	deviceTypeFilter: string;
	onDeviceTypeFilterChange: (value: string) => void;
	deviceTypes: DeviceType[];
	hasActiveFilters: boolean;
	onClearFilters: () => void;
}

export function DataTable<TData>({
	columns,
	data,
	sorting,
	pageSize,
	onSortingChange,
	onPageSizeChange,
	loading,
	isInitialLoad,
	deviceSearch,
	onDeviceSearchChange,
	emailSearch,
	onEmailSearchChange,
	statusFilter,
	onStatusFilterChange,
	displayTypeFilter,
	onDisplayTypeFilterChange,
	deviceTypeFilter,
	onDeviceTypeFilterChange,
	deviceTypes,
	hasActiveFilters,
	onClearFilters,
}: DataTableProps<TData>) {
	const { t } = useTranslation("deviceManagement");
	const { t: tPagination } = useTranslation("pagination");
	const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({});

	const table = useReactTable({
		data,
		columns,
		getCoreRowModel: getCoreRowModel(),
		onColumnVisibilityChange: setColumnVisibility,
		onSortingChange: (updatedSorting) => {
			if (typeof updatedSorting === "function") {
				const newSorting = updatedSorting(sorting);
				onSortingChange(newSorting);
			} else {
				onSortingChange(updatedSorting);
			}
		},
		state: {
			columnVisibility,
			sorting,
		},
	});

	const pageSizes = [10, 20, 50];
	const visibleColumnCount = table.getVisibleLeafColumns().length;
	const rows = table.getRowModel().rows;
	const showSkeleton = loading && isInitialLoad;
	// The "no results" message takes one row; the rest of the page is filled with empty rows.
	const usedRowCount = showSkeleton ? pageSize : Math.max(rows.length, 1);
	const fillerRowCount = Math.max(pageSize - usedRowCount, 0);

	const pageSizeSelect = (triggerClassName: string) => (
		<Select
			onValueChange={(val) => onPageSizeChange(Number(val))}
			value={String(pageSize)}
		>
			<SelectTrigger className={triggerClassName}>
				<SelectValue />
			</SelectTrigger>
			<SelectContent>
				<SelectGroup>
					{pageSizes.map((size) => (
						<SelectItem
							key={size}
							value={String(size)}
						>
							{size} {tPagination("rows")}
						</SelectItem>
					))}
				</SelectGroup>
			</SelectContent>
		</Select>
	);

	const statusSelect = (triggerClassName: string) => (
		<Select
			onValueChange={(val) => onStatusFilterChange(val as DeviceStatusFilter)}
			value={statusFilter}
		>
			<SelectTrigger className={triggerClassName}>
				<SelectValue />
			</SelectTrigger>
			<SelectContent>
				<SelectGroup>
					{(["all", "online", "offline", "error"] as const).map((status) => (
						<SelectItem
							key={status}
							value={status}
						>
							{t(`status.${status}`)}
						</SelectItem>
					))}
				</SelectGroup>
			</SelectContent>
		</Select>
	);

	const displayTypeSelect = (triggerClassName: string) => (
		<Select
			onValueChange={onDisplayTypeFilterChange}
			value={displayTypeFilter}
		>
			<SelectTrigger className={triggerClassName}>
				<SelectValue />
			</SelectTrigger>
			<SelectContent>
				<SelectGroup>
					<SelectItem value="all">{t("filters.allDisplayTypes")}</SelectItem>
					{Object.values(DisplayType).map((displayType) => (
						<SelectItem
							key={displayType}
							value={displayType}
						>
							{getDisplayTypeName(displayType)}
						</SelectItem>
					))}
				</SelectGroup>
			</SelectContent>
		</Select>
	);

	const deviceTypeSelect = (triggerClassName: string) => (
		<Select
			onValueChange={onDeviceTypeFilterChange}
			value={deviceTypeFilter}
		>
			<SelectTrigger className={triggerClassName}>
				<SelectValue />
			</SelectTrigger>
			<SelectContent>
				<SelectGroup>
					<SelectItem value="all">{t("filters.allDeviceTypes")}</SelectItem>
					{deviceTypes.map((deviceType) => (
						<SelectItem
							key={deviceType.id}
							value={deviceType.id}
						>
							{deviceType.name}
						</SelectItem>
					))}
					<SelectItem value="none">{t("filters.noDeviceType")}</SelectItem>
				</SelectGroup>
			</SelectContent>
		</Select>
	);

	const clearFiltersButton = hasActiveFilters && (
		<Button
			variant="ghost"
			size="sm"
			onClick={onClearFilters}
		>
			<X />
			{t("filters.clear")}
		</Button>
	);

	const loadingIndicator = <div className="h-5 w-5 shrink-0">{loading && !isInitialLoad && <Loader2 className="animate-spin h-4 w-4" />}</div>;

	return (
		<div>
			{/* Extra Filter Controls */}
			<div className="flex items-center py-4 gap-4 w-full">
				{/* Desktop layout */}
				<div className="hidden lg:flex flex-wrap items-center gap-x-4 gap-y-2 w-full">
					{pageSizeSelect("w-[120px] min-w-[120px]")}

					<Input
						placeholder={t("search.devicePlaceholder")}
						value={deviceSearch}
						onChange={(e) => onDeviceSearchChange(e.target.value)}
						className="border p-2 rounded max-w-[240px]"
					/>

					<Input
						placeholder={t("search.emailPlaceholder")}
						value={emailSearch}
						onChange={(e) => onEmailSearchChange(e.target.value)}
						className="border p-2 rounded max-w-[240px]"
					/>

					{statusSelect("w-[120px] min-w-[120px]")}
					{displayTypeSelect("w-[180px] min-w-[180px]")}
					{deviceTypeSelect("w-[220px] min-w-[220px]")}

					{clearFiltersButton}
					{loadingIndicator}

					{/* Columns visibility dropdown */}
					<DropdownMenu>
						<DropdownMenuTrigger asChild>
							<Button
								variant="outline"
								className="ml-auto"
							>
								{tPagination("columns")}
							</Button>
						</DropdownMenuTrigger>
						<DropdownMenuContent align="end">
							{table
								.getAllColumns()
								.filter((col: Column<TData, unknown>) => col.getCanHide())
								.map((col: Column<TData, unknown>) => (
									<DropdownMenuCheckboxItem
										key={col.id}
										checked={col.getIsVisible()}
										onCheckedChange={(value) => col.toggleVisibility(!!value)}
									>
										{typeof col.columnDef.header === "string" ? col.columnDef.header : typeof col.columnDef.meta === "string" ? col.columnDef.meta : col.id}
									</DropdownMenuCheckboxItem>
								))}
						</DropdownMenuContent>
					</DropdownMenu>
				</div>

				{/* Mobile layout */}
				<div className="flex flex-col lg:hidden w-full gap-2">
					<Input
						placeholder={t("search.devicePlaceholder")}
						value={deviceSearch}
						onChange={(e) => onDeviceSearchChange(e.target.value)}
						className="border p-2 rounded max-w-[300px]"
					/>

					<Input
						placeholder={t("search.emailPlaceholder")}
						value={emailSearch}
						onChange={(e) => onEmailSearchChange(e.target.value)}
						className="border p-2 rounded max-w-[300px]"
					/>

					<div className="flex items-center justify-start gap-2 pt-2">
						<Popover>
							<PopoverTrigger asChild>
								<Button
									variant="outline"
									size="sm"
								>
									<ListFilter />
								</Button>
							</PopoverTrigger>
							<PopoverContent className="p-4 space-y-4 w-auto">
								{pageSizeSelect("w-[220px]")}
								{statusSelect("w-[220px]")}
								{displayTypeSelect("w-[220px]")}
								{deviceTypeSelect("w-[220px]")}
							</PopoverContent>
						</Popover>

						{clearFiltersButton}
						{loadingIndicator}
					</div>
				</div>
			</div>
			<div className="rounded-md border">
				<Table>
					<TableHeader>
						{table.getHeaderGroups().map((headerGroup) => (
							<TableRow key={headerGroup.id}>
								{headerGroup.headers.map((header) => (
									<TableHead
										className="px-6 whitespace-nowrap"
										key={header.id}
									>
										{header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
									</TableHead>
								))}
							</TableRow>
						))}
					</TableHeader>
					<TableBody>
						{showSkeleton ? (
							Array.from({ length: pageSize }, (_, index) => (
								<TableRow
									key={`skeleton-${index}`}
									className={ROW_HEIGHT_CLASS}
								>
									<TableCell colSpan={visibleColumnCount}>
										<Skeleton className="h-6 my-1 mx-1" />
									</TableCell>
								</TableRow>
							))
						) : rows.length ? (
							rows.map((row) => (
								<TableRow
									key={row.id}
									className={ROW_HEIGHT_CLASS}
									data-state={row.getIsSelected() && "selected"}
								>
									{row.getVisibleCells().map((cell) => (
										<TableCell
											key={cell.id}
											className="px-6"
										>
											{flexRender(cell.column.columnDef.cell, cell.getContext())}
										</TableCell>
									))}
								</TableRow>
							))
						) : (
							<TableRow className={cn(ROW_HEIGHT_CLASS, "hover:bg-transparent")}>
								<TableCell
									colSpan={visibleColumnCount}
									className="text-center text-muted-foreground"
								>
									{tPagination("noResults")}
								</TableCell>
							</TableRow>
						)}
						{Array.from({ length: fillerRowCount }, (_, index) => (
							<TableRow
								key={`filler-${index}`}
								aria-hidden="true"
								className={cn(ROW_HEIGHT_CLASS, "border-0 hover:bg-transparent")}
							>
								<TableCell colSpan={visibleColumnCount} />
							</TableRow>
						))}
					</TableBody>
				</Table>
			</div>
		</div>
	);
}
