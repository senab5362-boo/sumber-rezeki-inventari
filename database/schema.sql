-- ============================================================
-- Database  : sumber_rezeki
-- Aplikasi  : Pengelolaan Inventaris dan Stok Produk UB Sumber Rezeki
-- Cara pakai: import file ini lewat phpMyAdmin (tab Import)
-- Login awal: admin / admin123   |   staf / staf123
-- ============================================================

CREATE DATABASE IF NOT EXISTS sumber_rezeki
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE sumber_rezeki;

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS barang_keluar;
DROP TABLE IF EXISTS barang_masuk;
DROP TABLE IF EXISTS produk;
DROP TABLE IF EXISTS supplier;
DROP TABLE IF EXISTS kategori;
DROP TABLE IF EXISTS users;
SET FOREIGN_KEY_CHECKS = 1;

-- ------------------------------------------------------------
-- Tabel users
-- ------------------------------------------------------------
CREATE TABLE users (
  id_user      INT AUTO_INCREMENT PRIMARY KEY,
  username     VARCHAR(30)  NOT NULL UNIQUE,
  password     VARCHAR(255) NOT NULL,
  nama_lengkap VARCHAR(80)  NOT NULL,
  role         ENUM('admin','staf') NOT NULL DEFAULT 'staf'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ------------------------------------------------------------
-- Tabel kategori
-- ------------------------------------------------------------
CREATE TABLE kategori (
  id_kategori   INT AUTO_INCREMENT PRIMARY KEY,
  nama_kategori VARCHAR(60) NOT NULL UNIQUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ------------------------------------------------------------
-- Tabel supplier
-- ------------------------------------------------------------
CREATE TABLE supplier (
  id_supplier   INT AUTO_INCREMENT PRIMARY KEY,
  nama_supplier VARCHAR(100) NOT NULL,
  telepon       VARCHAR(20)  NULL,
  alamat        TEXT         NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ------------------------------------------------------------
-- Tabel produk
-- ------------------------------------------------------------
CREATE TABLE produk (
  id_produk    INT AUTO_INCREMENT PRIMARY KEY,
  kode_produk  VARCHAR(20)  NOT NULL UNIQUE,
  nama_produk  VARCHAR(100) NOT NULL,
  id_kategori  INT          NOT NULL,
  satuan       VARCHAR(20)  NOT NULL,
  harga_beli   DECIMAL(12,0) NOT NULL DEFAULT 0,
  harga_jual   DECIMAL(12,0) NOT NULL DEFAULT 0,
  stok         INT NOT NULL DEFAULT 0,
  stok_minimum INT NOT NULL DEFAULT 5,
  CONSTRAINT fk_produk_kategori FOREIGN KEY (id_kategori)
    REFERENCES kategori (id_kategori) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT chk_produk_stok CHECK (stok >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ------------------------------------------------------------
-- Tabel barang_masuk
-- ------------------------------------------------------------
CREATE TABLE barang_masuk (
  id_masuk    INT AUTO_INCREMENT PRIMARY KEY,
  id_produk   INT NOT NULL,
  id_supplier INT NOT NULL,
  id_user     INT NOT NULL,
  jumlah      INT NOT NULL,
  tanggal     DATE NOT NULL,
  keterangan  VARCHAR(150) NULL,
  CONSTRAINT fk_masuk_produk   FOREIGN KEY (id_produk)   REFERENCES produk (id_produk)     ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_masuk_supplier FOREIGN KEY (id_supplier) REFERENCES supplier (id_supplier) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_masuk_user     FOREIGN KEY (id_user)     REFERENCES users (id_user)        ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT chk_masuk_jumlah CHECK (jumlah > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ------------------------------------------------------------
-- Tabel barang_keluar
-- ------------------------------------------------------------
CREATE TABLE barang_keluar (
  id_keluar  INT AUTO_INCREMENT PRIMARY KEY,
  id_produk  INT NOT NULL,
  id_user    INT NOT NULL,
  jumlah     INT NOT NULL,
  tanggal    DATE NOT NULL,
  keterangan VARCHAR(150) NULL,
  CONSTRAINT fk_keluar_produk FOREIGN KEY (id_produk) REFERENCES produk (id_produk) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_keluar_user   FOREIGN KEY (id_user)   REFERENCES users (id_user)    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT chk_keluar_jumlah CHECK (jumlah > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================
-- DATA CONTOH (dummy) untuk demonstrasi
-- ============================================================

INSERT INTO users (username, password, nama_lengkap, role) VALUES
('admin', '$2y$10$vRhSr1vP.hXpRZfYIbYf1OkoruIMaVHbYhs2II/XmBYUI00QBQbbe', 'Pemilik Toko', 'admin'),
('staf',  '$2y$10$kxIXlef5inJEtIhRukpV6O8I3EQk76pxQwBkA7woDJjq1jau5CZ7q', 'Staf Gudang',  'staf');

INSERT INTO kategori (nama_kategori) VALUES
('Sembako'),
('Makanan Instan'),
('Minuman'),
('Perawatan Diri'),
('Kebersihan Rumah Tangga');

INSERT INTO supplier (nama_supplier, telepon, alamat) VALUES
('CV Sumber Pangan Jaya', '081234567801', 'Jl. Raya Pasar Induk No. 12'),
('PT Aneka Mulia Distribusi', '081234567802', 'Jl. Industri Raya No. 5'),
('UD Berkah Makmur', '081234567803', 'Jl. Melati No. 27');

-- Stok awal sengaja 0; diisi lewat barang_masuk agar ada riwayatnya
INSERT INTO produk (kode_produk, nama_produk, id_kategori, satuan, harga_beli, harga_jual, stok, stok_minimum) VALUES
('SMB-001', 'Beras Premium 5 kg',   1, 'karung', 62000, 68000, 0, 10),
('SMB-002', 'Gula Pasir 1 kg',      1, 'kg',     15500, 17500, 0, 10),
('SMB-003', 'Minyak Goreng 2 L',    1, 'botol',  32000, 35000, 0, 8),
('MKN-001', 'Mie Instan Goreng',    2, 'bungkus', 2800,  3500, 0, 20),
('MKN-002', 'Sarden Kaleng 155 g',  2, 'kaleng', 9500,  11500, 0, 6),
('MNM-001', 'Air Mineral 600 ml',   3, 'botol',  2200,   3000, 0, 24),
('MNM-002', 'Teh Celup isi 25',     3, 'kotak',  6500,   8000, 0, 8),
('PRW-001', 'Sabun Mandi Batang',   4, 'buah',   2800,   3500, 0, 12),
('PRW-002', 'Sampo Sachet',         4, 'renteng', 9000, 11000, 0, 6),
('KBS-001', 'Deterjen Bubuk 800 g', 5, 'bungkus', 17000, 20000, 0, 8);

INSERT INTO barang_masuk (id_produk, id_supplier, id_user, jumlah, tanggal, keterangan) VALUES
(1, 1, 1, 40,  '2026-11-02', 'Stok awal bulan'),
(2, 1, 1, 50,  '2026-11-02', 'Stok awal bulan'),
(3, 1, 1, 30,  '2026-11-02', 'Stok awal bulan'),
(4, 2, 1, 120, '2026-11-03', 'Satu dus besar'),
(5, 2, 1, 24,  '2026-11-03', NULL),
(6, 2, 2, 96,  '2026-11-04', NULL),
(7, 3, 2, 20,  '2026-11-05', NULL),
(8, 3, 2, 48,  '2026-11-05', NULL),
(9, 3, 2, 18,  '2026-11-06', NULL),
(10, 3, 2, 24, '2026-11-06', NULL);

INSERT INTO barang_keluar (id_produk, id_user, jumlah, tanggal, keterangan) VALUES
(1, 2, 33,  '2026-11-20', 'Penjualan'),
(2, 2, 38,  '2026-11-21', 'Penjualan'),
(3, 2, 20,  '2026-11-22', 'Penjualan'),
(4, 2, 60,  '2026-11-23', 'Penjualan'),
(5, 2, 20,  '2026-11-24', 'Penjualan'),
(6, 2, 40,  '2026-11-25', 'Penjualan'),
(8, 2, 2,   '2026-11-26', 'Barang rusak'),
(10, 2, 10, '2026-11-27', 'Penjualan');

-- Hitung stok dari riwayat transaksi supaya konsisten
UPDATE produk p SET stok =
    COALESCE((SELECT SUM(jumlah) FROM barang_masuk  WHERE id_produk = p.id_produk), 0)
  - COALESCE((SELECT SUM(jumlah) FROM barang_keluar WHERE id_produk = p.id_produk), 0);
