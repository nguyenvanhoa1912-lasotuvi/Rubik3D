# Rubik 3D Master — Học & Chơi Rubik (Android)

Ứng dụng Android chạy offline: khối Rubik 3D 2×2 / 3×3 / 4×4, giáo trình 5 cấp (LBL → 4LLL → CFOP đầy đủ → chuyên gia),
bộ giải Kociemba (3×3), nhập màu từ khối thật, đồng hồ & thống kê ao5/ao12.

## Build bằng GitHub Actions
1. Tạo repo mới (vd. `Rubik3D`), đẩy toàn bộ thư mục này lên nhánh `main`.
2. Vào tab **Actions** → workflow **Build Rubik 3D** tự chạy → tải artifact `Rubik3D-debug-apk` để cài thử.
3. Muốn có **AAB ký sẵn cho Google Play**: thêm 4 Secrets (Settings → Secrets and variables → Actions):
   - `KEYSTORE_BASE64` — file .jks mã hóa base64 (`base64 -w0 release.jks`)
   - `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD`
   (Nếu repo cũ dùng tên Secrets khác, sửa phần `env:` trong `.github/workflows/android.yml` cho khớp.)
4. `versionCode` = số lần chạy workflow (`github.run_number`) → mỗi lần build tự tăng.

Package: `vn.nguyenvanhoa.rubik3d` · minSdk 26 · targetSdk 35.

## Cấu trúc
- `app/src/main/assets/www/` — toàn bộ game (HTML/CSS/JS, three.js, cubejs). Có thể mở thử bằng trình duyệt qua một web server cục bộ.
- `app/src/main/java/.../MainActivity.java` — WebView + WebViewAssetLoader (https nội bộ, không cần Internet).
- `play-store-icon-512.png` — icon 512×512 cho trang Google Play.

## Thư viện mã nguồn mở
- three.js r170 — MIT
- cubejs 1.3.2 (Kociemba two-phase) — MIT
