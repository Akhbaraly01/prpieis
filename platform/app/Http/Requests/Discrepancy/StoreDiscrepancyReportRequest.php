<?php

namespace App\Http\Requests\Discrepancy;

use Illuminate\Foundation\Http\FormRequest;

class StoreDiscrepancyReportRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // Any authenticated or unauthenticated user can report
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        // Guests report without an account, so reviewers need a contact
        // channel: name + email are required only for unauthenticated posts.
        $isGuest = $this->user() === null;

        return [
            'election_id' => ['required', 'exists:elections,id'],
            'polling_unit_id' => ['required', 'exists:polling_units,id'],
            'reported_by_name' => [$isGuest ? 'required' : 'nullable', 'string', 'max:120'],
            'reported_by_email' => [$isGuest ? 'required' : 'nullable', 'email', 'max:190'],
            'description' => ['required', 'string', 'min:10', 'max:5000'],
            'agent_reported_votes' => ['nullable', 'array'],
            'agent_reported_votes.*' => ['nullable', 'integer', 'min:0'],
            'inec_reported_votes' => ['nullable', 'array'],
            'inec_reported_votes.*' => ['nullable', 'integer', 'min:0'],
            'evidence_files' => ['nullable', 'array'],
            'evidence_files.*' => ['nullable', 'string'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'election_id.required' => 'Please select an election.',
            'election_id.exists' => 'The selected election does not exist.',
            'polling_unit_id.required' => 'Please select a polling unit.',
            'polling_unit_id.exists' => 'The selected polling unit does not exist.',
            'reported_by_name.required' => 'Please enter your full name so reviewers can follow up.',
            'reported_by_email.required' => 'Please enter your email address so reviewers can follow up.',
            'reported_by_email.email' => 'Please enter a valid email address.',
            'description.required' => 'Please describe the discrepancy.',
            'description.min' => 'The description must be at least 10 characters.',
            'description.max' => 'The description may not be greater than 5000 characters.',
        ];
    }
}
