<?php

namespace App\Exceptions;

use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Http\Exceptions\ThrottleRequestsException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Symfony\Component\HttpKernel\Exception\MethodNotAllowedHttpException;
use Throwable;

/**
 * Renders API errors with messages in the request's locale.
 *
 * Laravel's own exception messages ("Unauthenticated.", "Too Many Attempts.",
 * "No query results for model [...]", "Server Error", ...) are English only and
 * reach the user verbatim. Messages that code set on purpose, for example
 * abort(403, __('devices.permission_denied')) or a policy's Response::deny('...'),
 * are kept as they are.
 */
class ApiExceptionRenderer
{
    private const STATUS_MESSAGES = [
        400 => 'errors.bad_request',
        401 => 'errors.unauthenticated',
        403 => 'errors.forbidden',
        404 => 'errors.not_found',
        405 => 'errors.method_not_allowed',
        408 => 'errors.request_timeout',
        409 => 'errors.conflict',
        413 => 'errors.payload_too_large',
        419 => 'errors.session_expired',
        422 => 'errors.unprocessable',
        429 => 'errors.too_many_requests',
        500 => 'errors.server_error',
        503 => 'errors.service_unavailable',
    ];

    private const DEFAULT_AUTHORIZATION_MESSAGE = 'This action is unauthorized.';

    public static function render(Throwable $e, Request $request): ?JsonResponse
    {
        if (!$request->is('api/*') && !$request->expectsJson()) {
            return null;
        }

        // These already have localized messages (validation lang files) or a ready-made response.
        if ($e instanceof ValidationException || $e instanceof HttpResponseException) {
            return null;
        }

        if ($e instanceof AuthenticationException) {
            return response()->json(['message' => __('errors.unauthenticated')], 401);
        }

        if ($e instanceof ThrottleRequestsException) {
            $headers = $e->getHeaders();
            $retryAfter = (int) ($headers['Retry-After'] ?? 0);

            return response()->json([
                'message' => self::throttleMessage($retryAfter),
                'retry_after' => $retryAfter ?: null,
            ], 429, $headers);
        }

        if ($e instanceof HttpExceptionInterface) {
            $status = $e->getStatusCode();
            $message = self::hasFrameworkMessage($e) ? self::messageForStatus($status) : $e->getMessage();

            return response()->json(['message' => $message], $status, $e->getHeaders());
        }

        // Unexpected exceptions: keep Laravel's detailed debug output for developers.
        if (config('app.debug')) {
            return null;
        }

        return response()->json(['message' => __('errors.server_error')], 500);
    }

    private static function hasFrameworkMessage(HttpExceptionInterface $e): bool
    {
        $message = trim($e->getMessage());
        $previous = $e->getPrevious();

        if ($message === '' || $message === (Response::$statusTexts[$e->getStatusCode()] ?? null)) {
            return true;
        }

        if ($e instanceof MethodNotAllowedHttpException) {
            return true;
        }

        // Router 404: "The route api/foo could not be found."
        if (str_starts_with($message, 'The route ')) {
            return true;
        }

        // Exceptions converted by Laravel (ModelNotFound, TokenMismatch, ...) carry the original as previous.
        // A policy denial with a custom message is the one case worth keeping.
        if ($previous instanceof AuthorizationException) {
            return $message === self::DEFAULT_AUTHORIZATION_MESSAGE;
        }

        return $previous !== null;
    }

    private static function messageForStatus(int $status): string
    {
        if (isset(self::STATUS_MESSAGES[$status])) {
            return __(self::STATUS_MESSAGES[$status]);
        }

        return $status >= 500 ? __('errors.server_error') : __('errors.generic');
    }

    private static function throttleMessage(int $retryAfter): string
    {
        if ($retryAfter <= 0) {
            return __('errors.too_many_requests');
        }

        if ($retryAfter < 60) {
            return trans_choice('errors.too_many_requests_seconds', $retryAfter);
        }

        return trans_choice('errors.too_many_requests_minutes', (int) ceil($retryAfter / 60));
    }
}
