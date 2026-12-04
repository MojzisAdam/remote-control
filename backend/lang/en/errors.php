<?php

return [
    // Generic HTTP errors, used by the API exception renderer (see App\Exceptions\ApiExceptionRenderer)
    'bad_request' => 'The request could not be processed. Please check the entered data and try again.',
    'unauthenticated' => 'You are not logged in or your session has expired. Please log in again.',
    'forbidden' => 'You do not have permission to perform this action.',
    'not_found' => 'The requested item was not found. It may have been deleted, or you no longer have access to it.',
    'method_not_allowed' => 'This action is not supported by the server.',
    'request_timeout' => 'The server took too long to respond. Please try again.',
    'conflict' => 'The data was changed in the meantime. Please refresh the page and try again.',
    'payload_too_large' => 'The submitted data is too large.',
    'session_expired' => 'Your session with the server has expired. Please refresh the page and try again.',
    'unprocessable' => 'The provided data is invalid. Please check your input.',
    'too_many_requests' => 'Too many requests in a short time. Please wait a moment and try again.',
    'too_many_requests_seconds' => '{1} Too many requests in a short time. Please try again in 1 second.|[2,*] Too many requests in a short time. Please try again in :count seconds.',
    'too_many_requests_minutes' => '{1} Too many requests in a short time. Please try again in 1 minute.|[2,*] Too many requests in a short time. Please try again in :count minutes.',
    'server_error' => 'An unexpected error occurred on the server. Please try again later. If the problem persists, contact the administrator.',
    'service_unavailable' => 'The service is temporarily unavailable, possibly due to maintenance. Please try again in a few minutes.',
    'generic' => 'Something went wrong. Please try again later.',

    // Access middleware
    'insufficient_permission' => 'Your account does not have the permission required for this action.',
    'insufficient_role' => 'Your account role does not allow this action.',
];
