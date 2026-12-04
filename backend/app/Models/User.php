<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Laravel\Fortify\TwoFactorAuthenticatable;

use App\Notifications\ResetPassword as CustomResetPassword;
use App\Notifications\VerifyEmail as CustomVerifyEmail;
use Spatie\Permission\Traits\HasRoles;

class User extends Authenticatable implements MustVerifyEmail
{
    use HasRoles;
    use HasFactory, Notifiable, TwoFactorAuthenticatable;

    /**
     * How many recently visited devices are remembered, and the most a user can choose to show.
     */
    public const MAX_LAST_VISITED_DEVICES = 10;

    protected $fillable = [
        'first_name',
        'last_name',
        'email',
        'password',
        'displayLastVisitedDevice',
        'lastVisitedDeviceIds',
        'lastVisitedDeviceCount',
        'preferred_language',
        'force_password_change'
    ];

    public function sendPasswordResetNotification($token)
    {
        $this->notify(new CustomResetPassword($token));
    }

    public function sendEmailVerificationNotification()
    {
        $this->notify(new CustomVerifyEmail());
    }
    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'lastVisitedDeviceIds' => 'array',
            'lastVisitedDeviceCount' => 'integer',
        ];
    }

    /**
     * Move the device to the front of the recently visited list. The full history is kept regardless of
     * lastVisitedDeviceCount, so raising the count shows older entries right away.
     */
    public function pushLastVisitedDevice(string $deviceId): void
    {
        $ids = array_values(array_filter(
            $this->lastVisitedDeviceIds ?? [],
            fn ($id) => $id !== $deviceId
        ));
        array_unshift($ids, $deviceId);

        $this->lastVisitedDeviceIds = array_slice($ids, 0, self::MAX_LAST_VISITED_DEVICES);
    }

    public function setNameAttribute($value)
    {
        $this->attributes['name'] = "{$this->first_name} {$this->last_name}";
    }

    protected static function boot()
    {
        parent::boot();

        static::creating(function ($user) {
            $user->name = "{$user->first_name} {$user->last_name}";
        });

        static::updating(function ($user) {
            $user->name = "{$user->first_name} {$user->last_name}";
        });
    }

    public function devices()
    {
        return $this->belongsToMany(Device::class, 'device_user')
            ->withPivot(['own_name', 'favourite', 'notifications', 'web_notifications', 'favouriteOrder'])
            ->withTimestamps();
    }

    public function notifications()
    {
        return $this->belongsToMany(Notification::class, 'notification_user', 'user_id', 'notification_id')
            ->withPivot('seen')
            ->withTimestamps();
    }

    /**
     * Get device notifications specifically for the user (through the base notifications).
     */
    public function deviceNotifications()
    {
        return $this->notifications()
            ->whereHas('deviceNotification') // Only notifications that have device_notifications record
            ->with([
                'deviceNotification.device', // Eager load: DeviceNotification -> Device
                'notificationType'           // Eager load: Notification -> NotificationType (1 or 2)
            ]);
    }

    /**
     * Get the automations for the user
     */
    public function automations()
    {
        return $this->hasMany(Automation::class);
    }

    /**
     * Check if the user is a super admin.
     * 
     * @return bool
     */
    public function isSuperAdmin()
    {
        return $this->hasRole('superadmin');
    }

}