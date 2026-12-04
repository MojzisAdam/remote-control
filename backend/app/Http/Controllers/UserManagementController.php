<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\User;
use App\Actions\Fortify\CreateNewUser;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use App\Http\Resources\UserResource;
use App\Http\Resources\DeviceResource;
use App\Models\Device;

class UserManagementController extends Controller
{
    protected $createNewUser;
    public function __construct(CreateNewUser $createNewUser)
    {
        $this->createNewUser = $createNewUser;
    }
    public function index(Request $request)
    {
        $query = User::query();

        if ($request->filled('search')) {
            $query->where('email', 'like', '%' . $request->search . '%')
                ->orWhere('first_name', 'like', '%' . $request->search . '%')
                ->orWhere('last_name', 'like', '%' . $request->search . '%');
        }

        if ($request->filled('sorting')) {
            foreach (explode(',', $request->sorting) as $sort) {
                [$column, $direction] = explode(':', $sort);
                $query->orderBy($column, $direction);
            }
        }

        $users = $query->paginate($request->get('pageSize', 10));

        return UserResource::collection($users);
    }

    public function store(Request $request)
    {
        $input = $request->input();
        $user = $this->createNewUser->create($input);
        $user->email_verified_at = now();
        $user->save();

        $user->syncRoles([]);
        $user->syncPermissions([]);

        if (isset($input['roles']) && !empty($input['roles'])) {
            $roleName = is_array($input['roles']) ? $input['roles'][0] : $input['roles'];
            $user->roles()->detach();
            $user->assignRole($roleName);
        }

        if (isset($input['permissions'])) {
            foreach ($input['permissions'] as $permission) {
                $user->givePermissionTo($permission);
            }
        }

        return response()->json(new UserResource($user), 201);
    }

    public function update(Request $request, User $user)
    {
        $input = $request->input();

        Validator::make($input, [
            'first_name' => ['required', 'string', 'max:255'],
            'last_name' => ['required', 'string', 'max:255'],
            'email' => [
                'required',
                'string',
                'email',
                'max:255',
                Rule::unique('users')->ignore($user->id),
            ],
        ])->validateWithBag('updateProfileInformation');

        $user->forceFill([
            'first_name' => $input['first_name'],
            'last_name' => $input['last_name'],
            'email' => $input['email'],
        ])->save();

        $user->syncRoles([]);
        $user->syncPermissions([]);

        if (isset($input['roles']) && !empty($input['roles'])) {
            $roleName = is_array($input['roles']) ? $input['roles'][0] : $input['roles'];
            $user->roles()->detach();
            $user->assignRole($roleName);
        }

        if (isset($input['permissions'])) {
            foreach ($input['permissions'] as $permission) {
                $user->givePermissionTo($permission);
            }
        }

        return new UserResource($user);
    }

    public function destroy(User $user)
    {
        $user->delete();

        return response()->json(null, 204);
    }

    // Move the device to the front of the user's recently visited devices
    public function updateLastVisitedDevice(Request $request)
    {
        $request->validate([
            'device_id' => 'required|exists:devices,id',
        ]);

        $user = Auth::user();

        $user->pushLastVisitedDevice($request->device_id);
        $user->save();

        return response()->json([
            'status' => 'success',
            'message' => __('users.last_visited_device_updated'),
            'lastVisitedDeviceIds' => $user->lastVisitedDeviceIds,
        ]);
    }

    // Details of the recently visited devices the user chose to show, most recent first
    public function getLastVisitedDevice()
    {
        $user = Auth::user();

        $ids = array_slice($user->lastVisitedDeviceIds ?? [], 0, $user->lastVisitedDeviceCount ?? 1);

        if (empty($ids)) {
            return response()->json([
                'status' => 'error',
                'message' => __('users.no_last_visited_device'),
            ], 404);
        }

        $devices = Device::whereIn('id', $ids)->get()->keyBy('id');
        $ordered = collect($ids)->map(fn ($id) => $devices->get($id))->filter()->values();

        return response()->json([
            'status' => 'success',
            'lastVisitedDevices' => DeviceResource::collection($ordered),
        ]);
    }

    // Save whether recently visited devices are shown on the dashboard and how many
    public function updateLastVisitedSettings(Request $request)
    {
        $validated = $request->validate([
            'displayLastVisitedDevice' => 'sometimes|boolean',
            'lastVisitedDeviceCount' => 'sometimes|integer|min:1|max:' . User::MAX_LAST_VISITED_DEVICES,
        ]);

        $user = Auth::user();
        $user->fill($validated);
        $user->save();

        return response()->json([
            'status' => 'success',
            'message' => __('users.last_visited_settings_updated'),
            'displayLastVisitedDevice' => (bool) $user->displayLastVisitedDevice,
            'lastVisitedDeviceCount' => $user->lastVisitedDeviceCount,
        ]);
    }

    public function getLastVisitedSettings()
    {
        $user = Auth::user();

        return response()->json([
            'status' => 'success',
            'displayLastVisitedDevice' => (bool) $user->displayLastVisitedDevice,
            'lastVisitedDeviceCount' => $user->lastVisitedDeviceCount ?? 1,
        ]);
    }

    public function resetPassword(Request $request, User $user)
    {
        $request->validate([
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ]);

        $user->forceFill([
            'password' => Hash::make($request->password),
            'force_password_change' => true,
        ])->save();

        return response()->json([
            'status' => 'success',
            'message' => __('users.password_reset'),
        ]);
    }
}