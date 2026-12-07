<?php
/**
 * api/stock_out.php  -  Barang keluar
 * GET                 riwayat barang keluar
 * POST {id_produk, jumlah, tanggal, keterangan}
 *                     catat barang keluar, stok berkurang otomatis
 *                     (ditolak jika stok tidak mencukupi)
 * DELETE ?id=         hapus transaksi, stok dikembalikan
 */
declare(strict_types=1);

require_once __DIR__ . '/../config/env.php';
require_once __DIR__ . '/../config/database.php';

start_api();
$user = require_login();

$method = request_method();
if ($method !== 'GET') {
    require_csrf();
}

try {
    $pdo = db();

    switch ($method) {
        case 'GET':
            $rows = $pdo->query(
                'SELECT bk.id_keluar AS id, bk.tanggal, p.kode_produk, p.nama_produk, p.satuan,
                        bk.jumlah, bk.keterangan, u.nama_lengkap AS pencatat
                 FROM barang_keluar bk
                 JOIN produk p ON p.id_produk = bk.id_produk
                 JOIN users u  ON u.id_user   = bk.id_user
                 ORDER BY bk.tanggal DESC, bk.id_keluar DESC
                 LIMIT 200'
            )->fetchAll();
            json_out(['ok' => true, 'data' => $rows]);

        case 'POST':
            $in = body();
            $produk = int_field($in, 'id_produk', 1);
            $jumlah = int_field($in, 'jumlah', 1);
            $tgl = date_field($in, 'tanggal');
            $ket = str_field($in, 'keterangan', 150, false);

            $pdo->beginTransaction();

            // Kueri bersyarat: stok hanya berkurang jika jumlah tidak melebihi stok
            $up = $pdo->prepare('UPDATE produk SET stok = stok - ? WHERE id_produk = ? AND stok >= ?');
            $up->execute([$jumlah, $produk, $jumlah]);
            if ($up->rowCount() === 0) {
                $pdo->rollBack();
                fail('Stok tidak mencukupi atau produk tidak ditemukan.', 409);
            }

            $pdo->prepare(
                'INSERT INTO barang_keluar (id_produk, id_user, jumlah, tanggal, keterangan)
                 VALUES (?, ?, ?, ?, ?)'
            )->execute([$produk, $user['id'], $jumlah, $tgl, $ket ?: null]);
            $pdo->commit();

            json_out(['ok' => true, 'message' => 'Barang keluar dicatat. Stok berkurang.'], 201);

        case 'DELETE':
            $id = request_id();

            $pdo->beginTransaction();
            $st = $pdo->prepare('SELECT id_produk, jumlah FROM barang_keluar WHERE id_keluar = ? FOR UPDATE');
            $st->execute([$id]);
            $trx = $st->fetch();
            if (!$trx) {
                $pdo->rollBack();
                fail('Transaksi tidak ditemukan.', 404);
            }

            $pdo->prepare('UPDATE produk SET stok = stok + ? WHERE id_produk = ?')
                ->execute([$trx['jumlah'], $trx['id_produk']]);
            $pdo->prepare('DELETE FROM barang_keluar WHERE id_keluar = ?')->execute([$id]);
            $pdo->commit();

            json_out(['ok' => true, 'message' => 'Transaksi dihapus. Stok dikembalikan.']);

        default:
            fail('Metode tidak didukung.', 405);
    }
} catch (PDOException $e) {
    if (isset($pdo) && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    db_error($e);
}
