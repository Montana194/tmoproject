<?php

return [
    'paths' => ['api/*', 'sanctum/csrf-cookie'],
    'allowed_methods' => ['*'],
    'allowed_origins' => array_filter([
        env('FRONTEND_URL', 'http://localhost:3000'),
        env('APP_URL'),
        'http://localhost:3000',
        'http://127.0.0.1:3000',
        'http://192.168.1.10:3000',
        'http://localhost:8081',
        'http://127.0.0.1:8081',
        'http://192.168.1.10:8081',
        'http://localhost:19006',
        'http://127.0.0.1:19006',
    ]),
    'allowed_origins_patterns' => [
        '#^http://(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+)(:\d+)?$#',
        '#^https?://.*\.trycloudflare\.com$#',
        '#^https?://.*\.loca\.lt$#',
    ],
    'allowed_headers' => ['*'],
    'exposed_headers' => [],
    'max_age' => 0,
    'supports_credentials' => true,
];
