<?php
/**
 * api/categories.php  -  CRUD kategori
 * GET                      daftar kategori + jumlah produk
 * POST   {nama_kategori}   tambah
 * PUT    {id, nama_kategori} ubah
 * DELETE ?id=              hapus (ditolak jika masih dipakai produk)
 */
declare(strict_types=1);

require_once __DIR__ . '/../config/env.php';
require_once __DIR__ . '/../config/database.php';

start_api();
require_login();

$method = request_method();
if ($method !== 'GET') {
    require_csrf();
}

try {
    switch ($method) {
        case 'GET':
            $rows = db()->query(
                'SELECT k.id_kategori, k.nama_kategori,
                        (SELECT COUNT(*) FROM produk p WHERE p.id_kategori = k.id_kategori) AS jumlah_produk
                 FROM kategori k ORDER BY k.nama_kategori'
            )->fetchAll();
            json_out(['ok' => true, 'data' => $rows]);

        case 'POST':
            $nama = str_field(body(), 'nama_kategori', 60);
            db()->prepare('INSERT INTO kategori (nama_kategori) VALUES (?)')->execute([$nama]);
            json_out(['ok' => true, 'message' => 'Kategori berhasil ditambahkan.'], 201);

        case 'PUT':
            $in = body();
            $id = request_id($in);
            $nama = str_field($in, 'nama_kategori', 60);
            $st = db()->prepare('UPDATE kategori SET nama_kategori = ? WHERE id_kategori = ?');
            $st->execute([$nama, $id]);
            json_out(['ok' => true, 'message' => 'Kategori berhasil diubah.']);

        case 'DELETE':
            $id = request_id();
            $st = db()->prepare('DELETE FROM kategori WHERE id_kategori = ?');
            $st->execute([$id]);
            if ($st->rowCount() === 0) {
                fail('Kategori tidak ditemukan.', 404);
            }
            json_out(['ok' => true, 'message' => 'Kategori berhasil dihapus.']);

        default:
            fail('Metode tidak didukung.', 405);
    }
} catch (PDOException $e) {
    db_error($e);
}
