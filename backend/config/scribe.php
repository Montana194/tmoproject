<?php

return [
    'title' => 'TrafficGuard Bongabong TMO API Documentation',
    'description' => 'RESTful API v1 documentation for the Municipal Traffic Management Office (TMO) TrafficGuard System.',
    'base_url' => env('APP_URL', 'http://127.0.0.1:8000'),
    'routes' => [
        [
            'match' => [
                'prefixes' => ['api/v1/*'],
                'domains' => ['*'],
            ],
            'include' => [],
            'exclude' => [],
        ],
    ],
    'type' => 'static',
    'static' => [
        'output_path' => 'public/docs',
    ],
    'auth' => [
        'enabled' => true,
        'default' => true,
        'in' => 'bearer',
        'name' => 'Authorization',
        'use_value' => env('SCRIBE_AUTH_KEY'),
        'placeholder' => '{YOUR_BEARER_TOKEN}',
        'extra_info' => 'Obtain a Bearer token by sending your credentials to POST /api/v1/login.',
    ],
    'postman' => [
        'enabled' => true,
    ],
    'openapi' => [
        'enabled' => true,
    ],
];
