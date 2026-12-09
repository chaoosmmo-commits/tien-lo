# Stylized Wuxia RPG Diorama — "Tân Thủ" (Blender 4.0 Python `bpy`)

Bộ script dựng mô hình 3D Isometric Diorama phong cách **Stylized Wuxia RPG** theo chuẩn mô-đun sạch, quản lý chặt bằng 5 Collections và vật liệu **Hand-Painted Stylized PBR (`Principled BSDF` + `Ambient Occlusion` Multiply + Procedural Noise/ColorRamp)** + viền mực **Freestyle `#2A2018`**.

## Cấu trúc 5 Collections trong Blender
1. `01_Camera_Lighting` — Camera True Isometric (`ORTHO`, `(54.736°, 0°, 45°)`), `SUN` nắng ấm `#FFF4E0`, `AREA` fill mát `#D6E6FF`, `POINT` vàng ấm `#FFB84D` trong lồng đèn.
2. `02_Terrain_Base` — Khối đất `3.2m × 3.2m × 0.46m` có Displace `CLOUDS` 4 mặt cắt đất đá, shader liền mạch đường đất chéo + cỏ rêu, 23 phiến đá lát đường vát cạnh, 7 tảng đá phủ rêu, cụm cỏ & hoa dại li ti.
3. `03_Environment_Props` — Bụi tre 6 thân chia đốt + tán lá, 2 hàng rào gỗ buộc dây thừng 3D, biển chỉ đường mũi tên khắc chữ 3D `"Tân Thủ"`, cột đèn lồng chữ L + lồng đèn cổ trang phát sáng + thùng gỗ nẹp đai.
4. `04_Character_Mortal` — Nhân vật Phàm Nhân `"Tân Thủ"` cao `~1.75m` (đứng 3/4 trước-phải, tay phải nắm quai gùi, tay trái đặt lên chuôi kiếm, búi củ tỏi + trâm gỗ + 2 dải vải, áo bố y cổ chéo + vạt nâu + miếng vá, thắt lưng dây thừng bện xoắn, quần vải rộng + xà cạp + dép rơm, gùi mây tre + chiếu cói cuộn tròn + tay nải treo cành cây, hồ lô gỗ + túi vải + đồng xu cổ tròn lỗ vuông + kiếm vỏ gỗ).
5. `05_UI_SelectionRing` — Vòng tròn chọn nhân vật phát sáng trắng mờ sát mặt đất (`Z = 0.018m`) gồm vòng ngoài, 4 vạch chia hướng & vòng nét đứt bên trong (tách khỏi Freestyle outline).

## Cách chạy từng giai đoạn

```bash
# Giai đoạn 1 & 2: Chỉ dựng Scene, Camera, Lighting, Khối đất, Props & Vòng tròn UI
blender -b --python build_all.py -- --stage 12 --samples 32 --res 768

# Chạy toàn bộ (bao gồm Nhân vật Phàm Nhân + xuất .blend & .glb + ảnh render đa góc)
blender -b --python build_all.py -- --stage all --samples 48 --res 1024 --extra-views

# Thay nhân vật bằng file .glb xuất từ Meshy / Tripo3D / Hunyuan3D (tự căn chân Z=0 & chiều cao 1.75m!)
blender -b --python build_all.py -- --stage all --import-glb /duong/dan/nhan_vat.glb --extra-views
```
