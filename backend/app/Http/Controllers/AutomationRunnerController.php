<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\Automation;
use App\Models\AutomationLog;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;

class AutomationRunnerController extends Controller
{
    /**
     * Get all active automations for the runner to process
     */
    public function getActiveAutomations(): JsonResponse
    {
        $automations = Automation::enabled()
            ->with(['triggers', 'conditions', 'actions', 'user:id,email'])
            ->get()
            ->map(function ($automation) {
                // Get all execution paths for path-aware execution
                $executionPaths = [];
                $flowValid = false;
                $validationErrors = [];

                try {
                    // Validate flow first
                    $validationErrors = $automation->validateFlow();
                    $flowValid = empty($validationErrors);

                    if ($flowValid) {
                        $runModes = $this->actionRunModes($automation);
                        $allPaths = $automation->getAllExecutionPaths();
                        foreach ($allPaths as $pathId => $pathData) {
                            $executionPaths[$pathId] = [
                                'trigger' => $pathData['trigger'] ? [
                                    'id' => $pathData['trigger']->id,
                                    'type' => $pathData['trigger']->type,
                                    'time_at' => $pathData['trigger']->time_at ? (is_string($pathData['trigger']->time_at) ? substr($pathData['trigger']->time_at, 0, 5) : $pathData['trigger']->time_at->format('H:i')) : null,
                                    'days_of_week' => $pathData['trigger']->days_of_week,
                                    'interval_seconds' => $pathData['trigger']->interval_seconds,
                                    'mqtt_topic' => $pathData['trigger']->mqtt_topic,
                                    'mqtt_payload' => $pathData['trigger']->mqtt_payload,
                                    'device_id' => $pathData['trigger']->device_id,
                                    'field' => $pathData['trigger']->field,
                                    'operator' => $pathData['trigger']->operator,
                                    'value' => $pathData['trigger']->value,
                                ] : null,
                                'conditions' => $pathData['conditions']->map(function ($condition) {
                                    return [
                                        'id' => $condition->id,
                                        'type' => $condition->type,
                                        'device_id' => $condition->device_id,
                                        'field' => $condition->field,
                                        'operator' => $condition->operator,
                                        'value' => $condition->value,
                                        'time_at' => $condition->time_at ? (is_string($condition->time_at) ? substr($condition->time_at, 0, 5) : $condition->time_at->format('H:i')) : null,
                                        'days_of_week' => $condition->days_of_week,
                                    ];
                                })->toArray(),
                                'actions' => $pathData['actions']->map(function ($action) use ($runModes, $automation) {
                                    return [
                                        'id' => $action->id,
                                        'type' => $action->type,
                                        'mqtt_topic' => $action->mqtt_topic,
                                        'mqtt_payload' => $action->mqtt_payload,
                                        'device_id' => $action->device_id,
                                        'field' => $action->field,
                                        'value' => $action->value,
                                        'notification_title' => $action->notification_title,
                                        'notification_message' => $action->notification_message,
                                        // Notifications go to the automation's owner
                                        'user_id' => $automation->user_id,
                                        // "once": run when the conditions become met, then wait until they stop
                                        // being met; "always": run on every trigger while they are met
                                        'run_mode' => $runModes[$action->id] ?? Automation::RUN_MODE_ONCE,
                                    ];
                                })->toArray(),
                                'path_nodes' => $pathData['path'],
                                'is_independent_branch' => true,
                            ];
                        }
                    }
                } catch (\Exception $e) {
                    logger()->error("Failed to parse execution paths for automation {$automation->id}: " . $e->getMessage());
                    $validationErrors[] = 'Failed to parse execution paths: ' . $e->getMessage();
                }

                return [
                    'id' => $automation->id,
                    'name' => $automation->name,
                    'user_id' => $automation->user_id,
                    'user_email' => $automation->user->email,
                    'flow_metadata' => $automation->flow_metadata,
                    'flow_valid' => $flowValid,
                    'validation_errors' => $validationErrors,
                    'execution_paths' => $executionPaths,
                ];
            });

        return response()->json([
            'automations' => $automations,
            'timestamp' => now()->toISOString(),
            'count' => $automations->count(),
        ]);
    }

    /**
     * Run mode of each action, keyed by action id. It is kept in the action node's data in the
     * automation's flow_metadata.
     */
    private function actionRunModes(Automation $automation): array
    {
        $runModes = [];
        foreach ($automation->flow_metadata['nodes'] ?? [] as $node) {
            $actionId = $node['data']['entityId'] ?? null;
            if (!$actionId && preg_match('/^action-(\d+)$/', $node['id'] ?? '', $matches)) {
                $actionId = (int) $matches[1];
            }
            $runMode = $node['data']['run_mode'] ?? null;
            if ($actionId && in_array($runMode, Automation::RUN_MODES, true)) {
                $runModes[$actionId] = $runMode;
            }
        }

        return $runModes;
    }

    /**
     * The runner sends times with a UTC offset; store them in the app's timezone like now() does.
     * (Stored as sent, a time with an offset other than the app's was off by that difference.)
     */
    private function toAppTime(?string $time): Carbon
    {
        return $time ? Carbon::parse($time)->setTimezone(config('app.timezone')) : now();
    }

    /**
     * Log automation execution result from the runner
     */
    public function logExecution(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'automation_id' => 'required|integer|exists:automations,id',
            'status' => 'required|in:success,failed,skipped,partial,warning',
            'details' => 'nullable|string|max:1000',
            'executed_at' => 'nullable|date',
        ]);

        try {
            $log = AutomationLog::create([
                'automation_id' => $validated['automation_id'],
                'executed_at' => $this->toAppTime($validated['executed_at'] ?? null),
                'status' => $validated['status'],
                'details' => $validated['details'],
            ]);

            return response()->json([
                'message' => 'Execution logged successfully',
                'log_id' => $log->id,
            ], 201);
        } catch (\Exception $e) {
            Log::error('Failed to log automation execution', [
                'automation_id' => $validated['automation_id'],
                'error' => $e->getMessage(),
            ]);

            return response()->json([
                'error' => 'Failed to log execution',
            ], 500);
        }
    }

    /**
     * Log multiple automation executions in batch
     */
    public function logBatchExecution(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'executions' => 'required|array|max:100',
            'executions.*.automation_id' => 'required|integer|exists:automations,id',
            'executions.*.status' => 'required|in:success,failed,skipped,partial,warning',
            'executions.*.details' => 'nullable|string|max:1000',
            'executions.*.executed_at' => 'nullable|date',
        ]);

        $logsCreated = 0;
        $errors = [];

        foreach ($validated['executions'] as $index => $execution) {
            try {
                AutomationLog::create([
                    'automation_id' => $execution['automation_id'],
                    'executed_at' => $this->toAppTime($execution['executed_at'] ?? null),
                    'status' => $execution['status'],
                    'details' => $execution['details'] ?? null,
                ]);
                $logsCreated++;
            } catch (\Exception $e) {
                $errors[] = [
                    'index' => $index,
                    'automation_id' => $execution['automation_id'],
                    'error' => $e->getMessage(),
                ];
            }
        }

        return response()->json([
            'message' => 'Batch execution logged',
            'successful' => $logsCreated,
            'failed' => count($errors),
            'errors' => $errors,
        ]);
    }

    /**
     * Store the latest check of each automation (the trigger fired and the conditions were
     * evaluated). Checks are not logged; the web shows the last one so the user can see that the
     * automation is working. Kept in the cache, latest result per automation.
     */
    public function reportChecks(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'checks' => 'required|array|max:500',
            'checks.*.automation_id' => 'required|integer',
            'checks.*.result' => 'required|in:' . implode(',', Automation::CHECK_RESULTS),
            'checks.*.checked_at' => 'required|date',
        ]);

        $existingIds = Automation::whereIn('id', collect($validated['checks'])->pluck('automation_id'))->pluck('id')->flip();

        $stored = 0;
        foreach ($validated['checks'] as $check) {
            if (!$existingIds->has($check['automation_id'])) {
                continue;
            }

            Cache::forever(Automation::lastCheckCacheKey($check['automation_id']), [
                'result' => $check['result'],
                'checked_at' => Carbon::parse($check['checked_at'])->toISOString(),
            ]);
            $stored++;
        }

        return response()->json(['stored' => $stored]);
    }

    /**
     * Get comprehensive device information for automation runner
     */
    public function getDevicesData(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'device_ids' => 'required|array',
            'device_ids.*' => 'string|exists:devices,id',
        ]);

        $devices = \App\Models\Device::with(['type', 'data', 'description'])
            ->whereIn('id', $validated['device_ids'])
            ->get()
            ->map(function ($device) {
                return [
                    'id' => $device->id,
                    'device_id' => $device->id,
                    'device_type_id' => $device->device_type_id,
                    'display_type' => $device->display_type,
                    'ip' => $device->ip,
                    'last_activity' => $device->last_activity?->toISOString(),
                    'online' => $device->last_activity && $device->last_activity->diffInMinutes() < 5,
                    'error_code' => $device->error_code,
                    'script_version' => $device->script_version,
                    'fw_version' => $device->fw_version,
                ];
            });

        return response()->json([
            'devices' => $devices,
            'timestamp' => now()->toISOString(),
            'count' => $devices->count(),
        ]);
    }

    /**
     * Health check endpoint for the runner
     */
    public function health(): JsonResponse
    {
        try {
            // Simple database connectivity check
            // DB::connection()->getPdo();

            return response()->json([
                'status' => 'ok',
                'timestamp' => now()->toISOString(),
                'service' => 'automation-runner-api'
            ], 200);
        } catch (\Exception $e) {
            return response()->json([
                'status' => 'error',
                'error' => 'Database connection failed',
                'timestamp' => now()->toISOString(),
                'service' => 'automation-runner-api'
            ], 500);
        }
    }
}