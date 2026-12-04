<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Replaces the single last visited device with a short history (most recent first), so the dashboard
 * can show several recently used devices. The user picks how many with lastVisitedDeviceCount.
 */
return new class extends Migration {
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->json('lastVisitedDeviceIds')->nullable()->after('lastVisitedDeviceId');
            $table->unsignedTinyInteger('lastVisitedDeviceCount')->default(1)->after('lastVisitedDeviceIds');
        });

        // Keep each user's current last visited device as the first entry of the new history.
        DB::table('users')
            ->whereNotNull('lastVisitedDeviceId')
            ->chunkById(500, function ($users) {
                foreach ($users as $user) {
                    DB::table('users')
                        ->where('id', $user->id)
                        ->update(['lastVisitedDeviceIds' => json_encode([$user->lastVisitedDeviceId])]);
                }
            });

        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn('lastVisitedDeviceId');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('lastVisitedDeviceId')->nullable()->after('displayLastVisitedDevice');
        });

        DB::table('users')
            ->whereNotNull('lastVisitedDeviceIds')
            ->chunkById(500, function ($users) {
                foreach ($users as $user) {
                    $ids = json_decode($user->lastVisitedDeviceIds, true);
                    if (is_array($ids) && count($ids) > 0) {
                        DB::table('users')
                            ->where('id', $user->id)
                            ->update(['lastVisitedDeviceId' => $ids[0]]);
                    }
                }
            });

        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['lastVisitedDeviceIds', 'lastVisitedDeviceCount']);
        });
    }
};
