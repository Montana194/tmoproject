<?php
namespace Database\Factories;

use Illuminate\Database\Eloquent\Factories\Factory;

class DriverFactory extends Factory
{
    public function definition(): array
    {
        return ['first_name' => fake()->firstName(), 'last_name' => fake()->lastName(), 'license_number' => fake()->unique()->bothify('N##-##-######'), 'phone' => '09'.fake()->numerify('#########'), 'address' => fake()->address(), 'date_of_birth' => fake()->dateTimeBetween('-70 years', '-18 years')->format('Y-m-d')];
    }
}
