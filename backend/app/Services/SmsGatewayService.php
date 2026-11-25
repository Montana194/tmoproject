<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class SmsGatewayService
{
    private const SETTINGS_FILE = 'sms_gateway_settings.json';
    private const RELAY_QUEUE_FILE = 'sms_relay_queue.json';

    public function getSettings(): array
    {
        $defaults = [
            'provider' => env('SMS_PROVIDER', 'textbee'),
            'api_key' => env('TEXTBEE_API_KEY', env('SEMAPHORE_API_KEY', 'txb_iuWDFuDYoLOe97TkbzGjkyetIBS9uF8c')),
            'device_id' => env('TEXTBEE_DEVICE_ID', '6b02dbca96bbd64a70d93154'),
            'sim_subscription_id' => (int) env('TEXTBEE_SIM_SUBSCRIPTION_ID', 2),
            'sender_name' => env('SEMAPHORE_SENDER_NAME', ''),
            'custom_url' => env('SMS_CUSTOM_URL', ''),
            'auto_send_on_ticket' => true,
        ];

        try {
            if (Storage::disk('local')->exists(self::SETTINGS_FILE)) {
                $raw = json_decode(Storage::disk('local')->get(self::SETTINGS_FILE), true);
                if (is_array($raw)) {
                    $merged = array_merge($defaults, $raw);
                    if (empty($merged['provider']) || $merged['provider'] === 'none') {
                        $merged['provider'] = 'textbee';
                    }
                    if (empty($merged['api_key'])) {
                        $merged['api_key'] = $defaults['api_key'];
                    }
                    if (empty($merged['device_id'])) {
                        $merged['device_id'] = $defaults['device_id'];
                    }
                    if (empty($merged['sim_subscription_id'])) {
                        $merged['sim_subscription_id'] = 2;
                    }
                    return $merged;
                }
            }
        } catch (\Throwable) {
            // Fallback to defaults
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
            'provider' => $settings['provider'] ?: 'textbee',
            'has_api_key' => $apiKey !== '',
            'masked_api_key' => $maskedKey,
            'device_id' => $settings['device_id'] ?? '',
            'sim_subscription_id' => (int) ($settings['sim_subscription_id'] ?? 2),
            'sender_name' => $settings['sender_name'] ?? '',
            'custom_url' => $settings['custom_url'] ?? '',
            'auto_send_on_ticket' => (bool) ($settings['auto_send_on_ticket'] ?? true),
            'is_configured' => $this->isConfigured($settings),
        ];
    }

    public function saveSettings(array $input): array
    {
        $current = $this->getSettings();

        $provider = trim((string) ($input['provider'] ?? $current['provider'] ?? 'textbee'));
        if ($provider === '' || $provider === 'none') {
            $provider = 'textbee';
        }

        $newApiKey = isset($input['api_key']) ? trim((string) $input['api_key']) : null;
        $apiKey = ($newApiKey !== null && $newApiKey !== '' && !str_contains($newApiKey, '****'))
            ? $newApiKey
            : ($newApiKey === '' ? ($current['api_key'] ?? '') : ($current['api_key'] ?? ''));

        $updated = [
            'provider' => $provider,
            'api_key' => $apiKey,
            'device_id' => trim((string) ($input['device_id'] ?? $current['device_id'] ?? '')),
            'sim_subscription_id' => (int) ($input['sim_subscription_id'] ?? $current['sim_subscription_id'] ?? 2),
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
        $provider = $s['provider'] ?? 'textbee';
        $apiKey = trim((string) ($s['api_key'] ?? ''));

        if ($provider === 'tmda_sim_gateway') {
            return true;
        }
        if ($provider === 'textbee') {
            return $apiKey !== '' && trim((string) ($s['device_id'] ?? '')) !== '';
        }
        if (in_array($provider, ['semaphore', 'philsms', 'iprog'], true)) {
            return $apiKey !== '';
        }
        if ($provider === 'custom') {
            return trim((string) ($s['custom_url'] ?? '')) !== '';
        }

        return true;
    }

    public function enqueueForAndroidSimRelay(int $notificationId): string
    {
        $queue = $this->getRelayQueueMap();
        $token = Str::random(10);
        $queue[(string) $notificationId] = [
            'id' => $notificationId,
            'token' => $token,
            'queued_at' => now()->toIso8601String(),
        ];
        Storage::disk('local')->put(self::RELAY_QUEUE_FILE, json_encode($queue, JSON_PRETTY_PRINT));
        return $token;
    }

    public function getRelayQueueMap(): array
    {
        try {
            if (Storage::disk('local')->exists(self::RELAY_QUEUE_FILE)) {
                $data = json_decode(Storage::disk('local')->get(self::RELAY_QUEUE_FILE), true);
                if (is_array($data)) {
                    return $data;
                }
            }
        } catch (\Throwable) {
        }
        return [];
    }

    public function confirmSimRelaySent(int $notificationId): void
    {
        $queue = $this->getRelayQueueMap();
        unset($queue[(string) $notificationId]);
        Storage::disk('local')->put(self::RELAY_QUEUE_FILE, json_encode($queue, JSON_PRETTY_PRINT));
    }

    public static function normalizePhNumber(string $raw, string $format = 'local'): string
    {
        $digits = preg_replace('/\D+/', '', $raw);
        if (!$digits) {
            return trim($raw);
        }

        if (str_starts_with($digits, '09') && strlen($digits) === 11) {
            $core = substr($digits, 1);
        } elseif (str_starts_with($digits, '639') && strlen($digits) === 12) {
            $core = substr($digits, 2);
        } elseif (str_starts_with($digits, '9') && strlen($digits) === 10) {
            $core = $digits;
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
     * Send an SMS through the configured live gateway or built-in TrafficGuard Android SIM Gateway.
     *
     * @return array{ok: bool, provider: string, recipient: string, error?: string, response?: mixed}
     */
    public function send(string $rawRecipient, string $message, ?int $notificationId = null): array
    {
        $settings = $this->getSettings();
        $provider = $settings['provider'] ?: 'textbee';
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

        try {
            if ($provider === 'textbee') {
                $deviceId = trim((string) $settings['device_id']);
                // Use local 09XXXXXXXXX format and SIM 2 (TM - subscriptionId 2) where SMS promo/load is active
                $recipient = self::normalizePhNumber($cleanRecipient, 'local');
                $simSubscriptionId = (int) ($settings['sim_subscription_id'] ?? 2);

                $payload = [
                    'recipients' => [$recipient],
                    'message' => $message,
                    'simSubscriptionId' => $simSubscriptionId,
                ];

                $response = Http::timeout(5)
                    ->connectTimeout(3)
                    ->withHeaders([
                        'x-api-key' => $apiKey,
                        'Content-Type' => 'application/json',
                    ])
                    ->post("https://api.textbee.dev/api/v1/gateway/devices/{$deviceId}/send-sms", $payload);

                if ($response->successful()) {
                    return [
                        'ok' => true,
                        'provider' => "TextBee Android SIM Gateway (SIM {$simSubscriptionId})",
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

            if ($provider === 'tmda_sim_gateway' || !$this->isConfigured($settings)) {
                $recipient = self::normalizePhNumber($cleanRecipient, 'local');
                $token = null;
                if ($notificationId) {
                    $token = $this->enqueueForAndroidSimRelay($notificationId);
                }
                return [
                    'ok' => true,
                    'provider' => 'TrafficGuard Built-in Android SIM Gateway',
                    'recipient' => $recipient,
                    'response' => ['relay_queued' => true, 'dispatch_token' => $token],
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
