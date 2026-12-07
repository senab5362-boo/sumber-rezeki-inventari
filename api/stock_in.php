<?php
/**
 * api/stock_in.php  -  Barang masuk
 * GET                 riwayat barang masuk
 * POST {id_produk, id_supplier, jumlah, tanggal, keterangan}
 *                     catat barang masuk, stok produk bertambah otomatis
 * DELETE ?id=         hapus transaksi, stok dikurangi (ditolak jika stok jadi minus)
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
                'SELECT bm.id_masuk AS id, bm.tanggal, p.kode_produk, p.nama_produk, p.satuan,
                        s.nama_supplier, bm.jumlah, bm.keterangan, u.nama_lengkap AS pencatat
                 FROM barang_masuk bm
                 JOIN produk p   ON p.id_produk   = bm.id_produk
                 JOIN supplier s ON s.id_supplier = bm.id_supplier
                 JOIN users u    ON u.id_user     = bm.id_user
                 ORDER BY bm.tanggal DESC, bm.id_masuk DESC
                 LIMIT 200'
            )->fetchAll();
            json_out(['ok' => true, 'data' => $rows]);

        case 'POST':
            $in = body();
            $produk = int_field($in, 'id_produk', 1);
            $supp = int_field($in, 'id_supplier', 1);
            $jumlah = int_field($in, 'jumlah', 1);
            $tgl = date_field($in, 'tanggal');
            $ket = str_field($in, 'keterangan', 150, false);

            // Pencatatan transaksi dan penambahan stok dalam satu transaksi database
            $pdo->beginTransaction();
            $pdo->prepare(
                'INSERT INTO barang_masuk (id_produk, id_supplier, id_user, jumlah, tanggal, keterangan)
                 VALUES (?, ?, ?, ?, ?, ?)'
            )->execute([$produk, $supp, $user['id'], $jumlah, $tgl, $ket ?: null]);
            $pdo->prepare('UPDATE produk SET stok = stok + ? WHERE id_produk = ?')
                ->execute([$jumlah, $produk]);
            $pdo->commit();

            json_out(['ok' => true, 'message' => 'Barang masuk dicatat. Stok bertambah.'], 201);

        case 'DELETE':
            $id = request_id();

            $pdo->beginTransaction();
            $st = $pdo->prepare('SELECT id_produk, jumlah FROM barang_masuk WHERE id_masuk = ? FOR UPDATE');
            $st->execute([$id]);
            $trx = $st->fetch();
            if (!$trx) {
                $pdo->rollBack();
                fail('Transaksi tidak ditemukan.', 404);
            }

            // Stok hanya dikurangi jika cukup, agar tidak menjadi minus
            $up = $pdo->prepare('UPDATE produk SET stok = stok - ? WHERE id_produk = ? AND stok >= ?');
            $up->execute([$trx['jumlah'], $trx['id_produk'], $trx['jumlah']]);
            if ($up->rowCount() === 0) {
                $pdo->rollBack();
                fail('Transaksi tidak dapat dihapus karena stok saat ini lebih kecil dari jumlah transaksi.', 409);
            }

            $pdo->prepare('DELETE FROM barang_masuk WHERE id_masuk = ?')->execute([$id]);
            $pdo->commit();

            json_out(['ok' => true, 'message' => 'Transaksi dihapus. Stok dikoreksi.']);

        default:
            fail('Metode tidak didukung.', 405);
    }
} catch (PDOException $e) {
    if (isset($pdo) && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    db_error($e);
}
