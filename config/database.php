<?php
/**
 * config/database.php
 * Koneksi database memakai PDO. Koneksi dibuat satu kali lalu dipakai ulang.
 * Nilai koneksi dibaca dari file .env (lihat .env.example).
 */
declare(strict_types=1);

require_once __DIR__ . '/env.php';

function db(): PDO
{
    static $pdo = null;

    if ($pdo === null) {
        $dsn = sprintf(
            'mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4',
            env('DB_HOST', 'localhost'),
            env('DB_PORT', '3306'),
            env('DB_NAME', 'sumber_rezeki')
        );

        try {
            $pdo = new PDO($dsn, env('DB_USER', 'root'), env('DB_PASS', ''), [
                PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES   => false,
            ]);
        } catch (PDOException $e) {
            $detail = env('APP_DEBUG') === 'true' ? ' (' . $e->getMessage() . ')' : '';
            fail('Koneksi database gagal. Periksa MySQL dan file .env.' . $detail, 500);
        }
    }

    return $pdo;
}

/** Mengubah error database menjadi pesan yang mudah dipahami pengguna. */
function db_error(PDOException $e): void
{
    $code = (int) ($e->errorInfo[1] ?? 0);

    if ($code === 1062) {
        fail('Data yang sama sudah ada.', 409);
    }
    if ($code === 1451) {
        fail('Data tidak dapat dihapus karena masih berelasi dengan data lain.', 409);
    }
    if ($code === 1452) {
        fail('Data referensi (produk, kategori, atau supplier) tidak ditemukan.', 422);
    }

    $detail = env('APP_DEBUG') === 'true' ? ' (' . $e->getMessage() . ')' : '';
    fail('Terjadi kesalahan pada database.' . $detail, 500);
}
