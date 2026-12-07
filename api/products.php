<?php
/**
 * api/products.php  -  CRUD produk + pencarian
 * GET    [?q=kata]   daftar produk (cari di nama, kode, atau kategori)
 * POST   {...}       tambah produk (stok awal selalu 0)
 * PUT    {id, ...}   ubah produk (stok TIDAK bisa diubah di sini)
 * DELETE ?id=        hapus (ditolak jika sudah punya riwayat transaksi)
 *
 * Stok hanya berubah lewat barang masuk / barang keluar.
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

/** Validasi field produk yang sama untuk tambah dan ubah. */
function product_input(array $in): array
{
    $harga_beli = int_field($in, 'harga_beli', 0);
    $harga_jual = int_field($in, 'harga_jual', 0);

    $kategori = int_field($in, 'id_kategori', 1);
    $minimum = array_key_exists('stok_minimum', $in) && $in['stok_minimum'] !== ''
        ? int_field($in, 'stok_minimum', 0)
        : 5;

    return [
        str_field($in, 'kode_produk', 20),
        str_field($in, 'nama_produk', 100),
        $kategori,
        str_field($in, 'satuan', 20),
        $harga_beli,
        $harga_jual,
        $minimum,
    ];
}

try {
    switch ($method) {
        case 'GET':
            $sql = 'SELECT p.id_produk, p.kode_produk, p.nama_produk, p.id_kategori,
                           k.nama_kategori, p.satuan, p.harga_beli, p.harga_jual,
                           p.stok, p.stok_minimum
                    FROM produk p
                    JOIN kategori k ON k.id_kategori = p.id_kategori';
            $params = [];
            $q = trim((string) ($_GET['q'] ?? ''));
            if ($q !== '') {
                $sql .= ' WHERE p.nama_produk LIKE ? OR p.kode_produk LIKE ? OR k.nama_kategori LIKE ?';
                $like = '%' . addcslashes($q, '%_\\') . '%';
                $params = [$like, $like, $like];
            }
            $sql .= ' ORDER BY p.nama_produk';
            $st = db()->prepare($sql);
            $st->execute($params);
            json_out(['ok' => true, 'data' => $st->fetchAll()]);

        case 'POST':
            $v = product_input(body());
            db()->prepare(
                'INSERT INTO produk (kode_produk, nama_produk, id_kategori, satuan,
                                     harga_beli, harga_jual, stok_minimum, stok)
                 VALUES (?, ?, ?, ?, ?, ?, ?, 0)'
            )->execute($v);
            json_out(['ok' => true, 'message' => 'Produk berhasil ditambahkan. Isi stok lewat menu Barang Masuk.'], 201);

        case 'PUT':
            $in = body();
            $id = request_id($in);
            $v = product_input($in);
            $v[] = $id;
            db()->prepare(
                'UPDATE produk SET kode_produk = ?, nama_produk = ?, id_kategori = ?, satuan = ?,
                                   harga_beli = ?, harga_jual = ?, stok_minimum = ?
                 WHERE id_produk = ?'
            )->execute($v);
            json_out(['ok' => true, 'message' => 'Produk berhasil diubah.']);

        case 'DELETE':
            $id = request_id();
            $st = db()->prepare('DELETE FROM produk WHERE id_produk = ?');
            $st->execute([$id]);
            if ($st->rowCount() === 0) {
                fail('Produk tidak ditemukan.', 404);
            }
            json_out(['ok' => true, 'message' => 'Produk berhasil dihapus.']);

        default:
            fail('Metode tidak didukung.', 405);
    }
} catch (PDOException $e) {
    db_error($e);
}
