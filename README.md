# Aplikasi Pengelolaan Inventaris dan Stok Produk Berbasis Web pada UB Sumber Rezeki

Aplikasi web pengelolaan stok barang untuk toko **UB Sumber Rezeki** berbasis **PHP Native** dan **MySQL**.

Proyek akhir mata kuliah Pemrograman Berbasis Web, Program Studi Sistem Informasi, Universitas Gunadarma.

## Fitur

- Login dan logout
- CRUD produk, kategori, dan supplier
- Pencatatan barang masuk dan barang keluar dengan stok yang berubah otomatis
- Stok tidak bisa bernilai minus (barang keluar ditolak jika stok tidak cukup)
- Pencarian produk berdasarkan nama, kode, atau kategori
- Dashboard ringkasan stok dengan peringatan stok menipis dan aktivitas terakhir
- Tampilan responsif (laptop dan ponsel)

## Teknologi

| Bagian | Teknologi |
| --- | --- |
| Back-end | PHP Native 8 dengan PDO |
| Database | MySQL / MariaDB (InnoDB, utf8mb4) |
| Front-end | HTML, CSS, JavaScript, Bootstrap 5.3.3, Bootstrap Icons |
| Web server | Apache (XAMPP) |

## Struktur Folder

```
sumber_rezeki/
├── api/
│   ├── auth.php          # login, logout, status sesi
│   ├── categories.php    # CRUD kategori
│   ├── suppliers.php     # CRUD supplier
│   ├── products.php      # CRUD produk + pencarian
│   ├── stock_in.php      # barang masuk
│   ├── stock_out.php     # barang keluar
│   └── dashboard.php     # ringkasan dashboard
├── assets/
│   ├── css/style.css
│   └── js/
│       ├── api.js        # pembungkus fetch + token CSRF
│       └── app.js        # tampilan semua halaman
├── config/
│   ├── database.php      # koneksi PDO
│   └── env.php           # pembaca .env dan fungsi bantu API
├── database/
│   └── schema.sql        # tabel, relasi, dan data contoh
├── .env.example
├── .gitignore
└── index.html
```

## Cara Menjalankan (XAMPP)

1. Pindahkan folder proyek ke `C:\xampp\htdocs\sumber_rezeki`.
2. Jalankan **Apache** dan **MySQL** dari XAMPP Control Panel.
3. Buka phpMyAdmin (`http://localhost/phpmyadmin`), lalu import file `database/schema.sql`.
4. Salin `.env.example` menjadi `.env`, lalu sesuaikan jika perlu:

   ```env
   DB_HOST=localhost
   DB_PORT=3306
   DB_NAME=sumber_rezeki
   DB_USER=root
   DB_PASS=
   APP_DEBUG=false
   ```

5. Buka `http://localhost/sumber_rezeki/` di browser.

### Akun contoh

| Username | Password | Peran |
| --- | --- | --- |
| `admin` | `admin123` | Admin |
| `staf` | `staf123` | Staf |

> Data pada `schema.sql` adalah data contoh untuk demonstrasi. Ganti password sebelum aplikasi dipakai sungguhan.

## Endpoint API

Semua endpoint (kecuali `auth.php`) hanya bisa diakses setelah login. Permintaan yang mengubah data wajib membawa header `X-CSRF-Token`.

| Endpoint | Metode | Fungsi |
| --- | --- | --- |
| `api/auth.php` | GET, POST | Status sesi, login, logout |
| `api/dashboard.php` | GET | Kartu ringkasan, stok menipis, aktivitas terakhir |
| `api/products.php` | GET, POST, PUT, DELETE | CRUD produk, `?q=` untuk pencarian |
| `api/categories.php` | GET, POST, PUT, DELETE | CRUD kategori |
| `api/suppliers.php` | GET, POST, PUT, DELETE | CRUD supplier |
| `api/stock_in.php` | GET, POST, DELETE | Riwayat dan pencatatan barang masuk |
| `api/stock_out.php` | GET, POST, DELETE | Riwayat dan pencatatan barang keluar |

## Keamanan

- Prepared statement PDO untuk semua query (anti SQL injection)
- Password disimpan dengan `password_hash()`
- Semua teks yang ditampilkan di-escape (anti XSS)
- Token CSRF pada setiap permintaan yang mengubah data
- Perubahan stok dan pencatatan transaksi berjalan dalam satu transaksi database
- Foreign key `ON DELETE RESTRICT` menjaga riwayat transaksi tetap utuh

## Pembuat

**Bagas Sena Dwi Jatmika** (10124237)
Sistem Informasi, Fakultas Ilmu Komputer dan Teknologi Informasi, Universitas Gunadarma
