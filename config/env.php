<?php
/**
 * config/env.php
 * - Membaca file .env
 * - Fungsi bantu untuk seluruh endpoint API (sesi, JSON, login, CSRF)
 */
declare(strict_types=1);

/** Membaca file .env (format KEY=VALUE) ke dalam $_ENV. */
function load_env(string $path): void
{
    if (!is_readable($path)) {
        return;
    }
    foreach (file($path, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) as $line) {
        $line = trim($line);
        if ($line === '' || $line[0] === '#' || strpos($line, '=') === false) {
            continue;
        }
        [$key, $value] = explode('=', $line, 2);
        $_ENV[trim($key)] = trim($value, " \t\"'");
    }
}

/** Mengambil nilai konfigurasi, atau $default jika tidak ada. */
function env(string $key, ?string $default = null): ?string
{
    return $_ENV[$key] ?? $default;
}

load_env(__DIR__ . '/../.env');

/** Memulai sesi dan menyiapkan header JSON. Dipanggil di awal setiap endpoint. */
function start_api(): void
{
    header('Content-Type: application/json; charset=utf-8');
    header('X-Content-Type-Options: nosniff');

    ini_set('display_errors', env('APP_DEBUG') === 'true' ? '1' : '0');

    if (session_status() === PHP_SESSION_NONE) {
        session_set_cookie_params(['httponly' => true, 'samesite' => 'Lax']);
        session_start();
    }
}

/** Mengirim respons JSON lalu menghentikan program. */
function json_out($data, int $status = 200): void
{
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

/** Mengirim pesan galat dalam format seragam. */
function fail(string $message, int $status = 422): void
{
    json_out(['ok' => false, 'message' => $message], $status);
}

function request_method(): string
{
    return strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
}

/** Isi body permintaan (JSON) sebagai array. */
function body(): array
{
    $raw = file_get_contents('php://input');
    $data = json_decode($raw ?: '[]', true);
    return is_array($data) ? $data : [];
}

/** ID dari query string (?id=...) atau dari body. */
function request_id(array $body = []): int
{
    return (int) ($_GET['id'] ?? $body['id'] ?? 0);
}

/* ------------------------- Login & CSRF ------------------------- */

function current_user(): ?array
{
    return $_SESSION['user'] ?? null;
}

/** Semua endpoint selain login hanya untuk pengguna yang sudah masuk. */
function require_login(): array
{
    $user = current_user();
    if ($user === null) {
        fail('Sesi berakhir. Silakan masuk kembali.', 401);
    }
    return $user;
}

function csrf_token(): string
{
    if (empty($_SESSION['csrf'])) {
        $_SESSION['csrf'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf'];
}

/** Permintaan yang mengubah data wajib membawa token CSRF di header. */
function require_csrf(): void
{
    $sent = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
    if (!hash_equals(csrf_token(), $sent)) {
        fail('Token keamanan tidak valid. Muat ulang halaman.', 403);
    }
}

/* ------------------------- Validasi input ------------------------- */

function str_field(array $in, string $key, int $max, bool $required = true): string
{
    $v = trim((string) ($in[$key] ?? ''));
    if ($required && $v === '') {
        fail(ucfirst(str_replace('_', ' ', $key)) . ' wajib diisi.');
    }
    if (mb_strlen($v) > $max) {
        fail(ucfirst(str_replace('_', ' ', $key)) . " maksimal {$max} karakter.");
    }
    return $v;
}

function int_field(array $in, string $key, int $min = 0): int
{
    $v = $in[$key] ?? null;
    if (!is_numeric($v) || (int) $v != $v || (int) $v < $min) {
        fail(ucfirst(str_replace('_', ' ', $key)) . " harus berupa angka bulat minimal {$min}.");
    }
    return (int) $v;
}

function date_field(array $in, string $key): string
{
    $v = (string) ($in[$key] ?? '');
    $d = DateTime::createFromFormat('Y-m-d', $v);
    if (!$d || $d->format('Y-m-d') !== $v) {
        fail('Format tanggal tidak valid.');
    }
    return $v;
}
