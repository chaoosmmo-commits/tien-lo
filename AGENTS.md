# AGENTS.md — Quy tắc tinh gọn cho dự án **Tiên Lộ** (`chaoosmmo-commits/tien-lo`)

## Quyết Định Kiến Trúc Đã Chốt Vĩnh Viễn
- **Thể loại:** 2D Side-Scrolling Action RPG Tiên Hiệp (**Dead Cells × Terraria**): chặt chém tốc độ cao đơn giản (5 nút: Chém Combo, Skill Vũ Khí, Lướt Né i-frame, Nhảy 2 bước / Phản Đòn, Hồ Lô) + thế giới mở phân tầng (Căn cứ / Lò Rèn → Rừng → Hang động → Địa uyên), đánh quái/Boss rớt trang bị mặc đổi ngoại hình trực tiếp.
- **Nhân vật & Animation:**
  - Chuẩn mỹ thuật **Ảnh 2 — HD-2D Pixel Art Cao Ráo Tỉ Lệ 1:6** (Phàm Nhân vừa thức tỉnh Linh Căn làm dáng khởi đầu).
  - **3 Class / 3 Hệ Vũ Khí khởi đầu:** **Kiếm (`Sword`) · Cung (`Bow`) · Giáo (`Spear`)**, mỗi hệ có bộ animation riêng từ **Video AI 15s chia `3×1` nền xanh `#00FF00` — 100% TAY KHÔNG (`BARE-HANDED, DRY BODY-ONLY`)**.
  - **Vũ khí rời 100%:** Toàn bộ Kiếm, Cung, Giáo đều tách rời thành sprite riêng gắn vào điểm neo lòng bàn tay (`handGripSocket`) để nhặt và thay đổi vô hạn loại vũ khí về sau.
- **Hệ thống Hiệu Ứng VFX (CHỐT MỨC 2):**
  - Toàn bộ skill, vệt chém, mũi tên, ánh sáng chiến đấu và hiệu ứng môi trường dùng **Mức 2 — WebGL2 Custom GLSL Shader HD-2D** (ánh sáng điểm 3D động, dải kiếm quang 60 FPS, hạt vật lý GPU, GLSL procedural shader có độ hạt pixel khớp HD-2D & Selective Bloom mượt 60 FPS cả PC lẫn Mobile).

## 6 Quy Tắc Kỷ Luật Sắt (Tiết Kiệm Usage & Chất Lượng Cao)
1. **Mô-đun nhỏ gọn (`< 350 dòng/file`):** Tách rõ từng file theo trách nhiệm; CẤM file ngàn dòng.
2. **Gom batch chỉnh sửa:** Sửa nhiều file liên quan cùng lúc → `npm run typecheck` nhanh → chỉ build + chụp đúng **1 ảnh Contact Sheet JPEG 3×3** kiểm định mắt ở cuối mỗi mốc.
3. **1 Agent duy nhất:** Không gọi subagent trừ khi chủ dự án yêu cầu.
4. **Hiệu năng 60 FPS:** Khóa 60 FPS, `0 backdrop-filter: blur`, PC chuẩn `1280×720` (16:9), Mobile ngang gọn gàng không chồng nút.
5. **Link test vĩnh viễn 24/7:** Mọi mốc đều push `main` để tự động deploy **GitHub Pages** (`https://chaoosmmo-commits.github.io/tien-lo/`), không phụ thuộc `file://` trên VM.
6. **Tài liệu ngắn gọn:** Giữ `AGENTS.md` < 40 dòng để không đốt token ngữ cảnh mỗi lượt chat.
