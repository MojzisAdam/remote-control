<?php

namespace App\Http\Resources\Concerns;

/**
 * mbp gateways (display type 3) store 255 for a temperature sensor that is not connected
 * (like -128 on CIM); charts and tables must show such a value as missing.
 */
trait FiltersInvalidMbpTemperature
{
    public const INVALID_MBP_TEMPERATURE = 255;

    protected function validTemperature($value)
    {
        return ($value === null || $value == self::INVALID_MBP_TEMPERATURE) ? null : $value;
    }
}
