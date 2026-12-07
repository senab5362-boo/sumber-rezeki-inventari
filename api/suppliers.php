<?php
/**
 * api/suppliers.php  -  CRUD supplier
 * GET                              daftar supplier
 * POST   {nama_supplier, telepon, alamat}      tambah
 * PUT    {id, nama_supplier, telepon, alamat}  ubah
 * DELETE ?id=                      hapus (ditolak jika pernah memasok barang)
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
                'SELECT id_supplier, nama_supplier, telepon, alamat
                 FROM supplier ORDER BY nama_supplier'
            )->fetchAll();
            json_out(['ok' => true, 'data' => $rows]);

        case 'POST':
            $in = body();
            $nama = str_field($in, 'nama_supplier', 100);
            $telp = str_field($in, 'telepon', 20, false);
            $alamat = str_field($in, 'alamat', 500, false);
            db()->prepare('INSERT INTO supplier (nama_supplier, telepon, alamat) VALUES (?, ?, ?)')
                ->execute([$nama, $telp ?: null, $alamat ?: null]);
            json_out(['ok' => true, 'message' => 'Supplier berhasil ditambahkan.'], 201);

        case 'PUT':
            $in = body();
            $id = request_id($in);
            $nama = str_field($in, 'nama_supplier', 100);
            $telp = str_field($in, 'telepon', 20, false);
            $alamat = str_field($in, 'alamat', 500, false);
            db()->prepare('UPDATE supplier SET nama_supplier = ?, telepon = ?, alamat = ? WHERE id_supplier = ?')
                ->execute([$nama, $telp ?: null, $alamat ?: null, $id]);
            json_out(['ok' => true, 'message' => 'Supplier berhasil diubah.']);

        case 'DELETE':
            $id = request_id();
            $st = db()->prepare('DELETE FROM supplier WHERE id_supplier = ?');
            $st->execute([$id]);
            if ($st->rowCount() === 0) {
                fail('Supplier tidak ditemukan.', 404);
            }
            json_out(['ok' => true, 'message' => 'Supplier berhasil dihapus.']);

        default:
            fail('Metode tidak didukung.', 405);
    }
} catch (PDOException $e) {
    db_error($e);
}
