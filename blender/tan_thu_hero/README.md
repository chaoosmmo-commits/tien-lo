# Phàm Nhân "Tân Thủ" — Blender 4.0 Rigged Side-Scrolling Hero & Cycles Sprite Baker

Pipeline 3D-to-2D thuần nhân vật (0 diorama/đế đất) cho game hành động Side-Scrolling **Tiên Lộ**.

## Cấu trúc mô-đun
- `hero_materials.py`: 25 vật liệu PBR vẽ tay (`Principled BSDF` + `Ambient Occlusion` Multiply + `Noise`/`ColorRamp`).
- `hero_rig_and_mesh.py`: Dựng hình giải phẫu nam thanh niên Á Đông, mắt hạnh + catchlight, 24 lọn tóc dải dẹt + búi củ tỏi + trâm gỗ + 2 dải lụa, áo bố y chàm bạc màu + tạp dề nâu + miếng vá khâu chỉ + dây thừng xoắn + xà cạp + dép rơm + gùi mây + chiếu cói + tay nải + hồ lô + đồng xu lỗ vuông + vỏ kiếm + **Thô Thiết Cổ Kiếm** gắn chặt tay phải trên khung xương `Hero_Rig` chuẩn hóa trục xoay XZ.
- `hero_animations.py`: 7 chuỗi hoạt ảnh chiến đấu Side-Scrolling (`72 frame @ 16 FPS`):
  1. `idle` (f1–12): Đứng thủ kiếm thở nhịp & dải tóc phấp phới
  2. `run` (f13–24): Chạy khinh công nghiêng người, kéo kiếm phía sau
  3. `jump` (f25–32): Nhảy khinh công thu gối giữa không trung
  4. `attack1` (f33–42): **Hoành Trảm** — chém ngang xé gió
  5. `attack2` (f43–52): **Thượng Long Trảm** — hất kiếm rồng vươn lên trời
  6. `attack3` (f53–64): **Phá Thiên Trảm** — bật nhảy giơ cao chém bổ xuống
  7. `dash` (f65–72): **Thuấn Bộ** — lướt thấp siêu tốc
- `bake_sprites.py`: Render Cycles CPU nền trong suốt + hậu kỳ viền mực nâu đen `#231914` không halo + kiểm tra 0 cắt biên, xuất đồng thời:
  - `public/sprites/blender-hero/tan_thu_hd256.png` (`12×6 @ 256×256`, 2.5D HD Illustrated)
  - `public/sprites/blender-hero/tan_thu_px128.png` (`12×6 @ 128×128`, Pixel Art Dead Cells)
  - `public/sprites/blender-hero/tan_thu_meta.json` (tọa độ 2D chuôi/mũi kiếm từng frame & baseline chân)
  - `public/sprites/blender-hero/tan_thu_hero_rigged.glb` (mô hình 3D có xương & 72 frame)

## Chạy lại trong Blender 4.0
```bash
# Xem trước 8 góc + cận mặt (~20s)
blender --background --python blender/tan_thu_hero/bake_sprites.py -- --preview

# Bake toàn bộ 72 frame + HD256 + Pixel128 + meta.json + .glb (~90s)
blender --background --python blender/tan_thu_hero/bake_sprites.py -- --bake-all
```
