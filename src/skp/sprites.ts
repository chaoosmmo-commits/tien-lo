import type { SkpStyleId, SkpWeaponType } from './types';

/**
 * Soul Knight Prequel Pixel-Art Part Bakery
 * Authentic low-res chunky pixel grid (~26×28px full character), dark warm-brown ink (#2c211d),
 * crisp 1px pixel clusters, ZERO blur, ZERO anti-aliasing!
 *
 * Total character = ONLY 6 ultra-clean parts:
 *  1. head (18×14)
 *  2. hat/hair (22×18) — swappable!
 *  3. body (16×10) — swappable!
 *  4. handL & handR (6×6 circles!)
 *  5. footL & footR (5×4 tiny dots!)
 *  6. weapon — swappable!
 */

const INK = '#2b201c';

export interface PixelSprite {
  canvas: HTMLCanvasElement;
  w: number;
  h: number;
  px: number; // pivot X in sprite pixels
  py: number; // pivot Y in sprite pixels
}

type Grid = string[];
type Pal = Record<string, string>;

/** Compile an ASCII pixel-art grid into a crisp offscreen canvas (1 char = 1 true pixel!) */
function bakeGrid(rows: Grid, pal: Pal, px: number, py: number): PixelSprite {
  const h = rows.length;
  const w = Math.max(...rows.map((r) => r.length));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  for (let y = 0; y < h; y++) {
    const row = rows[y];
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === '.' || ch === ' ') continue;
      const col = pal[ch];
      if (!col) continue;
      ctx.fillStyle = col;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  return { canvas, w, h, px, py };
}

/* ============================================================================
 *  1. HEAD (Shared adorable SKP squircle face + eyes!)
 * ============================================================================ */
export function makeHead(gray: boolean, blink: boolean, fierce: boolean): PixelSprite {
  if (gray) {
    return bakeGrid(
      [
        '....oooooooooo....',
        '..ooLLLLLLLLLLoo..',
        '.oLLMMMMMMMMMMLLo.',
        '.oLMMMMMMMMMMMMMo.',
        '.oLMMoMMMMMMoMMMo.',
        '.oLMMoMMMMMMoMMMo.',
        '.oLMMMMMMMMMMMMMo.',
        '.oLMMMMM++MMMMMMo.',
        '.oLDDDDDDDDDDDDDo.',
        '..ooDDDDDDDDDDoo..',
        '....oooooooooo....',
      ],
      { o: INK, L: '#b8c3d6', M: '#8f9bb0', D: '#6a7488', '+': '#ff4d6d' },
      9,
      10,
    );
  }
  const eyeRow1 = blink
    ? '.oSss..........sSo.'
    : fierce
      ? '.oSsoEossssssoEosSo.'
      : '.oSssEossssssoEssSo.';
  const eyeRow2 = blink
    ? '.oSsooossssssooosSo.'
    : '.oSssEossssssoEssSo.';
  return bakeGrid(
    [
      '....oooooooooo....',
      '..ooSSSSSSSSSSoo..',
      '.oSSssssssssssSSo.',
      '.oSssssssssssssSo.',
      eyeRow1.slice(0, 18),
      eyeRow2.slice(0, 18),
      '.oSsssssccccsssSo.',
      '.oSsssbbssssbbssSo.',
      '.oSddddddddddddSo.',
      '..ooddddddddddoo..',
      '....oooooooooo....',
    ],
    {
      o: INK,
      S: '#f7dec0',
      s: '#fae8cc',
      d: '#dfb893',
      E: '#1c5d4c',
      c: '#a84e32',
      b: '#ebb59c',
    },
    9,
    10,
  );
}

/* ============================================================================
 *  2. HATS / HAIR (5 Swappable Pixel Hats & Xianxia Crowns!)
 * ============================================================================ */
export function makeHat(style: SkpStyleId, gray: boolean): PixelSprite {
  if (gray) {
    return bakeGrid(
      [
        '......oooooooo......',
        '....ooLLLLLLLLoo....',
        '...oLLMMMMMMMMLLo...',
        '..oLMMMMMMMMMMMMMo..',
        '..oLDDDDDDDDDDDDDo..',
        '..oD............Do..',
        '..oD............Do..',
        '..oo............oo..',
      ],
      { o: INK, L: '#c7d1e2', M: '#9aa6ba', D: '#727c91' },
      10,
      7,
    );
  }

  if (style === 'knight') {
    // Direct homage to Soul Knight Prequel Iron Helmet + Gold visor trim!
    return bakeGrid(
      [
        '.....oooooooooo.....',
        '...ooMMMMMMMMMMoo...',
        '..oMMLLLLLLLWWMMMo..',
        '.oMMLLLLLLLLLLWMMMo.',
        '.oMLLLLLLLLLLLLLMMo.',
        '.oMMMMggggggggMMMMo.',
        '.oMMMggooooooogMMMo.',
        '.oMMggo......oggMMo.',
        '.oMMgo........ogMMo.',
        '.oMMgo........ogMMo.',
        '..oMgg........ggMo..',
        '...oo..........oo...',
      ],
      {
        o: INK,
        W: '#d5d9e2',
        L: '#9ca0ad',
        M: '#6e7282',
        g: '#e6a53c',
      },
      10,
      10,
    );
  }

  if (style === 'pham') {
    // Mortal Boy Topknot + Crimson Headband + Spiky Indigo Bangs!
    return bakeGrid(
      [
        '.......oooooo.......',
        '......oHHhhHHo......',
        '......oRRRRRRo......',
        '....ooHHHHHHHHoo....',
        '...oHHhhHHHHhhHHo...',
        '..oRRRRRRRRRRRRRRo..',
        '.orRHHhhHHHHhhHHRo..',
        'orr.oHhoHooHohHHo...',
        'oo..oHo.oo..o.oHo...',
        '....oo.........oo...',
      ],
      {
        o: INK,
        H: '#242338',
        h: '#3e3d5e',
        R: '#c9493e',
        r: '#912d28',
      },
      10,
      9,
    );
  }

  if (style === 'luyen_khi') {
    // Thanh Vân Jade Hairpin + Sleek White-Jade Topknot Clasp + Flowing Dark Hair!
    return bakeGrid(
      [
        '.......oooooo.......',
        '.....ooJJJJJJoo.....',
        '..gggJjjWWWWjjJggg..',
        '....ooHHHHHHHHoo....',
        '...oHHhhHHHHhhHHo...',
        '..oHHHhhHHHHhhHHHo..',
        '..oHHhoHooooHohHHo..',
        '..oHho........ohHo..',
        '..oHo..........oHo..',
        '...o............o...',
      ],
      {
        o: INK,
        H: '#1e1d30',
        h: '#393857',
        J: '#32c7ac',
        j: '#7ffae2',
        W: '#eefcf9',
        g: '#f0c451',
      },
      10,
      9,
    );
  }

  if (style === 'ket_dan') {
    // Tử Lôi Golden Daoist Crown + Violet Crystal + Swept Wings!
    return bakeGrid(
      [
        '..oo....oooo....oo..',
        '.oGGoo.oGGGGoo.oGGo.',
        '..oGGGooGvvGooGGGo..',
        '...oGGGGvvvvGGGGo...',
        '...ooHHHHHHHHHHoo...',
        '..oHHggggggggggHHo..',
        '..oHHhoHooooHohHHo..',
        '..oHho........ohHo..',
        '..oHo..........oHo..',
        '...o............o...',
      ],
      {
        o: INK,
        H: '#1f1b33',
        h: '#3e3661',
        G: '#f2bd41',
        g: '#ffe896',
        v: '#b870ff',
      },
      10,
      9,
    );
  }

  // Hóa Thần — Imperial Celestial Immortal Crown with Jade Gem & Rising Phoenix Plumes!
  return bakeGrid(
    [
      '.oo.....oooo.....oo.',
      'oWWoo..oGWWGo..ooWWo',
      '.oGGGooGJJJJGooGGGo.',
      '..oGGGGJJjjJJGGGGo..',
      '...ooHHHHHHHHHHoo...',
      '..oHHGGGGGGGGGGHHo..',
      '..oHHhoHoJJoHohHHo..',
      '..oHho........ohHo..',
      '..oHo..........oHo..',
      '...o............o...',
    ],
    {
      o: INK,
      H: '#1d182e',
      h: '#3d345c',
      G: '#f0b835',
      W: '#fff7ba',
      J: '#2ee3be',
      j: '#b8fff0',
    },
    10,
    9,
  );
}

/* ============================================================================
 *  3. BODY / ARMOR (5 Swappable Compact SKP Torsos!)
 * ============================================================================ */
export function makeBody(style: SkpStyleId, gray: boolean): PixelSprite {
  if (gray) {
    return bakeGrid(
      [
        '..oooooooooooo..',
        '.oLLLLLLLLLLLLo.',
        '.oLMMMMMMMMMMMo.',
        '.oLMMMMMMMMMMMo.',
        '.oLMMMM++MMMMMo.',
        '.oLMMMMMMMMMMMo.',
        '.oLMMMMMMMMMMMo.',
        '.oLDDDDDDDDDDDo.',
        '.oLDDDDDDDDDDDo.',
        '.oDDDDDDDDDDDDo.',
        '.oDDDDDDDDDDDDo.',
        '..oooooooooooo..',
      ],
      { o: INK, L: '#b3bed2', M: '#8692a8', D: '#616c80', '+': '#ff4d6d' },
      8,
      11,
    );
  }

  if (style === 'knight') {
    // Homage to Soul Knight Prequel Red Scarf + Iron Tunic (elongated +4px!)
    return bakeGrid(
      [
        '..oooooooooooo..',
        '.oRRrrrrrrrrRRo.',
        '.oRRRRRRRRRRRRo.',
        '.oMLLLLLLLLLLMo.',
        '.oMLLLLLLLLLLMo.',
        '.oMMMMMMMMMMMMo.',
        '.oMMMMggggMMMMo.',
        '.oMMDDDDDDDDMMo.',
        '.oMMDDDDDDDDMMo.',
        '.oDDDDDDDDDDDDo.',
        '.oDDDDDDDDDDDDo.',
        '..oooooooooooo..',
      ],
      {
        o: INK,
        R: '#d9692b',
        r: '#f08b3e',
        L: '#8b90a1',
        M: '#5c6070',
        D: '#404352',
        g: '#d9a043',
      },
      8,
      11,
    );
  }

  if (style === 'pham') {
    // Mortal Rustic Hemp Tunic + Crossed Y-Collar + Red Rope Belt + Lower Flap!
    return bakeGrid(
      [
        '..oooooooooooo..',
        '.oBBbCWWWWCbBBo.',
        '.oBBBbbCCbbBBBo.',
        '.oBBBBbCCbBBBBo.',
        '.oBBBBBbbBBBBBo.',
        '.oBBBBBBBBBBBBo.',
        '.oRRRRRrrRRRRRo.',
        '.oRRRRRrrRRRRRo.',
        '.oBBbDDrrDDbBBo.',
        '.oBBbDDrrDDbBBo.',
        '.oDDDDDrrDDDDDo.',
        '..oooooooooooo..',
      ],
      {
        o: INK,
        B: '#9e8162',
        b: '#c2a687',
        D: '#6e5740',
        W: '#efe4cf',
        C: '#574331',
        R: '#b53f36',
        r: '#e06358',
      },
      8,
      11,
    );
  }

  if (style === 'luyen_khi') {
    // Thanh Vân White-Jade Daoist Robe + Jade Sash + Flowing Robe Skirt!
    return bakeGrid(
      [
        '..oooooooooooo..',
        '.oWWwJwwwwJwWWo.',
        '.oWWWWJJJJWWWWo.',
        '.oWWWWwJJwWWWWo.',
        '.oWWWWwJJwWWWWo.',
        '.oWWWWWWWWWWWWo.',
        '.oJJJJJGGJJJJJo.',
        '.oJJJJJGGJJJJJo.',
        '.oWWwddGGddwWWo.',
        '.oWWwddGGddwWWo.',
        '.odddddGGdddddo.',
        '..oooooooooooo..',
      ],
      {
        o: INK,
        W: '#e8f5f2',
        w: '#ffffff',
        d: '#a6c4c0',
        J: '#299e8e',
        G: '#e6b84c',
      },
      8,
      11,
    );
  }

  if (style === 'ket_dan') {
    // Huyền Vũ Purple-Gold Armored Chest + Glowing Spirit Core + Tassets!
    return bakeGrid(
      [
        '..oooooooooooo..',
        '.oGGPPPPPPPPGGoo',
        '.oPPppGvvGppPPo.',
        '.oPPPPvvvvPPPPo.',
        '.oPPPPvvvvPPPPo.',
        '.oPPppGvvGppPPo.',
        '.oGGGGGGGGGGGGo.',
        '.oGGGGvvvvGGGGo.',
        '.oPPddGvvGddPPo.',
        '.oPPddGvvGddPPo.',
        '.oddddddddddddo.',
        '..oooooooooooo..',
      ],
      {
        o: INK,
        P: '#3b3260',
        p: '#605294',
        d: '#221c3b',
        G: '#e6b03c',
        v: '#c480ff',
      },
      8,
      11,
    );
  }

  // Hóa Thần — Imperial White-Gold Immortal Robe + Jade Dragon Core + Royal Hem!
  return bakeGrid(
    [
      '..oooooooooooo..',
      '.oGGWWJWWJWWGGo.',
      '.oWWGGJjjJGGWWo.',
      '.oWWWWJJJJWWWWo.',
      '.oWWWWJjjJWWWWo.',
      '.oWWWWWWWWWWWWo.',
      '.oGGGGJjjJGGGGo.',
      '.oGGGGGGGGGGGGo.',
      '.oWWddGGGGddWWo.',
      '.oWWddJGGJddWWo.',
      '.oPPddJGGJddPPo.',
      '..oooooooooooo..',
    ],
    {
      o: INK,
      W: '#f7f3e8',
      d: '#cfc5ae',
      P: '#2e2445',
      G: '#f2bd3a',
      J: '#27d9b5',
      j: '#b5fff0',
    },
    8,
    11,
  );
}

/* ============================================================================
 *  4. FLOATING ROUND HANDS (2 Circles!) & TINY FEET (2 Dots!)
 * ============================================================================ */
export function makeHand(style: SkpStyleId, gray: boolean): PixelSprite {
  if (gray) {
    return bakeGrid(
      [
        '.oooo.',
        'oLLMMo',
        'oLM+Mo',
        'oMGDDo',
        '.oooo.',
      ],
      { o: INK, L: '#c8d2e3', M: '#94a0b5', D: '#6c768a', G: '#808ca1', '+': '#ff4d6d' },
      3,
      2,
    );
  }
  const hi = style === 'hoa_than' ? '#fff3b0' : style === 'ket_dan' ? '#8071b8' : '#fce4c8';
  const mid = style === 'hoa_than' ? '#f0b835' : style === 'ket_dan' ? '#4a3f75' : '#f2c8a2';
  const sh = style === 'hoa_than' ? '#b07b19' : style === 'ket_dan' ? '#2c244a' : '#cfa07c';
  return bakeGrid(
    [
      '.oooo.',
      'oHHMMo',
      'oHMMMo',
      'oMSSSo',
      '.oooo.',
    ],
    { o: INK, H: hi, M: mid, S: sh },
    3,
    2,
  );
}

export function makeFoot(style: SkpStyleId, gray: boolean): PixelSprite {
  if (gray) {
    return bakeGrid(
      [
        '.ooo.',
        'oLMDo',
        'oDDDo',
        '.ooo.',
      ],
      { o: INK, L: '#b8c3d6', M: '#8c98ad', D: '#646e82' },
      2,
      1,
    );
  }
  const col =
    style === 'hoa_than'
      ? '#e6b23a'
      : style === 'luyen_khi'
        ? '#2a8f82'
        : style === 'ket_dan'
          ? '#3b3260'
          : '#5c3f2c';
  return bakeGrid(
    [
      '.ooo.',
      'oCCCo',
      'oCCCo',
      '.ooo.',
    ],
    { o: INK, C: col },
    2,
    1,
  );
}

/* ============================================================================
 *  5. CHUNKY SKP PIXEL WEAPONS (Oriented pointing RIGHT +X, grip at pivot!)
 * ============================================================================ */
export function makeWeapon(type: SkpWeaponType, tier: 0 | 1 | 2, gray: boolean): PixelSprite {
  if (type === 'unarmed') {
    return bakeGrid(['.'], {}, 0, 0);
  }

  if (type === 'sword') {
    const pal: Pal = gray
      ? { o: INK, H: '#8c98ad', G: '#6b758a', W: '#d2dce8', B: '#9aa6ba', D: '#6f7b8f' }
      : tier === 0
        ? { o: INK, H: '#785233', G: '#c9a050', W: '#f2f7ff', B: '#b2c4db', D: '#6d7f99' }
        : tier === 1
          ? { o: INK, H: '#1f6359', G: '#e6f7f5', W: '#e8fffb', B: '#5ce3ca', D: '#248278' }
          : { o: INK, H: '#7a2028', G: '#ffe37a', W: '#fffce0', B: '#ffc947', D: '#2ce8c2' };
    return bakeGrid(
      [
        '....oo................',
        '....oGo...............',
        'ooooGGoWWWWWWWWWWoo...',
        'oHHHGGGBBBBBBBBBBWBo..',
        'ooooGGDDDDDDDDDDDBo...',
        '....oGo...............',
        '....oo................',
      ],
      pal,
      3,
      3,
    );
  }

  if (type === 'spear') {
    const pal: Pal = gray
      ? { o: INK, S: '#8591a6', T: '#6b758a', W: '#d2dce8', B: '#9aa6ba' }
      : tier === 0
        ? { o: INK, S: '#8c5e38', T: '#c9493e', W: '#edf4ff', B: '#95a6bd' }
        : tier === 1
          ? { o: INK, S: '#557b99', T: '#7ce8ff', W: '#f0ffff', B: '#4dc9ff' }
          : { o: INK, S: '#a63228', T: '#ffe066', W: '#fff8cc', B: '#ff9c33' };
    return bakeGrid(
      [
        '.......................oo.....',
        '......................oWWoo...',
        'ooooooooooooooooooooooTWWBBo..',
        'oSSSSSSSSSSSSSSSSSSSSSTBBWWBo.',
        'ooooooooooooooooooooooTWWBBo..',
        '......................oWWoo...',
        '.......................oo.....',
      ],
      pal,
      11,
      3,
    );
  }

  // Bow (oriented facing +X, grip at right center!)
  const pal: Pal = gray
    ? { o: INK, B: '#9aa6ba', H: '#cfd8e8', T: '#6b758a' }
    : tier === 0
      ? { o: INK, B: '#9c6a3e', H: '#cfa172', T: '#543820' }
      : tier === 1
        ? { o: INK, B: '#2ca898', H: '#9cfce8', T: '#f0c451' }
        : { o: INK, B: '#e8a82e', H: '#fff3a6', T: '#ff5d38' };
  return bakeGrid(
    [
      'oTo....',
      '.oBo...',
      '..oBHo.',
      '...oBHo',
      '...oBHo',
      '...oTHo',
      '...oBHo',
      '...oBHo',
      '..oBHo.',
      '.oBo...',
      'oTo....',
    ],
    pal,
    5,
    5,
  );
}
