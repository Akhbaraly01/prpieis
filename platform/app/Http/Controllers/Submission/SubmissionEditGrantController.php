<?php

namespace App\Http\Controllers\Submission;

use App\Enums\Permission;
use App\Enums\SubmissionStatus;
use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\ResultSubmission;
use App\Models\SubmissionEditGrant;
use App\Models\User;
use App\Support\AuditLogger;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class SubmissionEditGrantController extends Controller
{
    public function store(Request $request, ResultSubmission $submission): RedirectResponse
    {
        $user = $request->user();
        abort_unless(
            $user !== null && $user->hasPermission(Permission::SubmissionsManage),
            403,
            'Only administrators can grant submission edit access.',
        );

        if ($submission->status !== SubmissionStatus::Pending) {
            throw ValidationException::withMessages([
                'submission' => 'Only pending submissions can be edited.',
            ]);
        }

        $validated = $request->validate([
            'user_id' => ['required', 'integer', Rule::exists('users', 'id')],
            'expires_at' => ['required', 'date', 'after:now'],
        ]);

        $target = User::query()->findOrFail($validated['user_id']);
        $targetRole = $target->activeRole();

        if (! $target->isActive() || ! in_array($targetRole?->value, [UserRole::Agent->value, UserRole::SuperAgent->value], true)) {
            throw ValidationException::withMessages([
                'user_id' => 'Edit access can only be granted to an active agent or ward head.',
            ]);
        }

        $expiresAt = Carbon::parse($validated['expires_at']);

        $grant = DB::transaction(function () use ($submission, $target, $expiresAt, $user): SubmissionEditGrant {
            ResultSubmission::query()->whereKey($submission->id)->lockForUpdate()->first();

            $existing = $submission->editGrants()
                ->where('user_id', $target->id)
                ->lockForUpdate()
                ->first();

            if ($existing !== null && $existing->isRevoked()) {
                throw ValidationException::withMessages([
                    'user_id' => 'This agent\'s edit access for this submission was revoked and cannot be granted again.',
                ]);
            }

            $anotherActive = $submission->editGrants()
                ->active()
                ->where('user_id', '!=', $target->id)
                ->exists();

            if ($anotherActive) {
                throw ValidationException::withMessages([
                    'user_id' => 'Another agent already holds an active edit grant for this submission. Revoke it before granting a new one.',
                ]);
            }

            if ($existing !== null) {
                if ($existing->isActive()) {
                    throw ValidationException::withMessages([
                        'user_id' => 'This agent already holds an active edit grant for this submission.',
                    ]);
                }

                $existing->forceFill([
                    'granted_by' => $user->id,
                    'expires_at' => $expiresAt,
                ])->save();

                $grant = $existing;
            } else {
                $grant = $submission->editGrants()->create([
                    'user_id' => $target->id,
                    'granted_by' => $user->id,
                    'expires_at' => $expiresAt,
                ]);
            }

            AuditLogger::record(
                'submission.edit_granted',
                $submission,
                null,
                [
                    'grant_id' => $grant->id,
                    'user_id' => $target->id,
                    'expires_at' => $expiresAt->toIso8601String(),
                ],
                $user->id,
            );

            return $grant;
        });

        return back()->with(
            'success',
            "Temporary edit access granted to {$target->fullName()} until {$grant->expires_at->toDayDateTimeString()}."
        );
    }

    public function destroy(Request $request, ResultSubmission $submission, SubmissionEditGrant $grant): RedirectResponse
    {
        $user = $request->user();
        abort_unless(
            $user !== null && $user->hasPermission(Permission::SubmissionsManage),
            403,
            'Only administrators can revoke submission edit access.',
        );

        abort_unless($grant->submission_id === $submission->id, 404);

        if ($grant->isRevoked()) {
            return back()->with('success', 'Edit access was already revoked.');
        }

        $grant->forceFill([
            'revoked_at' => now(),
            'revoked_by' => $user->id,
        ])->save();

        AuditLogger::record(
            'submission.edit_revoked',
            $submission,
            null,
            [
                'grant_id' => $grant->id,
                'user_id' => $grant->user_id,
            ],
            $user->id,
        );

        return back()->with('success', 'Edit access revoked. This agent can no longer edit this submission.');
    }
}
