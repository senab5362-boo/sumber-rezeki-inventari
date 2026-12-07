<?php
/**
 * api/auth.php
 * GET  -> status login + token CSRF
 * POST -> {"action":"login","username":"...","password":"..."} atau {"action":"logout"}
 */
declare(strict_types=1);

require_once __DIR__ . '/../config/env.php';
require_once __DIR__ . '/../config/database.php';

start_api();

if (request_method() === 'GET') {
    json_out([
        'ok'        => true,
        'logged_in' => current_user() !== null,
        'user'      => current_user(),
        'csrf'      => csrf_token(),
    ]);
}

if (request_method() !== 'POST') {
    fail('Metode tidak didukung.', 405);
}

require_csrf();
$in = body();
$action = $in['action'] ?? '';

try {
    if ($action === 'login') {
        $username = trim((string) ($in['username'] ?? ''));
        $password = (string) ($in['password'] ?? '');

        if ($username === '' || $password === '') {
            fail('Username dan password wajib diisi.');
        }

        $st = db()->prepare('SELECT * FROM users WHERE username = ?');
        $st->execute([$username]);
        $u = $st->fetch();

        // Pesan umum agar tidak membocorkan akun mana yang terdaftar
        if (!$u || !password_verify($password, $u['password'])) {
            fail('Username atau password salah.', 401);
        }

        session_regenerate_id(true);
        $_SESSION['user'] = [
            'id'       => (int) $u['id_user'],
            'nama'     => $u['nama_lengkap'],
            'username' => $u['username'],
            'role'     => $u['role'],
        ];

        json_out(['ok' => true, 'user' => $_SESSION['user'], 'csrf' => csrf_token()]);
    }

    if ($action === 'logout') {
        $_SESSION = [];
        session_destroy();
        json_out(['ok' => true]);
    }

    fail('Aksi tidak dikenal.');
} catch (PDOException $e) {
    db_error($e);
}
