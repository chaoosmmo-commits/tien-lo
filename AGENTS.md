# AGENTS.md — Quy tắc tinh gọn cho dự án **Tiên Lộ** (`chaoosmmo-commits/tien-lo`)

## Định hướng cốt lõi
- **Thể loại:** 2D Side-Scrolling Action RPG Tiên Hiệp (**Dead Cells × Terraria**): chặt chém tốc độ cao (đơn giản 5 nút: Chém Combo, Skill Vũ Khí, Lướt Né i-frame, Nhảy 2 bước / Đỡ Đòn, Hồ Lô) + thế giới mở phân tầng khám phá hang động, đánh quái/Boss rớt trang bị mặc đổi ngoại hình trực tiếp.
- **Nhân vật:** 1 nhân vật mặc định tùy chỉnh lúc đầu (Nam/Nữ, tông da, mắt, màu mắt, ấn ký, kiểu tóc, màu tóc) + mặc 5 ô trang bị hiển thị trực tiếp (**Mũ · Áo · Quần · Phi Phong · Vũ Khí**).

## 6 Quy Tắc Kỷ Luật Sắt (Tiết Kiệm Usage & Chất Lượng Cao)
1. **Mô-đun nhỏ gọn (`< 350 dòng/file`):** Tách rõ từng file theo trách nhiệm. CẤM tạo file quái vật ngàn dòng.
2. **Gom batch chỉnh sửa:** Sửa nhiều file liên quan cùng lúc → `npm run typecheck` nhanh giữa chừng → chỉ build + chụp đúng **1 ảnh Contact Sheet JPEG 3×3** kiểm định mắt ở cuối mỗi mốc.
3. **1 Agent duy nhất:** Không gọi subagent trừ khi chủ dự án yêu cầu.
4. **Hiệu năng 60 FPS:** Khóa 60 FPS, `0 backdrop-filter: blur`, PC chuẩn `1280×720` (16:9), Mobile ngang gọn gàng không chồng nút.
5. **Link test vĩnh viễn 24/7:** Mọi mốc đều push `main` để tự động deploy **GitHub Pages** (`https://chaoosmmo-commits.github.io/tien-lo/`), không phụ thuộc `file://` trên VM.
6. **Tài liệu ngắn gọn:** Giữ `AGENTS.md` < 60 dòng để không đốt token ngữ cảnh mỗi lượt chat.
