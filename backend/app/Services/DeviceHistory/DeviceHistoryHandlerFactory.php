<?php

namespace App\Services\DeviceHistory;

use App\Models\Device;
use InvalidArgumentException;

/**
 * devices.display_type says which protocol / UI / history table a device uses
 * (devices.device_type_id says what the device is, e.g. "cim", "daitsu", "midea"):
 *
 *   '1' = CIM firmware on a Raspberry Pi (MQTT cim/v1)          -> device_history (standard)
 *   '2' = CIM on an AMiT controller (MQTT /amit_cim)            -> device_history (standard)
 *   '3' = mbp gateway, Midea-based protocol (MQTT mbp/v1)       -> device_history_daitsu,
 *         for every controller model (Daitsu Space II, Midea Nature R290)
 *
 * The stored values never change; the frontend names them in utils/displayTypeUtils.ts.
 */
class DeviceHistoryHandlerFactory
{
    /**
     * Create a device history handler based on device display type
     */
    public static function make(Device $device): DeviceHistoryHandlerInterface
    {
        return match ($device->display_type) {
            '3' => new MbpDeviceHistoryHandler(),
            '1', '2' => new StandardDeviceHistoryHandler(),
            default => throw new InvalidArgumentException("Unsupported device display type: {$device->display_type}")
        };
    }

    /**
     * Create a device history handler based on device display type string
     */
    public static function makeFromType(string $deviceDisplayType): DeviceHistoryHandlerInterface
    {
        return match ($deviceDisplayType) {
            '3' => new MbpDeviceHistoryHandler(),
            '1', '2' => new StandardDeviceHistoryHandler(),
            default => throw new InvalidArgumentException("Unsupported device display type: {$deviceDisplayType}")
        };
    }
}