import '../upgrade3d.css';
import { computeMasterPose, resolveKataMove } from '../code5/choreography';
import { MOVE_DURATIONS, MoveId, OUTFITS, OutfitId, WEAPON_LABELS, WeaponKind } from '../code5/types';
import { DeadCellsUpgradeEngine, PixelChannel } from './deadCellsPipeline';
import { UpgradeStage } from './skinnedHero';

const canvas = document.getElementById('u3-canvas') as HTMLCanvasElement;
const diffSheet = document.getElementById('u3-bake-diff') as HTMLCanvasElement;
const normSheet = document.getElementById('u3-bake-norm') as HTMLCanvasElement;
const engine = new DeadCellsUpgradeEngine(canvas);

const state = {
  stage: '4.3' as UpgradeStage,
  channel: 'split' as PixelChannel,
  pixelH: 128,
  splitPos: 0.50,
  weapon: 'sword' as WeaponKind,
  outfit: 'mortal' as OutfitId,
  move: 'attack1' as MoveId,
  autoKata: true,
  slowMo: false,
  showSkeleton: false,
  isDay: false,
  orbitYaw: 0.34,
  orbitPitch: 0.11,
  totalTime: 0,
  moveTime: 0,
};

const STAGE_COPY: Record<UpgradeStage, { title: string; badge: string; tech: string[]; feel: string[]; next: string }> = {
  '4.0': {
    title: 'Nấc 4.0 — Bản 3D Khối Cứng Ban Đầu',
    badge: '26 Khớp Rời · Đối Chiếu',
    tech: [
      '<b>Khối hình học rời:</b> Tay, chân, thân là các ống trụ tách biệt nên khi gập mạnh vẫn thấy dáng búp bê.',
      '<b>Cột sống 1 đốt cứng:</b> Cúi/ngửa chỉ gập tại đúng 1 điểm eo.',
      '<b>Animation hàm toán:</b> Chưa có vật lý lò xo quán tính hay gập mũi chân.',
    ],
    feel: [
      'Dùng làm mốc đối chiếu để anh bấm qua <b>Nấc 4.1 → 4.2 → 4.3</b> thấy ngay sự khác biệt!',
    ],
    next: 'Bấm sang <b>Nấc 4.1</b> để thấy nâng cấp về Chi Tiết & Điêu Khắc, hoặc <b>Nấc 4.2</b> để thấy bộ xương liền khối 48 khớp!',
  },
  '4.1': {
    title: 'Nấc 4.1 — Điêu Khắc Giải Phẫu & Atlas 512px',
    badge: 'Mũi/Cằm 3D · 14 Lọn Tóc Cong',
    tech: [
      '<b>Độ chi tiết hình khối:</b> Khuôn mặt có sống mũi nổi 3D & cằm V-line, <b>14 lọn tóc uốn cong TubeGeometry</b> ôm thái dương + trâm ngọc + 2 dải lụa.',
      '<b>Chất liệu 512×512 vẽ bằng code:</b> Vải lụa dệt, hoa văn mây vàng/vảy giáp, cổ áo chéo, giáp vai nhiều tầng & 4 vạt tà bào.',
      '<b>Khuôn mặt 512px hoạt hình:</b> Mắt chớp, đồng tử linh khí 2 đốm sáng, lông mày kiếm cau theo lực đánh.',
    ],
    feel: [
      'Hình dáng nhân vật đẹp và sang hơn Nấc 4.0 gấp nhiều lần, nhưng vẫn giữ chuyển động cứng của bản cũ để anh tách bạch 2 yếu tố.',
    ],
    next: 'Bấm sang <b>Nấc 4.2</b> để kích hoạt <b>SkinnedMesh 48 khớp liền khối + Cột sống 3 đốt + Lò xo quán tính</b>!',
  },
  '4.2': {
    title: 'Nấc 4.2 — SkinnedMesh Liền Khối 48 Khớp & Vật Lý Lò Xo',
    badge: '48 Bones · Smooth Skinning · Spring-Damper',
    tech: [
      '<b>TRUE THREE.SkinnedMesh liền khối:</b> Thân, cánh tay, ống quần biến dạng dẻo theo trọng số 4 xương — gập gối 115° / khuỷu 135° <b>0 đường cắt khớp</b>!',
      '<b>Độ dẻo 48 khớp:</b> Cột sống <b>3 đốt chữ S</b> (spine1/spine2/chest), <b>xương đòn</b> nhấc vai khi giơ kiếm/kéo cung, <b>gập cổ chân + nhón mũi chân (Foot-Roll)</b>, bàn tay có cụm ngón nắm/mở.',
      '<b>Animation siêu mượt:</b> <b>Lò xo bậc 2 (Spring-Damper)</b> tạo quán tính nảy mượt cho đầu, 9 đốt đuôi tóc, 6 đốt dải lụa, 4 vạt áo, bầu rượu + áo choàng Cloth 7×9 + <b>Vệt kiếm 3D chạy theo quỹ đạo lưỡi thật!</b>',
    ],
    feel: [
      '<b>ĐÂY LÀ TRẦN CAO NHẤT CỦA 3D THUẦN CODE:</b> Xoay 360°, đánh mượt như phim hoạt hình hành động, bật <b>Soi 48 Xương</b> + <b>Quay Chậm 0.3×</b> để kiểm chứng!',
    ],
    next: 'Bấm sang <b>Nấc 4.3</b> để xem điều kỳ diệu: <b>đẩy thẳng bản 4.2 này về Pixel Art chuẩn Dead Cells + Bake Sprite Sheet!</b>',
  },
  '4.3': {
    title: 'Nấc 4.3 — Đẩy 3D 4.2 Về Pixel Chuẩn Dead Cells!',
    badge: 'Quy Trình Thật Của Dead Cells · 1px + Normal Map',
    tech: [
      '<b>CÓ — 100% ĐẨY VỀ PIXEL ĐƯỢC VÀ CÒN ĐẸP HƠN VẼ TAY!</b> Chính hãng Motion Twin làm game <b>Dead Cells</b> theo đúng quy trình này.',
      '<b>Pass 1 + Pass 2 GLSL:</b> Camera Chính Giao (0 méo) xuất đồng thời <b>Kênh Màu + Kênh Depth + Kênh Normal Map 3D</b> → kẻ viền mực <code>1px</code> sắc cạnh + rãnh nếp giáp thông minh + Bayer 4×4 Dither!',
      '<b>2 Cách Xuất Game:</b> Chạy <b>Realtime Shader</b> (đổi 1000 giáp/vũ khí tức thì) HOẶC bấm <b>📸 Bake Sprite Sheet 8 Frame + Normal Map</b> ở dưới để xuất ảnh PNG nhẹ tênh cho game 2D!',
    ],
    feel: [
      'Kéo <b>Thanh gạt Chia Đôi</b> để so sánh trực tiếp <b>Trái = 3D 48 Khớp (4.2)</b> vs <b>Phải = Pixel Art (4.3)</b> ngay trên cùng 1 nhân vật đang đánh!',
      'Bấm <b>Soi Kênh Normal Map 3D</b> để thấy bản đồ pháp tuyến xanh-tím giúp đèn lồng & tia chiêu chiếu sáng chuẩn Mức 2!',
    ],
    next: 'Chốt quy trình này cho <b>Tiên Lộ</b>: chỉ cần hoàn thiện bộ 3D 48 khớp 1 lần là có ngay hàng trăm bộ chiêu Pixel Art siêu mượt 60 FPS!',
  },
};

const sideInfo = document.getElementById('u3-side-info')!;
const fpsEl = document.getElementById('u3-fps')!;
const stageTagEl = document.getElementById('u3-stage-tag')!;
const phaseChipEl = document.getElementById('u3-phase-chip')!;
const splitInput = document.getElementById('u3-split') as HTMLInputElement;
const splitValEl = document.getElementById('u3-split-val')!;
const pixelBar = document.getElementById('u3-pixel-bar')!;

function renderSidebar(): void {
  const c = STAGE_COPY[state.stage];
  sideInfo.innerHTML = `
    <div>
      <h2>${c.title}</h2>
      <span class="u3-badge">${c.badge}</span>
    </div>
    <div class="u3-box jade">
      <h4>Nâng Cấp Kỹ Thuật Ở Nấc Này</h4>
      <ul>${c.tech.map((t) => `<li>${t}</li>`).join('')}</ul>
    </div>
    <div class="u3-box">
      <h4>Trải Nghiệm Thực Tế (${WEAPON_LABELS[state.weapon]} · ${OUTFITS[state.outfit].name})</h4>
      <ul>${c.feel.map((t) => `<li>${t}</li>`).join('')}</ul>
    </div>
    <div class="u3-box warn">
      <h4>Bước Tiếp Theo</h4>
      <ul><li>${c.next}</li></ul>
    </div>
  `;
}

function syncUI(): void {
  document.querySelectorAll<HTMLButtonElement>('[data-stage]').forEach((b) =>
    b.classList.toggle('active', b.dataset.stage === state.stage),
  );
  document.querySelectorAll<HTMLButtonElement>('[data-wpn]').forEach((b) =>
    b.classList.toggle('active', b.dataset.wpn === state.weapon),
  );
  document.querySelectorAll<HTMLButtonElement>('[data-outfit]').forEach((b) =>
    b.classList.toggle('active', b.dataset.outfit === state.outfit),
  );
  document.querySelectorAll<HTMLButtonElement>('[data-move]').forEach((b) =>
    b.classList.toggle('active', !state.autoKata && b.dataset.move === state.move),
  );
  document.querySelectorAll<HTMLButtonElement>('[data-ch]').forEach((b) =>
    b.classList.toggle('active', b.dataset.ch === state.channel),
  );
  document.querySelectorAll<HTMLButtonElement>('[data-px]').forEach((b) =>
    b.classList.toggle('active', Number(b.dataset.px) === state.pixelH),
  );
  (document.getElementById('u3-auto')!).classList.toggle('active', state.autoKata);
  (document.getElementById('u3-auto')!).textContent = state.autoKata ? 'Tự Múa Võ: BẬT' : 'Tự Múa Võ: TẮT';
  (document.getElementById('u3-slow')!).classList.toggle('active', state.slowMo);
  (document.getElementById('u3-skel')!).classList.toggle('active', state.showSkeleton);
  (document.getElementById('u3-day')!).textContent = state.isDay ? 'Ngày' : 'Đêm';
  pixelBar.style.opacity = state.stage === '4.3' ? '1' : '0.55';
  splitValEl.textContent = `${Math.round(state.splitPos * 100)}%`;
  splitInput.value = String(Math.round(state.splitPos * 100));

  const chName = state.channel === 'split' ? 'CHIA ĐÔI 3D ↔ PIXEL' : (state.channel === 'normal' ? 'KÊNH NORMAL MAP 3D' : `PIXEL ${state.pixelH}px DEAD CELLS`);
  stageTagEl.textContent = state.stage === '4.3' ? `NẤC 4.3 · ${chName}` : `NẤC ${state.stage} · FULL HD 3D`;
  renderSidebar();
}

function triggerBake(): void {
  const activeMove = state.autoKata ? resolveKataMove(state.totalTime).move : state.move;
  engine.bake8FrameSheet(diffSheet, normSheet, activeMove, OUTFITS[state.outfit], state.weapon, state.pixelH, state.isDay);
}

// Bindings
document.querySelectorAll<HTMLButtonElement>('[data-stage]').forEach((b) => {
  b.onclick = () => { state.stage = b.dataset.stage as UpgradeStage; syncUI(); };
});
document.querySelectorAll<HTMLButtonElement>('[data-wpn]').forEach((b) => {
  b.onclick = () => { state.weapon = b.dataset.wpn as WeaponKind; syncUI(); triggerBake(); };
});
document.querySelectorAll<HTMLButtonElement>('[data-outfit]').forEach((b) => {
  b.onclick = () => { state.outfit = b.dataset.outfit as OutfitId; syncUI(); triggerBake(); };
});
document.querySelectorAll<HTMLButtonElement>('[data-move]').forEach((b) => {
  b.onclick = () => { state.autoKata = false; state.move = b.dataset.move as MoveId; state.moveTime = 0; syncUI(); triggerBake(); };
});
document.querySelectorAll<HTMLButtonElement>('[data-ch]').forEach((b) => {
  b.onclick = () => { state.stage = '4.3'; state.channel = b.dataset.ch as PixelChannel; syncUI(); };
});
document.querySelectorAll<HTMLButtonElement>('[data-px]').forEach((b) => {
  b.onclick = () => { state.stage = '4.3'; state.pixelH = Number(b.dataset.px); syncUI(); triggerBake(); };
});

document.getElementById('u3-auto')!.onclick = () => { state.autoKata = !state.autoKata; syncUI(); };
document.getElementById('u3-slow')!.onclick = () => { state.slowMo = !state.slowMo; syncUI(); };
document.getElementById('u3-skel')!.onclick = () => { state.showSkeleton = !state.showSkeleton; syncUI(); };
document.getElementById('u3-day')!.onclick = () => { state.isDay = !state.isDay; syncUI(); };
document.getElementById('u3-cam-reset')!.onclick = () => { state.orbitYaw = 0.34; state.orbitPitch = 0.11; };
document.getElementById('u3-bake')!.onclick = () => { triggerBake(); };
document.getElementById('u3-download-sheet')!.onclick = () => {
  const a = document.createElement('a');
  a.download = `tienlo_${state.outfit}_${state.weapon}_8frames_${state.pixelH}px.png`;
  a.href = diffSheet.toDataURL('image/png');
  a.click();
};
splitInput.oninput = () => {
  state.stage = '4.3';
  state.channel = 'split';
  state.splitPos = Number(splitInput.value) / 100;
  syncUI();
};

// 360° Orbit Mouse Drag
let drag = false, lx = 0, ly = 0;
canvas.addEventListener('pointerdown', (e) => {
  drag = true; lx = e.clientX; ly = e.clientY;
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (!drag) return;
  state.orbitYaw -= (e.clientX - lx) * 0.011;
  state.orbitPitch = Math.max(-0.22, Math.min(0.56, state.orbitPitch + (e.clientY - ly) * 0.008));
  lx = e.clientX; ly = e.clientY;
});
canvas.addEventListener('pointerup', () => { drag = false; });

let paused = false;
function renderOnce(dt: number): void {
  state.totalTime += dt;
  let activeMove = state.move;
  let activeMoveTime = state.moveTime;
  if (state.autoKata) {
    const k = resolveKataMove(state.totalTime);
    activeMove = k.move;
    activeMoveTime = k.localTime;
  } else {
    state.moveTime += dt;
    const dur = MOVE_DURATIONS[state.move];
    if (state.moveTime >= dur) state.moveTime %= dur;
    activeMoveTime = state.moveTime;
  }
  const pose = computeMasterPose(state.weapon, activeMove, activeMoveTime, state.totalTime);
  engine.renderFrame(
    pose, OUTFITS[state.outfit], state.weapon, state.stage, state.channel,
    state.pixelH, state.splitPos, state.orbitYaw, state.orbitPitch,
    state.isDay, state.showSkeleton, dt || 0.016, state.totalTime,
  );
  phaseChipEl.textContent = pose.phaseLabel;
}

// Playwright Visual Audit Hook
(window as unknown as Record<string, unknown>).__upgrade3dApp = {
  state,
  syncUI,
  triggerBake,
  setPaused: (v: boolean) => { paused = v; },
  freezeAt: (move: MoveId, frac: number) => {
    state.autoKata = false;
    state.move = move;
    const targetT = MOVE_DURATIONS[move] * frac;
    engine.hero.bladeTrail.reset();
    syncUI();
    // Run 8 smooth mini frames so real BladeRibbonTrail & Spring-Damper form a sleek crescent arc!
    const span = 0.095;
    const baseT = Math.max(0, targetT - span);
    for (let i = 0; i <= 8; i++) {
      state.moveTime = baseT + (i / 8) * (targetT - baseT);
      renderOnce(0.012);
    }
  },
};

syncUI();
// Pre-bake an initial 8-frame Sword Run sheet right on startup so user sees it immediately!
engine.bake8FrameSheet(diffSheet, normSheet, 'run', OUTFITS.mortal, 'sword', 128, false);

let lastTs = performance.now();
let fpsSmooth = 60;
let tick = 0;
function loop(now: number): void {
  const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
  lastTs = now;
  if (!paused) {
    fpsSmooth = fpsSmooth * 0.9 + (1 / rawDt) * 0.1;
    renderOnce(state.slowMo ? rawDt * 0.30 : rawDt);
    tick++;
    if (tick % 8 === 0) fpsEl.textContent = `${Math.round(fpsSmooth)} FPS`;
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
