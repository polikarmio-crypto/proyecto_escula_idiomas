<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

/*
|--------------------------------------------------------------------------
| Respaldo Automático Diario de PostgreSQL (SACA - CEDMIL)
|--------------------------------------------------------------------------
| Ejecuta `php artisan db:backup` todos los días a las 00:00 hora Bolivia
| guardando el dump SQL en storage/app/backups (mapeado a ./backups/).
*/
Schedule::command('db:backup')
    ->dailyAt('00:00')
    ->timezone(config('app.timezone', 'America/La_Paz'))
    ->withoutOverlapping();
