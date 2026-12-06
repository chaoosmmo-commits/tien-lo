import * as THREE from 'three';
import { MasterPose, solveIK2D } from '../code5/choreography';
import { OutfitPalette, WeaponKind } from '../code5/types';
import { paintFace512, paintRobeAtlas, SkinnedHero48, UpgradeStage } from './skinnedHero';
import { Spring1D } from './springs';

/**
 * 48-Bone Smooth SkinnedMesh Martial Arts Driver + 2nd-Order Spring-Damper Secondary Dynamics!
 * Cleanly switches feature fidelity across Stages 4.0 -> 4.1 -> 4.2 -> 4.3 so the user feels every upgrade!
 */
export class Motion48Controller {
  private spHeadPitch = new Spring1D(0);
  private spHeadYaw = new Spring1D(0);
  private spGourdZ = new Spring1D(0);
  private spGourdX = new Spring1D(0);
  private spHair0 = new Spring1D(0);
  private spHair1 = new Spring1D(0);
  private spHair2 = new Spring1D(0);
  private spSkirtF = new Spring1D(0);
  private spSkirtB = new Spring1D(0);

  private lastOutfitId = '';
  private lastFaceKey = '';

  // Scratch vectors (0 GC churn)
  private vA = new THREE.Vector3();
  private vB = new THREE.Vector3();
  private vC = new THREE.Vector3();
  private qTmp = new THREE.Quaternion();
  private upVec = new THREE.Vector3(0, 1, 0);

  syncOutfit(hero: SkinnedHero48, outfit: OutfitPalette): void {
    if (this.lastOutfitId === outfit.id) return;
    this.lastOutfitId = outfit.id;
    const m = hero.mats;
    m.skin.color.set(outfit.skin);
    m.hair.color.set(outfit.hair);
    m.inner.color.set(outfit.inner);
    m.trim.color.set(outfit.trim);
    m.sash.color.set(outfit.sash);
    m.pants.color.set(outfit.pants);
    m.wrap.color.set(outfit.wrap);
    m.boot.color.set(outfit.boot);
    m.cape.color.set(outfit.cape);
    m.glow.color.set(outfit.glow);
    (hero.auraRing.material as THREE.MeshBasicMaterial).color.set(outfit.glow);

    paintRobeAtlas(hero.robeCtx, outfit);
    hero.robeTex.needsUpdate = true;

    hero.gourdGroup.visible = outfit.hasGourd;
    hero.pauldrons.visible = outfit.hasPauldrons;
    for (const k of Object.keys(hero.hats) as OutfitPalette['hatStyle'][]) {
      hero.hats[k].visible = k === outfit.hatStyle;
    }
  }

  applyStageVisibility(hero: SkinnedHero48, stage: UpgradeStage, showInverseOutlines: boolean, showSkeleton: boolean): void {
    const isRigid40 = stage === '4.0';
    hero.skinnedMeshes.forEach((sm) => { sm.visible = !isRigid40; });
    hero.outlineMeshes.forEach((om) => { om.visible = !isRigid40 && showInverseOutlines; });
    hero.root.traverse((obj) => {
      if (obj.userData && obj.userData.isRigid40) obj.visible = isRigid40;
    });
    hero.skeletonHelper.visible = showSkeleton;
  }

  step(
    hero: SkinnedHero48,
    pose: MasterPose,
    outfit: OutfitPalette,
    weapon: WeaponKind,
    stage: UpgradeStage,
    dt: number,
    time: number,
  ): void {
    this.syncOutfit(hero, outfit);
    const b = hero.bones;
    const flexOn = stage === '4.2' || stage === '4.3';

    // Dirty-cached 512px HD Animated Anime Face Texture!
    const fKey = `${outfit.id}|${Math.round(pose.blink * 5)}|${Math.round(pose.browFurrow * 4)}|${Math.round(pose.mouthOpen * 4)}`;
    if (fKey !== this.lastFaceKey) {
      this.lastFaceKey = fKey;
      paintFace512(hero.faceCtx, outfit, pose.blink, pose.browFurrow, pose.mouthOpen);
      hero.faceTex.needsUpdate = true;
    }

    // 1. Core 3-Segment Flexible S-Curve Spine + Flip Pivot
    hero.flipPivot.position.set(pose.pelvisX, pose.pelvisY, 0);
    hero.flipPivot.rotation.set(0, 0, -pose.wholeFlip);
    b.pelvis.position.set(0, 0, 0);
    b.pelvis.rotation.set(0, pose.pelvisYaw, -pose.pelvisPitch);

    if (flexOn) {
      // Smooth S-curve distribution across 3 spine segments (lumbar -> thoracic -> chest)!
      b.spine1.rotation.set(0, pose.spineYaw * 0.30, -pose.spinePitch * 0.35);
      b.spine2.rotation.set(0, pose.spineYaw * 0.36, -pose.spinePitch * 0.35);
      b.chest.rotation.set(0, pose.spineYaw * 0.34, -pose.spinePitch * 0.30);
      // Clavicle elevation when raising arms overhead or pulling bow!
      const raiseL = Math.max(0, (pose.handF.y - 1.25) * 0.65);
      const raiseR = Math.max(0, (pose.handB.y - 1.25) * 0.65);
      b.clavL.rotation.set(raiseL, -pose.spineYaw * 0.14, 0);
      b.clavR.rotation.set(-raiseR, -pose.spineYaw * 0.14, 0);
    } else {
      // Stiffer 1-segment torso bend for 4.0 / 4.1 comparison!
      b.spine1.rotation.set(0, pose.spineYaw, -pose.spinePitch);
      b.spine2.rotation.set(0, 0, 0);
      b.chest.rotation.set(0, 0, 0);
      b.clavL.rotation.set(0, 0, 0);
      b.clavR.rotation.set(0, 0, 0);
    }

    // 2. Spring-Damped Head Follow-Through (inertial lag + smooth settle!)
    const hPitch = flexOn ? this.spHeadPitch.step(pose.headPitch, dt, 150, 14) : pose.headPitch;
    const hYaw = flexOn ? this.spHeadYaw.step(pose.headYaw, dt, 160, 15) : pose.headYaw;
    b.neck.rotation.set(0, hYaw * 0.4, -hPitch * 0.4);
    b.head.rotation.set(0, hYaw * 0.6, -hPitch * 0.6);

    // 3. Analytic 2-Bone IK for Both Legs + Articulated Ankle/Toe Foot-Roll!
    const solveLeg = (
      hip: THREE.Bone, thigh: THREE.Bone, shin: THREE.Bone, ankle: THREE.Bone, toe: THREE.Bone,
      fx: number, fy: number, fpitch: number,
    ) => {
      const ik = solveIK2D(0, 0, fx - pose.pelvisX, -(fy - pose.pelvisY) - 0.055, 0.44, 0.42, -1);
      const thighZ = Math.PI / 2 - ik.ang1;
      const shinRelZ = (Math.PI / 2 - ik.ang2) - thighZ;
      hip.rotation.set(0, -pose.pelvisYaw * 0.45, thighZ + pose.pelvisPitch);
      thigh.rotation.set(0, 0, 0);
      shin.rotation.set(0, 0, shinRelZ);
      ankle.rotation.set(0, 0, -fpitch - (thighZ + shinRelZ));
      // Toe flexes naturally upward when heel lifts on lunge/kneel/sprint push-off!
      toe.rotation.set(0, 0, flexOn ? Math.max(0, fpitch * 0.85) : 0);
    };
    solveLeg(b.hipL, b.thighL, b.shinL, b.ankleL, b.toeL, pose.footF.x, pose.footF.y, pose.footFPitch);
    solveLeg(b.hipR, b.thighR, b.shinR, b.ankleR, b.toeR, pose.footB.x, pose.footB.y, pose.footBPitch);

    // 4. Analytic 2-Bone IK for Both Arms + Wrist Twist + Articulated Finger Grip / Sword Seal!
    hero.root.updateMatrixWorld(true);
    const solveArm = (
      uarm: THREE.Bone, farm: THREE.Bone, wrist: THREE.Bone, fingers: THREE.Bone,
      tx: number, ty: number, tz: number, bend: 1 | -1, isGrip: boolean, twist: number,
    ) => {
      uarm.getWorldPosition(this.vA);
      const ik = solveIK2D(this.vA.x, -this.vA.y, tx, -ty, 0.29, 0.28, bend);
      const uZ = Math.PI / 2 - ik.ang1;
      const fRelZ = (Math.PI / 2 - ik.ang2) - uZ;
      const parentZ = -(pose.pelvisPitch + pose.spinePitch);
      const dz = tz - this.vA.z;
      uarm.rotation.set(Math.max(-0.55, Math.min(0.55, dz * 1.45)), 0, uZ - parentZ);
      farm.rotation.set(0, 0, fRelZ);
      wrist.rotation.set(0, flexOn ? twist : 0, 0);
      // Curled fist gripping weapon vs open extended Xianxia Sword-Finger Seal!
      fingers.rotation.set(0, 0, isGrip ? 0.95 : -0.18);
    };
    solveArm(b.uarmL, b.farmL, b.wristL, b.fingersL, pose.handF.x, pose.handF.y, pose.handF.z, pose.elbowFBend, true, pose.swordRoll * 0.8);
    solveArm(b.uarmR, b.farmR, b.wristR, b.fingersR, pose.handB.x, pose.handB.y, pose.handB.z, pose.elbowBBend, weapon !== 'sword', -pose.spineYaw * 0.3);

    // 5. 2nd-Order Spring-Damper Secondary Physics (Gourd, 4 Skirt Flaps, 3-Segment Hair & Silk Ribbons!)
    const gZ = flexOn ? this.spGourdZ.step(pose.gourdSwing, dt, 95, 7) : pose.gourdSwing;
    const gX = flexOn ? this.spGourdX.step(pose.pelvisYaw * 0.35, dt, 80, 6) : 0;
    b.gourd.rotation.set(gX, 0, gZ);

    const sf = flexOn ? this.spSkirtF.step(Math.max(-0.45, pose.windX * 0.16 + Math.max(0, pose.footF.x) * 0.65), dt, 110, 9) : pose.windX * 0.12;
    const sb = flexOn ? this.spSkirtB.step(pose.windX * 0.28 - 0.14, dt, 90, 8) : pose.windX * 0.18;
    b.skirtF.rotation.z = sf;
    b.skirtB.rotation.z = sb;
    b.skirtL.rotation.x = Math.abs(pose.footF.x) * 0.25 + 0.08;
    b.skirtR.rotation.x = -(Math.abs(pose.footB.x) * 0.25 + 0.08);

    // Cascading phase-delayed spring hair tails & ribbons!
    const hTarget = pose.windX * 0.32 - 0.16 + Math.sin(time * 5.2) * 0.09;
    const h0 = flexOn ? this.spHair0.step(hTarget, dt, 110, 8) : hTarget * 0.5;
    const h1 = flexOn ? this.spHair1.step(h0 * 1.18, dt, 80, 6.5) : h0 * 0.4;
    const h2 = flexOn ? this.spHair2.step(h1 * 1.25, dt, 60, 5.5) : h1 * 0.3;
    b.hairTails.forEach((hb, idx) => {
      const seg = idx % 3;
      hb.rotation.z = seg === 0 ? h0 : (seg === 1 ? h1 * 0.65 : h2 * 0.55);
    });
    b.headTails.forEach((rb, idx) => {
      const seg = idx % 3;
      rb.rotation.z = (seg === 0 ? h0 : (seg === 1 ? h1 : h2)) * 1.15 - 0.12;
    });

    hero.root.updateMatrixWorld(true);

    // 6. High-Res 7×9 3D Verlet Cloth Cape Simulation
    b.uarmL.getWorldPosition(this.vA);
    b.uarmR.getWorldPosition(this.vB);
    const cols = hero.capeCols, rows = hero.capeRows, nodes = hero.capeNodes;
    for (let c = 0; c < cols; c++) {
      const f = c / (cols - 1);
      nodes[c].pos.lerpVectors(this.vB, this.vA, f);
      nodes[c].pos.x -= 0.11;
      nodes[c].pos.y += 0.03;
    }
    const wind = pose.windX * 0.024;
    for (let i = cols; i < nodes.length; i++) {
      const n = nodes[i];
      const vx = (n.pos.x - n.old.x) * 0.87;
      const vy = (n.pos.y - n.old.y) * 0.87;
      const vz = (n.pos.z - n.old.z) * 0.87;
      n.old.copy(n.pos);
      n.pos.x += vx + wind + Math.sin(time * 6.5 + i * 0.7) * 0.0045;
      n.pos.y += vy - 0.014;
      n.pos.z += vz + Math.cos(time * 5.0 + i * 0.6) * 0.0035;
      if (n.pos.y < 0.05) n.pos.y = 0.05;
    }
    for (let it = 0; it < 3; it++) {
      for (let rr = 0; rr < rows; rr++) {
        for (let cc = 0; cc < cols; cc++) {
          const i = rr * cols + cc;
          if (rr > 0) {
            const up = nodes[(rr - 1) * cols + cc];
            const cur = nodes[i];
            this.vC.subVectors(cur.pos, up.pos);
            const d = this.vC.length() || 0.001;
            cur.pos.addScaledVector(this.vC, (0.135 - d) / d);
          }
          if (cc > 0 && rr > 0) {
            const left = nodes[rr * cols + (cc - 1)];
            const cur = nodes[i];
            this.vC.subVectors(cur.pos, left.pos);
            const d = this.vC.length() || 0.001;
            const corr = ((0.065 - d) / d) * 0.45;
            cur.pos.addScaledVector(this.vC, corr);
            left.pos.addScaledVector(this.vC, -corr);
          }
        }
      }
    }
    const cAttr = hero.capeGeo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < nodes.length; i++) cAttr.setXYZ(i, nodes[i].pos.x, nodes[i].pos.y, nodes[i].pos.z);
    cAttr.needsUpdate = true;
    hero.capeGeo.computeVertexNormals();

    // 7. Weapons (Sword / Bow + Live 3D String / 2-Hand Locked Spear) + REAL Blade Ribbon Trail!
    hero.sword.visible = weapon === 'sword';
    hero.bow.visible = weapon === 'bow';
    hero.bowStringLine.visible = weapon === 'bow';
    hero.nockedArrow.visible = weapon === 'bow' && pose.showArrow;
    hero.spear.visible = weapon === 'spear';

    if (weapon === 'sword') {
      hero.sword.rotation.set(pose.swordRoll, 0, -pose.swordPitch);
      hero.flyingArrows.forEach((a) => { a.visible = false; });
      hero.root.updateMatrixWorld(true);
      hero.swordBase.getWorldPosition(this.vA);
      hero.swordTip.getWorldPosition(this.vB);
      hero.bladeTrail.push(this.vA, this.vB, pose.slashArc > 0.06, outfit.glow);
    } else if (weapon === 'bow') {
      hero.bow.rotation.set(0, 0, -pose.bowPitch);
      hero.bowTopTip.getWorldPosition(this.vA);
      hero.bowBotTip.getWorldPosition(this.vB);
      b.handL.getWorldPosition(this.vC);
      const midX = (this.vA.x + this.vB.x) * 0.5, midY = (this.vA.y + this.vB.y) * 0.5, midZ = (this.vA.z + this.vB.z) * 0.5;
      const px = midX + (this.vC.x - midX) * pose.bowDraw;
      const py = midY + (this.vC.y - midY) * pose.bowDraw;
      const pz = midZ + (this.vC.z - midZ) * pose.bowDraw;
      const sAttr = hero.bowStringGeo.getAttribute('position') as THREE.BufferAttribute;
      sAttr.setXYZ(0, this.vA.x, this.vA.y, this.vA.z);
      sAttr.setXYZ(1, px, py, pz);
      sAttr.setXYZ(2, this.vB.x, this.vB.y, this.vB.z);
      sAttr.needsUpdate = true;

      b.handR.getWorldPosition(this.vA);
      if (pose.showArrow) {
        hero.nockedArrow.position.set(px, py, pz);
        hero.nockedArrow.rotation.set(0, 0, Math.atan2(this.vA.y - py, this.vA.x - px));
      }
      const fans = pose.move === 'skill' ? [-0.15, 0, 0.15] : [0];
      hero.flyingArrows.forEach((fa, idx) => {
        if (pose.arrowFly > 0.01 && idx < fans.length) {
          fa.visible = true;
          const ang = fans[idx], dist = pose.arrowFly * 2.5;
          fa.position.set(this.vA.x + Math.cos(ang) * dist, this.vA.y + Math.sin(ang) * dist, this.vA.z);
          fa.rotation.set(0, 0, ang);
        } else {
          fa.visible = false;
        }
      });
      hero.bladeTrail.push(this.vA, this.vA, false, outfit.glow);
    } else {
      hero.flyingArrows.forEach((a) => { a.visible = false; });
      b.handL.getWorldPosition(this.vA);
      b.handR.getWorldPosition(this.vB);
      hero.spear.position.lerpVectors(this.vA, this.vB, 0.45);
      if (pose.spearSpin !== null) {
        hero.spear.rotation.set(0, 0, -pose.spearSpin - Math.PI / 2);
      } else {
        this.vC.subVectors(this.vB, this.vA).normalize();
        this.qTmp.setFromUnitVectors(this.upVec, this.vC);
        hero.spear.quaternion.copy(this.qTmp);
      }
      hero.root.updateMatrixWorld(true);
      hero.spearBase.getWorldPosition(this.vA);
      hero.spearTip.getWorldPosition(this.vB);
      hero.bladeTrail.push(this.vA, this.vB, pose.slashArc > 0.06, outfit.glow);
    }

    hero.auraRing.scale.setScalar(0.95 + pose.auraPulse * 0.20);
  }
}
