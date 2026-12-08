# TIÊN LỘ — BỘ TIÊU CHUẨN NHÂN VẬT VĨNH VIỄN (`Hero Standard v1.0 · Side-Scrolling`)

> **Chốt vĩnh viễn cho toàn bộ game Tiên Lộ (`tien-lo`):**
> - **Thể loại:** 2D Side-Scrolling Action RPG (nhìn ngang 3/4 quay mặt sang **PHẢI**, tự lật sang **TRÁI** bằng code).
> - **Tỷ lệ nhân vật:** **Tiên Hiệp vừa vặn `1:5.5`** (đầu 1 phần, thân + chân ~4.5 phần — thanh thoát, oai vệ nhưng gọn chắc, đọc rõ từng chi tiết ở cỡ game side-scrolling `128×128`).
> - **Ngoại hình & Trang bị:** Trang bị (Giáp, Mũ, Hài, Ngọc Bội, Pháp Bảo) **chỉ cộng chỉ số & mở kỹ năng**, KHÔNG thay mảnh ngoại hình rời. Ngoại hình đổi bằng **Skin nguyên bộ** (liền khối 100%, không lệch khớp).
> - **Vũ khí đổi tự do (`Weapon Socket System`):** Mọi nhân vật/Skin trong ảnh & video **BẮT BUỘC 100% TAY KHÔNG**. Vũ khí vẽ riêng thành 1 ảnh PNG thẳng đứng (mũi 12h, cán 6h) có 3 điểm neo (`gripPivot`, `centerPivot`, `tipPivot`) gắn động vào khớp tay (`handSocket`) theo từng frame.
> - **Hiệu ứng chiêu thức:** **100% `pixelfx`** Dual-Buffer (`color` + `light`). Video AI **TUYỆT ĐỐI KHÔNG** vẽ lửa, khói, sét, tia chém hay vũ khí.

---

## 1. Quy Chuẩn Video AI 15 Giây `3×1` (Tiết Kiệm 3× — 1 Video = 3 Nhân Vật!)

- **Khung hình:** `1920×1080` (`16:9`), chia đúng **3 ô ngang `640×1080`** (`3×1`).
- **Nền:** Xanh lá `#00FF00` phẳng tuyệt đối, không bóng đổ sàn, không chữ, không viền lưới.
- **Bố cục:** Mỗi ô chứa **1 nhân vật/Skin độc lập**, đứng ở góc **nghiêng 3/4 quay mặt sang PHẢI**, căn giữa ô, chừa lề thoáng tối thiểu `15%` xung quanh để tay/chân/tóc/áo không bao giờ chạm biên ô.
- **Nội dung:** `DRY BODY-ONLY ANIMATION` (chỉ chuyển động cơ thể khô, 100% tay không).

### Timeline Chuẩn 15 Giây Side-Scrolling (6 Mốc Đồng Bộ Cả 3 Ô):
| Mốc (giây) | Thời lượng | Animation | Frame xuất (`128×128`) | Ghi chú |
|---|---|---|---|---|
| `0.0s – 2.5s` | 2.5s | **IDLE** | `4f` (`512×128`) | Đứng thở nhẹ, tóc & vạt áo đung đưa nhẹ |
| `2.5s – 5.0s` | 2.5s | **RUN** | `6f` (`768×128`) | Chạy ngang sang phải tại chỗ, luân phiên chân tay |
| `5.0s – 7.5s` | 2.5s | **JUMP / FALL** | `3f` (`384×128`) | Bật nhảy co gối lên cao → lơ lửng đỉnh → rơi đáp |
| `7.5s – 11.0s` | 3.5s | **COMBAT 3-HIT** | `4f` (`512×128`) | Lấy đà → Vung/Đánh 1 → Vung ngược 2 → Kết liễu 3 |
| `11.0s – 13.0s` | 2.0s | **GUARD + DASH** | `2f` (`256×128`) | `1s` Thủ thế đỡ đòn + `1s` Lao người lướt né |
| `13.0s – 15.0s` | 2.0s | **CAST + MEDITATE** | `2f` (`256×128`) | `1s` Vận khí/Phóng chiêu + `1s` Tọa thiền tụ linh |

> **Tổng cộng:** **21 frame sạch** / nhân vật × **3 nhân vật** = **63 frame chuẩn** chỉ từ **1 video 15 giây duy nhất**!
> Biên dịch tự động bằng lệnh:
> ```bash
> python3 tools/video-3x1-compiler.py input_15s.mp4 --names pham_nhan_1,pham_nhan_2,luyen_khi_1 --out public/sprites/heroes
> ```

---

## 2. Lộ Trình 4 Video 15s Cho Toàn Bộ Phàm Nhân + 10 Class Tiên Lộ

| Video 15s | Ô 1 (Trái) | Ô 2 (Giữa) | Ô 3 (Phải) |
|---|---|---|---|
| **Video 1 (Khởi Nguyên)** | **Phàm Nhân · Áo Vải Gai** (Default) | **Phàm Nhân · Nón Lá Trúc** (Skin 2) | **Ngự Kiếm Tu** (Class 1 · Thanh Vân) |
| **Video 2 (Cận Chiến)** | **Trọng Kiếm Tu** (Class 2) | **Khoái Kiếm Tu** (Class 3) | **Thương Tu** (Class 4) |
| **Video 3 (Tầm Xa & Pháp)** | **Cung Tu** (Class 5) | **Thể Tu** (Class 6) | **Lôi Pháp Tu** (Class 7) |
| **Video 4 (Trận & Ma Đạo)** | **Phù Trận Sư** (Class 8) | **Ma Đạo Tu** (Class 9) | **Ngự Hồn / Khôi Lỗi Sư** (Class 10) |

---

## 3. Quy Chuẩn Vũ Khí Đổi Tự Do (`Weapon Standard v1.0`)

- **1 ảnh PNG nền trong suốt**, vẽ **thẳng đứng (mũi hướng 12 giờ, chuôi/cán hướng 6 giờ)**, tỉ lệ pixel đồng bộ với nhân vật `128×128`.
- Khai báo trong registry bằng **3 điểm neo chuẩn hóa (`0..1`)**:
  - `gripPivot`: vị trí tay cầm khớp vào `handSocket` của từng frame.
  - `centerPivot`: trọng tâm xoay khi vung/ném/phi kiếm.
  - `tipPivot`: đầu mũi vũ khí để neo VFX `pixelfx` (vệt chém, tia sét, mũi tên).
