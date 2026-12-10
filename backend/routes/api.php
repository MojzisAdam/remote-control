<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\UserManagementController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\DeviceController;
use App\Http\Controllers\HistoryController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\RemoteControlApiController;
use App\Http\Controllers\RpiController;
use App\Http\Controllers\AutomationController;
use App\Http\Controllers\AutomationRunnerController;
use App\Http\Controllers\DeviceTypeController;
use App\Http\Controllers\LogPruneController;


Route::middleware(['auth:sanctum', 'throttle:api'])->group(function () {
    Route::get('/user', [AuthController::class, 'user']);
    Route::put('/user/language', [AuthController::class, 'updateLanguage']);
    Route::get('/user/check-force-password-change', [AuthController::class, 'checkForcePasswordChange']);
    Route::post('/user/update-password', [AuthController::class, 'updateUserPassword']);
    Route::get('/devices', [DeviceController::class, 'listUserDevices']);
    Route::post('/devices/add', [DeviceController::class, 'addDevice']);
    Route::get('/devices/favorites', [DeviceController::class, 'getFavoriteDevices']);
    Route::get('/devices/status-summary', [DeviceController::class, 'getDeviceStatusSummary']);
    Route::post('/devices/update-favourite-order', [DeviceController::class, 'updateFavouriteOrder']);

    Route::put('/user/last-visited-device', [UserManagementController::class, 'updateLastVisitedDevice']);
    Route::get('/user/last-visited-device', [UserManagementController::class, 'getLastVisitedDevice']);
    Route::put('/user/last-visited-settings', [UserManagementController::class, 'updateLastVisitedSettings']);
    Route::get('/user/last-visited-settings', [UserManagementController::class, 'getLastVisitedSettings']);

    Route::get('/device-types', [DeviceTypeController::class, 'index']);
    Route::get('/device-types/{id}', [DeviceTypeController::class, 'show']);
    Route::get('/device-types/{typeId}/devices', [DeviceTypeController::class, 'getDevices']);
    Route::get('/devices/{deviceId}/capabilities', [DeviceTypeController::class, 'getDeviceCapabilities']);
});

Route::middleware(['auth:sanctum', 'throttle:notifications'])->group(function () {
    Route::get('/notifications', [NotificationController::class, 'getUserNotifications']);
    Route::put('/notifications/{notificationId}/mark-as-seen', [NotificationController::class, 'markNotificationAsSeen']);
    Route::get('/notifications/unseen', [NotificationController::class, 'getUnseenNotifications']);
    Route::put('/notifications/mark-all-seen', [NotificationController::class, 'markAllNotificationsAsSeen']);
});

Route::middleware(['auth:sanctum', 'throttle:api', 'permission:manage-automations'])->group(function () {
    Route::get('/automations/stats', [AutomationController::class, 'stats']);
    Route::apiResource('automations', AutomationController::class);
    Route::put('/automations/{automation}/toggle', [AutomationController::class, 'toggle']);
    Route::get('/automations/{automation}/logs', [AutomationController::class, 'logs']);
    Route::get('/automations/{automation}/logs/stats', [AutomationController::class, 'logsStats']);
});


Route::middleware(['auth:sanctum', 'throttle:admin', 'permission:manage-device-types'])->group(function () {
    Route::post('/device-types', [DeviceTypeController::class, 'store']);
    Route::put('/device-types/{id}', [DeviceTypeController::class, 'update']);
    Route::patch('/device-types/{id}', [DeviceTypeController::class, 'update']);
    Route::delete('/device-types/{id}', [DeviceTypeController::class, 'destroy']);
});

Route::middleware(['auth:sanctum', 'throttle:device-operations', 'device.ownership'])->group(function () {
    Route::get('/devices/{deviceId}', [DeviceController::class, 'getUserDevice']);
    Route::put('/devices/{deviceId}', [DeviceController::class, 'updateUserDevice']);
    Route::delete('/devices/{deviceId}', [DeviceController::class, 'removeUserDevice']);
    Route::put('/devices/{deviceId}/description', [DeviceController::class, 'updateDeviceDescription']);

    Route::get('/notifications/device/{deviceId}', [NotificationController::class, 'getDeviceNotifications']);
    Route::put('/notifications/device/{deviceId}/mark-all-seen', [NotificationController::class, 'markDeviceNotificationsAsSeen']);

    Route::post('/remote-control/{deviceId}/start-session', [RemoteControlApiController::class, 'startSession']);
    Route::get('/remote-control/{deviceId}/check-connection', [RemoteControlApiController::class, 'checkConnection']);
    Route::get('/remote-control/{deviceId}/data', [RemoteControlApiController::class, 'getDeviceData']);
    Route::post('/remote-control/{deviceId}/update-parameter', [RemoteControlApiController::class, 'updateParameter']);
    Route::post('/remote-control/{deviceId}/end-session', [RemoteControlApiController::class, 'endSession']);

    Route::post('/device/{deviceId}/log-parameter-change', [DeviceController::class, 'logParameterChange']);
    Route::get('/device/{deviceId}/parameter-logs', [DeviceController::class, 'getParameterLogs']);

    Route::put('/devices/{deviceId}/versions', [DeviceController::class, 'updateVersions']);
});

Route::middleware(['auth:sanctum', 'throttle:history', 'device.ownership'])->group(function () {
    Route::get('/device-history/{deviceId}', [HistoryController::class, 'getDeviceHistory']);
    Route::post('/device-history/{deviceId}/custom-graph', [HistoryController::class, 'getCustomGraphData']);
    Route::get('/temperatures/monthly-average/{deviceId}', [HistoryController::class, 'getMonthlyAverageTemperatures']);
});

Route::middleware(['auth:sanctum', 'throttle:api', 'permission:view-history'])->group(function () {
    Route::put('/custom-graphs/{graphId}', [HistoryController::class, 'updateCustomGraph']);
    Route::delete('/custom-graphs/{graphId}', [HistoryController::class, 'deleteCustomGraph']);
});

Route::middleware(['auth:sanctum', 'throttle:history', 'device.ownership', 'permission:view-history'])->group(function () {
    Route::get('/hidden-lines/{deviceId}', [HistoryController::class, 'getHiddenLines']);
    Route::post('/hidden-lines/{deviceId}', [HistoryController::class, 'updateHiddenLines']);
    Route::get('/custom-graphs/{deviceId}', [HistoryController::class, 'getCustomGraphs']);
    Route::post('/custom-graphs/{deviceId}', [HistoryController::class, 'saveCustomGraph']);
    Route::get('/device-history/{deviceId}/paginated', [HistoryController::class, 'paginated']);
});

Route::middleware(['auth:sanctum', 'throttle:admin', 'permission:manage-devices'])->group(function () {
    Route::get('/manage-devices', [DeviceController::class, 'listDevices']);
    Route::get('/manage-devices/summary', [DeviceController::class, 'deviceSummary']);
    Route::get('/devices/{deviceId}/users', [DeviceController::class, 'getDeviceUsers']);
    Route::put('/manage-devices/{deviceId}/description', [DeviceController::class, 'updateDeviceDescription']);
    Route::post('/manage-devices/add', [DeviceController::class, 'addDeviceToList']);
    Route::post('/manage-devices/add-to-user', [DeviceController::class, 'addDeviceToUser']);
});

Route::middleware(['auth:sanctum', 'throttle:admin', 'permission:manage-users'])->group(function () {
    Route::get('/users', [UserManagementController::class, 'index']);
    Route::get('/users/{user}', [UserManagementController::class, 'show']);
    Route::post('/users', [UserManagementController::class, 'store']);
    Route::put('/users/{user}', [UserManagementController::class, 'update']);
    Route::delete('/users/{user}', [UserManagementController::class, 'destroy']);
    Route::post('/users/{user}/reset-password', [UserManagementController::class, 'resetPassword']);
});

Route::post('/devices', [DeviceController::class, 'updateOrCreateDevice'])->middleware(['api_key:device', 'throttle:external-api']);
Route::post('/device-history', [HistoryController::class, 'insertHistory'])->middleware(['api_key:history', 'throttle:external-api']);
Route::post('/device/notify', [NotificationController::class, 'notifyDeviceError'])->middleware(['api_key:notify', 'throttle:bridge-errors']);

// Batched ingest from the MQTT bridges. Both error routes use bridge-errors, so errors are never throttled by history/state traffic.
Route::post('/devices/batch', [DeviceController::class, 'updateOrCreateDeviceBatch'])->middleware(['api_key:device', 'throttle:bridge-batch']);
Route::post('/device-history/batch', [HistoryController::class, 'insertHistoryBatch'])->middleware(['api_key:history', 'throttle:bridge-batch']);
Route::post('/device/notify/batch', [NotificationController::class, 'notifyDeviceErrorBatch'])->middleware(['api_key:notify', 'throttle:bridge-errors']);
Route::post('/logs/prune', LogPruneController::class)->middleware(['api_key:log_prune', 'throttle:log-prune']);

// Automation runner routes
Route::middleware(['api_key:automation_runner', 'throttle:automation-runner'])->group(function () {
    Route::get('/automation-runner/active-automations', [AutomationRunnerController::class, 'getActiveAutomations']);
    Route::post('/automation-runner/log-execution', [AutomationRunnerController::class, 'logExecution']);
    Route::post('/automation-runner/log-batch-execution', [AutomationRunnerController::class, 'logBatchExecution']);
    Route::post('/automation-runner/check-status', [AutomationRunnerController::class, 'reportChecks']);
    Route::post('/automation-runner/devices/data', [AutomationRunnerController::class, 'getDevicesData']);
    Route::get('/automation-runner/health', [AutomationRunnerController::class, 'health']);
    Route::post('/automation-runner/notify', [NotificationController::class, 'notifyAutomation']);

    Route::get('/automation-runner/device-types', [DeviceTypeController::class, 'index']);

    // MQTT topic management routes
    Route::get('/automation-runner/mqtt-topics', [DeviceTypeController::class, 'getAutomationTopics']);
    Route::get('/automation-runner/device-types/automation-enabled', [DeviceTypeController::class, 'getAutomationEnabledDeviceTypes']);
    Route::get('/automation-runner/device-types/{deviceTypeId}/topics', [DeviceTypeController::class, 'getMqttTopics']);
    Route::get('/automation-runner/device-types/{deviceTypeId}/devices-with-topics', [DeviceTypeController::class, 'getDevicesWithTopics']);
});

// Route::post('/261dfg59_4', [RpiController::class, 'handleRequest']);
// Route::post('/261dfg59_4.php', [RpiController::class, 'handleRequest']);