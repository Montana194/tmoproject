<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;

class SmsGatewayService
{
    private const SETTINGS_FILE = 'sms_gateway_settings.json';

    public function getSettings(): array
    {
        $defaults = [
            'provider' => env('SMS_PROVIDER', ''),
            'api_key' => env('SEMAPHORE_API_KEY', env('SMS_API_KEY', '')),
            'device_id' => env('TEXTBEE_DEVICE_ID', ''),
            'sender_name' => env('SEMAPHORE_SENDER_NAME', ''),
            'custom_url' => env('SMS_CUSTOM_URL', ''),
            'auto_send_on_ticket' => true,
        ];

        try {
            if (Storage::disk('local')->exists(self::SETTINGS_FILE)) {
                $raw = json_decode(Storage::disk('local')->get(self::SETTINGS_FILE), true);
                if (is_array($raw)) {
                    return array_merge($defaults, $raw);
                }
            }
        } catch (\Throwable) {
            // Fallback to defaults
        }

        if (!empty($defaults['api_key']) && empty($defaults['provider'])) {
            $defaults['provider'] = 'semaphore';
        }

        return $defaults;
    }

    public function getPublicSettings(): array
    {
        $settings = $this->getSettings();
        $apiKey = (string) ($settings['api_key'] ?? '');
        $maskedKey = strlen($apiKey) > 8
            ? substr($apiKey, 0, 4) . str_repeat('*', strlen($apiKey) - 8) . substr($apiKey, -4)
            : ($apiKey !== '' ? '********' : '');

        return [
            'provider' => $settings['provider'] ?: 'none',
            'has_api_key' => $apiKey !== '',
            'masked_api_key' => $maskedKey,
            'device_id' => $settings['device_id'] ?? '',
            'sender_name' => $settings['sender_name'] ?? '',
            'custom_url' => $settings['custom_url'] ?? '',
            'auto_send_on_ticket' => (bool) ($settings['auto_send_on_ticket'] ?? true),
            'is_configured' => $this->isConfigured($settings),
        ];
    }

    public function saveSettings(array $input): array
    {
        $current = $this->getSettings();

        $provider = trim((string) ($input['provider'] ?? $current['provider'] ?? ''));
        if ($provider === 'none') {
            $provider = '';
        }

        $newApiKey = isset($input['api_key']) ? trim((string) $input['api_key']) : null;
        // Keep existing API key if masked or omitted
        $apiKey = ($newApiKey !== null && $newApiKey !== '' && !str_contains($newApiKey, '****'))
            ? $newApiKey
            : ($newApiKey === '' ? '' : ($current['api_key'] ?? ''));

        $updated = [
            'provider' => $provider,
            'api_key' => $apiKey,
            'device_id' => trim((string) ($input['device_id'] ?? $current['device_id'] ?? '')),
            'sender_name' => trim((string) ($input['sender_name'] ?? $current['sender_name'] ?? '')),
            'custom_url' => trim((string) ($input['custom_url'] ?? $current['custom_url'] ?? '')),
            'auto_send_on_ticket' => isset($input['auto_send_on_ticket'])
                ? (bool) $input['auto_send_on_ticket']
                : (bool) ($current['auto_send_on_ticket'] ?? true),
        ];

        Storage::disk('local')->put(self::SETTINGS_FILE, json_encode($updated, JSON_PRETTY_PRINT));

        return $this->getPublicSettings();
    }

    public function isConfigured(?array $settings = null): bool
    {
        $s = $settings ?? $this->getSettings();
        $provider = $s['provider'] ?? '';
        $apiKey = trim((string) ($s['api_key'] ?? ''));

        if ($provider === 'textbee') {
            return $apiKey !== '' && trim((string) ($s['device_id'] ?? '')) !== '';
        }
        if (in_array($provider, ['semaphore', 'philsms', 'iprog'], true)) {
            return $apiKey !== '';
        }
        if ($provider === 'custom') {
            return trim((string) ($s['custom_url'] ?? '')) !== '';
        }

        return false;
    }

    public static function normalizePhNumber(string $raw, string $format = 'e164'): string
    {
        $digits = preg_replace('/\D+/', '', $raw);
        if (!$digits) {
            return trim($raw);
        }

        if (str_starts_with($digits, '09') && strlen($digits) === 11) {
            $core = substr($digits, 1); // 9XXXXXXXXX
        } elseif (str_starts_with($digits, '639') && strlen($digits) === 12) {
            $core = substr($digits, 2); // 9XXXXXXXXX
        } elseif (str_starts_with($digits, '9') && strlen($digits) === 10) {
            $core = $digits; // 9XXXXXXXXX
        } else {
            return trim($raw);
        }

        return match ($format) {
            'local' => '0' . $core,
            '63' => '63' . $core,
            default => '+63' . $core,
        };
    }

    /**
     * Send an SMS through the configured live gateway.
     *
     * @return array{ok: bool, provider: string, recipient: string, error?: string, response?: mixed}
     */
    public function send(string $rawRecipient, string $message): array
    {
        $settings = $this->getSettings();
        $provider = $settings['provider'] ?: 'none';
        $apiKey = trim((string) ($settings['api_key'] ?? ''));

        $cleanRecipient = trim($rawRecipient);
        if ($cleanRecipient === '') {
            return [
                'ok' => false,
                'provider' => $provider,
                'recipient' => '',
                'error' => 'Driver phone number is missing.',
            ];
        }

        if (!$this->isConfigured($settings)) {
            return [
                'ok' => false,
                'provider' => 'none',
                'recipient' => self::normalizePhNumber($cleanRecipient, 'local'),
                'error' => 'SMS Gateway is not configured yet. Please connect TextBee (Free Android SIM Gateway), Semaphore, PhilSMS, or IPROG in SMS Gateway Settings, or use the Direct Phone SIM Send option.',
            ];
        }

        try {
            if ($provider === 'textbee') {
                $deviceId = trim((string) $settings['device_id']);
                $recipient = self::normalizePhNumber($cleanRecipient, 'e164');
                $response = Http::timeout(12)
                    ->withHeaders([
                        'x-api-key' => $apiKey,
                        'Content-Type' => 'application/json',
                    ])
                    ->post("https://api.textbee.dev/api/v1/gateway/devices/{$deviceId}/send-sms", [
                        'recipients' => [$recipient],
                        'message' => $message,
                    ]);

                if ($response->successful()) {
                    return [
                        'ok' => true,
                        'provider' => 'TextBee Android SIM Gateway',
                        'recipient' => $recipient,
                        'response' => $response->json(),
                    ];
                }

                return [
                    'ok' => false,
                    'provider' => 'TextBee Android SIM Gateway',
                    'recipient' => $recipient,
                    'error' => 'TextBee Error (' . $response->status() . '): ' . ($response->json('message') ?? $response->body()),
                ];
            }

            if ($provider === 'semaphore') {
                $recipient = self::normalizePhNumber($cleanRecipient, 'local');
                $payload = [
                    'apikey' => $apiKey,
                    'number' => $recipient,
                    'message' => $message,
                ];
                $senderName = trim((string) ($settings['sender_name'] ?? ''));
                if ($senderName !== '' && strtoupper($senderName) !== 'SEMAPHORE') {
                    $payload['sendername'] = $senderName;
                }

                $response = Http::timeout(12)->post('https://api.semaphore.co/api/v4/messages', $payload);
                $json = $response->json();

                if ($response->successful() && !(is_array($json) && isset($json['apikey']))) {
                    return [
                        'ok' => true,
                        'provider' => 'Semaphore PH',
                        'recipient' => $recipient,
                        'response' => $json,
                    ];
                }

                return [
                    'ok' => false,
                    'provider' => 'Semaphore PH',
                    'recipient' => $recipient,
                    'error' => 'Semaphore Error: ' . (is_string($json) ? $json : json_encode($json ?: $response->body())),
                ];
            }

            if ($provider === 'philsms') {
                $recipient = self::normalizePhNumber($cleanRecipient, '63');
                $payload = [
                    'recipient' => $recipient,
                    'type' => 'plain',
                    'message' => $message,
                ];
                $senderName = trim((string) ($settings['sender_name'] ?? ''));
                if ($senderName !== '') {
                    $payload['sender_id'] = $senderName;
                }

                $response = Http::timeout(12)
                    ->withToken($apiKey)
                    ->acceptJson()
                    ->post('https://app.philsms.com/api/v3/sms/send', $payload);

                if ($response->successful() && ($response->json('status') === 'success' || !$response->json('message'))) {
                    return [
                        'ok' => true,
                        'provider' => 'PhilSMS',
                        'recipient' => $recipient,
                        'response' => $response->json(),
                    ];
                }

                return [
                    'ok' => false,
                    'provider' => 'PhilSMS',
                    'recipient' => $recipient,
                    'error' => 'PhilSMS Error: ' . ($response->json('message') ?? $response->body()),
                ];
            }

            if ($provider === 'iprog') {
                $recipient = self::normalizePhNumber($cleanRecipient, 'local');
                $response = Http::timeout(12)
                    ->acceptJson()
                    ->post('https://sms.iprogtech.com/api/v1/sms_messages', [
                        'api_token' => $apiKey,
                        'phone_number' => $recipient,
                        'message' => $message,
                    ]);

                if ($response->successful() && ($response->json('status') == 200 || $response->status() === 200)) {
                    return [
                        'ok' => true,
                        'provider' => 'IPROG SMS PH',
                        'recipient' => $recipient,
                        'response' => $response->json(),
                    ];
                }

                return [
                    'ok' => false,
                    'provider' => 'IPROG SMS PH',
                    'recipient' => $recipient,
                    'error' => 'IPROG SMS Error: ' . ($response->json('message') ?? $response->body()),
                ];
            }

            if ($provider === 'custom') {
                $customUrl = trim((string) ($settings['custom_url'] ?? ''));
                $recipient = self::normalizePhNumber($cleanRecipient, 'e164');
                $req = Http::timeout(12)->acceptJson();
                if ($apiKey !== '') {
                    $req = $req->withToken($apiKey);
                }
                $response = $req->post($customUrl, [
                    'recipient' => $recipient,
                    'number' => self::normalizePhNumber($cleanRecipient, 'local'),
                    'message' => $message,
                ]);

                if ($response->successful()) {
                    return [
                        'ok' => true,
                        'provider' => 'Custom SMS Gateway',
                        'recipient' => $recipient,
                        'response' => $response->json(),
                    ];
                }

                return [
                    'ok' => false,
                    'provider' => 'Custom SMS Gateway',
                    'recipient' => $recipient,
                    'error' => 'Gateway Error (' . $response->status() . '): ' . $response->body(),
                ];
            }

            return [
                'ok' => false,
                'provider' => $provider,
                'recipient' => $cleanRecipient,
                'error' => "Unsupported SMS provider '{$provider}'.",
            ];
        } catch (\Throwable $e) {
            return [
                'ok' => false,
                'provider' => $provider,
                'recipient' => $cleanRecipient,
                'error' => 'Gateway connection failed: ' . $e->getMessage(),
            ];
        }
    }
}
