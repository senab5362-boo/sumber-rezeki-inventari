<?php
/**
 * api/dashboard.php  -  Ringkasan stok (GET)
 * Kartu ringkasan, daftar stok menipis, dan aktivitas terakhir.
 */
declare(strict_types=1);

require_once __DIR__ . '/../config/env.php';
require_once __DIR__ . '/../config/database.php';

start_api();
require_login();

if (request_method() !== 'GET') {
    fail('Metode tidak didukung.', 405);
}

try {
    $pdo = db();

    $ringkasan = $pdo->query(
        'SELECT COUNT(*)                              AS jenis_produk,
                COALESCE(SUM(stok), 0)                AS total_unit,
                COALESCE(SUM(stok * harga_beli), 0)   AS nilai_stok,
                COALESCE(SUM(stok <= stok_minimum), 0) AS stok_menipis
         FROM produk'
    )->fetch();

    // Produk yang stoknya sama dengan atau di bawah stok minimum
    $menipis = $pdo->query(
        'SELECT nama_produk, stok, stok_minimum, satuan
         FROM produk WHERE stok <= stok_minimum
         ORDER BY stok ASC LIMIT 8'
    )->fetchAll();

    // Gabungan barang masuk dan keluar, terbaru di atas
    $aktivitas = $pdo->query(
        "(SELECT 'masuk' AS jenis, bm.tanggal, p.nama_produk, bm.jumlah, p.satuan,
                 u.nama_lengkap AS pencatat, bm.id_masuk AS id
          FROM barang_masuk bm
          JOIN produk p ON p.id_produk = bm.id_produk
          JOIN users u  ON u.id_user   = bm.id_user)
         UNION ALL
         (SELECT 'keluar' AS jenis, bk.tanggal, p.nama_produk, bk.jumlah, p.satuan,
                 u.nama_lengkap AS pencatat, bk.id_keluar AS id
          FROM barang_keluar bk
          JOIN produk p ON p.id_produk = bk.id_produk
          JOIN users u  ON u.id_user   = bk.id_user)
         ORDER BY tanggal DESC, id DESC
         LIMIT 10"
    )->fetchAll();

    json_out([
        'ok'        => true,
        'ringkasan' => $ringkasan,
        'menipis'   => $menipis,
        'aktivitas' => $aktivitas,
    ]);
} catch (PDOException $e) {
    db_error($e);
}
