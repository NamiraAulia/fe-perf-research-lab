# Case Study: Lab 4 — Form Re-render & Subscription Isolation (`react-final-form`)

**Route:** `/exp/04-form-rerender`  
**Stack:** Next.js `14.2.35` (Pages Router), React `18`, `react-final-form` `^7.0.1`, `final-form` `^5.0.1`, `antd` `^5.29.3`  
**Domain:** Form Detail & Stamping Purchase Order (PO) — **32 fields** berbasis `antd` (`Input`, `InputNumber`, `Select`) dalam 4 sections

---

## 1. Masalah (Bottleneck / Anti-Pattern)

Pada form skala menengah-besar (`>= 30` fields) berbasis `react-final-form`, penggunaan `<Form>` **tanpa prop `subscription`** membuat root form berlangganan (*subscribe*) ke seluruh state form (`values`, `errors`, `touched`, `dirty`, `valid`, `submitting`, dll.).

Akibatnya:
- Setiap **1 keystroke** pada 1 field memicu re-render pada **Form Root**, **Summary/Footer**, dan **seluruh 32 `<Field>`** secara bersamaan.
- Ketika komponen field memakai UI library berat atau validasi berjalan di setiap perubahan nilai, total `Scripting` & `Rendering` di main thread meningkat drastis dan berisiko menurunkan **INP (Interaction to Next Paint)**.

---

## 2. Solusi Teknis (Variabel Terisolasi)

Zero business logic mutation: data awal (`INITIAL_PO_FORM_VALUES`), fungsi validasi (`validatePoForm`), dan kalkulasi ringkasan (`calculatePoSummary`) **100% identik** pada kedua mode.

1. **Broken Mode (`BrokenPoForm`)**:
   - `<Form onSubmit={...} initialValues={...} validate={...}>` tanpa `subscription`.
   - Membaca `values`, `dirty`, `invalid`, `submitting` langsung di render prop root `<Form>`.
2. **Optimized Mode (`OptimizedPoForm`)**:
   - `<Form subscription={{ submitting: true }} ...>` sehingga root form tidak ikut re-render saat user mengetik.
   - Setiap field dibungkus `React.memo` (`MemoizedPoField`) dengan `<Field subscription={{ value: true, error: true, touched: true }}>`.
   - Ringkasan & tombol submit diisolasi ke `OptimizedPoFooter` (`React.memo`) menggunakan `<FormSpy subscription={{ values: true, dirty: true, invalid: true, submitting: true }}>`.

---

## 3. Hasil Pengukuran Empiris (Production Build `npm run start`, Chrome Incognito)

Build output (`/exp/04-form-rerender`): Page Size `23.7 kB`, First Load JS `236 kB` (dengan `antd`).

| Metrik | Broken Mode (Full Subscription) | Optimized Mode (Granular Subscription) | Perubahan |
| :--- | :---: | :---: | :---: |
| **`Form Root` Render Count** | `33x` | `3x` | **-90.9%** |
| **INP (Interaction to Next Paint)** | `50 ms` | `45 ms` | **-10.0%** |
| **CLS** | `0.00` | `0.00` | `0` |
| **DevTools Scripting** | `258 ms` *(range 33.34 s)* | `133 ms` *(range 30.06 s)* | **-48.4%** |
| **DevTools Rendering** | `125 ms` | `114 ms` | **-8.8%** |
| **DevTools Painting** | `88 ms` | `92 ms` | `+4.5%` |

*(Catatan: Pada pengujian awal sebelum migrasi ke `antd` dengan input HTML polos dan sesi ketik lebih panjang, `Form Root` & `Field:supplierName` mencatat `166x` vs `3x` / `6x` dengan Scripting `264 ms` vs `145 ms`.)*

---

## 4. Keputusan & Trade-offs

- **Kapan wajib dipakai:** Form dengan `>= 15–30` fields, atau form dengan komponen input berat (mis. Ant Design `Select`, `DatePicker`, `InputNumber`), atau saat summary/kalkulasi total berada di footer yang sama.
- **Trade-off:**
  - Membutuhkan disiplin memisahkan komponen pembaca state global ke `<FormSpy>` agar tidak membaca `values`/`invalid` dari root `<Form>`.
  - Komponen wrapper section/field perlu dibungkus `React.memo` (atau `useMemo`) agar tetap terisolasi jika parent page mengalami re-render.
