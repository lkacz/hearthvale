// Each stamp is painted once into a transparent, native-resolution sprite.
// The outer contour follows the silhouette, including hats and loose strands.
const INK = '#322333'
const CACHE = new Map()

export function bitmap(width, height, palette) {
  const cells = new Array(width * height)
  const dot = (x, y, key) => {
    if (x >= 0 && x < width && y >= 0 && y < height) cells[y * width + x] = palette[key]
  }
  const block = (x, y, w, h, key) => {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) dot(i, j, key)
  }
  const stamp = (x, y, rows) => {
    for (const row of rows.trim().split(/\s+/)) {
      for (let i = 0; i < row.length; i++) if (row[i] !== '.') dot(x + i, y, row[i])
      y++
    }
  }
  const flatten = (mirror = false) => {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = y * width + x
        let color = cells[i]
        if (!color && (cells[i - width] || cells[i + width] ||
          (x && cells[i - 1]) || (x + 1 < width && cells[i + 1]))) color = INK
        if (!color) continue
        ctx.fillStyle = color
        ctx.fillRect(mirror ? width - 1 - x : x, y, 1, 1)
      }
    }
    return canvas
  }
  return { dot, block, stamp, flatten }
}

function blit(ctx, key, build, x, y, w, h = w, portrait = false) {
  if (!CACHE.has(key)) {
    if (CACHE.size >= 640) CACHE.delete(CACHE.keys().next().value)
    CACHE.set(key, build())
  }
  const image = CACHE.get(key)
  const smooth = ctx.imageSmoothingEnabled
  ctx.imageSmoothingEnabled = false
  if (portrait) ctx.drawImage(image, 2, 1, 20, 20, x, y, w, h)
  else ctx.drawImage(image, x, y, w, h)
  ctx.imageSmoothingEnabled = smooth
}

// Ramps run from shaded edges through midtones to the sunlit edge.
const dyes = {
  copper: ['#752f33', '#b74726', '#e97931', '#ffba54'],
  walnut: ['#3d2630', '#633432', '#8e4d35', '#be7144'],
  ink: ['#2b2235', '#452e43', '#6e4351', '#a0655f'],
  wheat: ['#9b5031', '#ce7b38', '#ffc854', '#ffe995'],
  pearl: ['#675578', '#a393b2', '#ded3d5', '#fff4db'],
  plum: ['#432750', '#743869', '#ae5181', '#ee84a4'],
  cream: ['#97634f', '#d99961', '#f8d999', '#fff5ce'],
  poppy: ['#75233e', '#b22c42', '#e94643', '#ff8259'],
  leaf: ['#21454a', '#2d785c', '#66ae51', '#b3dd66'],
  iris: ['#392953', '#614281', '#8d5bb0', '#c48adf'],
  sea: ['#1a4257', '#197785', '#25b8ae', '#88ebc5'],
  sky: ['#283865', '#365b96', '#5298cf', '#91e5ed'],
  rose: ['#7c2d4d', '#be3b61', '#f96b87', '#ffb591'],
  fox: ['#882e35', '#c74d25', '#ff852e', '#ffc252'],
}
const complexions = [
  ['#cb7d59', '#ffcd95', '#ffe4b2', '#ef8b70'],
  ['#9e5344', '#e69c65', '#ffc48b', '#cc6452'],
  ['#713746', '#b8694a', '#de925f', '#ac4848'],
  ['#cc8266', '#ffd6aa', '#ffebc5', '#ff9988'],
]

// Skin, hair, cloth, contrast trim. Further villagers recombine these swatches.
const villagers = [
  [0, 'copper', 'sky', 'cream'],
  [3, 'walnut', 'poppy', 'cream'],
  [2, 'ink', 'leaf', 'wheat'],
  [3, 'pearl', 'iris', 'wheat'],
  [2, 'ink', 'wheat', 'sea'],
  [0, 'wheat', 'sea', 'cream'],
  [1, 'walnut', 'wheat', 'poppy'],
  [1, 'pearl', 'plum', 'wheat'],
  [0, 'ink', 'fox', 'cream'],
  [3, 'plum', 'rose', 'sea'],
]
export {colors as villagerColors}
function colors(index) {
  const [tone, hair, cloth, trim] = villagers[index % 10]
  const variant = Math.floor(index / 10)
  const [d, s, l, r] = complexions[(tone + variant) % complexions.length]
  const [h, i, j, k] = dyes[variant ? villagers[(index + variant * 3) % 10][1] : hair]
  const [a, b, c, e] = dyes[variant ? villagers[(index + variant * 7) % 10][2] : cloth]
  const [f, g, t, u] = dyes[trim]
  return { d, s, l, r, h, i, j, k, a, b, c, e, f, g, t, u, T:'#65ccff',
    X: INK, W: '#fff7de', Y: '#ffcb47', O: '#d9792d', L: '#b57248', B: '#743e34', K: '#492b34' }
}

function outfit({ block, stamp }, side, back, step, rest, seated) {
  const shift = side ? 1 : 0
  const y = rest ? 1 : 0
  // Boots and cuffs
  if (!seated) for (const leg of [-1, 1]) {
    const raised = step === leg ? 1 : 0
    const x = 10 + leg * (rest ? 4 : 3 - shift) + (step && side ? leg : 0)
    stamp(x, 24 - raised, rest ? 'XBBX LBBK BKKK' : 'KKKK BLBB BKKK')
  }
  block(7 + shift, 19 + y, 10 - shift * 2, 6, 'a')
  if (side) {
    stamp(9, 20 + y, 'bbcccb bbcceb KKKLYK bbccbc')
  } else {
    stamp(8, 20 + y, 'bcecccbb bccccbcb KKKYOKKK bceacccb')
  }
  if (back || side) {
    stamp(side ? 4 : 8, 18 + y, side ?
      '.KKK. KLLBK KLLBK KBBKK KLYBK KBLBK .KKK.' :
      '..KKKK.. .KLLLLK. KLLLBBBK KLBYYBBK KBBKKBBK KLLBLBBK .KKKKKK.')
  }
  if (seated!=='bicycle') for (const hand of [-1, 1]) {
    if (side && hand === 1) continue
    const x = side ? 9 + step : hand === -1 ? 5 : 16
    stamp(x, 20 + y + (step === hand && !back ? -1 : 0),
      rest ? '.cb bbc abg ssd' : 'abb ccb ecb abg ssd')
  }
  if (side) stamp(7, 18 + y, 'abbbbbbbbb abbcecccb. .abbbba...')
  else stamp(6, 18 + y, '.aaaaaaaaaa. abceeeccccba .abbccbbbba.')
  if (!back) stamp(side ? 13 : 11, 20 + y, 'Yt Of')
}

function face({ block, stamp }, side, closed, glasses) {
  const x = side ? 7 : 6
  block(x, 10, 12, 7, 's')
  block(x, 10, 12, 2, 'd')
  block(x + 1, 17, 10, 1, 's')
  block(x + 2, 18, 8, 1, 'd')
  block(x + 1, 12, 9, 1, 'l')
  stamp(x - 2, 13, 'ds sr dd')
  if (!side) stamp(18, 13, 'sd rd dd')
  const center = side ? 14 : 11
  for (const direction of [-1, 1]) {
    const eye = center + direction * 3
    stamp(eye, 13, closed ? '.. .. XX' : 'XX WX XX')
    stamp(eye + (direction < 0 ? -1 : 1), 16, 'rr')
    if (glasses) stamp(eye - 2, 12, '.YYYY. Y....O Y....O O....O .OOOO.')
  }
  if (glasses) stamp(center, 14, 'YY')
  stamp(center, 17, 'dd')
}

function hair(tile, style, side, back, closed) {
  const { block, stamp } = tile
  const hood = style === 1 || style === 8
  const bun = style === 4 || style === 7
  const offset = side ? 1 : 0

  stamp(4, 4, `
    .....jjjjjj.....
    ...jkkkkjjjji...
    ..jkkkjjjjjjji..
    .jkkjjjjjjjjjji.
    .jkjjjjjjjjijii.
    jkjjjjjjjjjijiii
    jjjjjjjjjjjiiiii
    jjjjjjjjjjijiiih
    jjjijjjjjijiiihh
    ijjiijjjijiiiihh
    ijjiijjiijiihihh
    .ijiiijiiihihhh.
    ..iiiihihihhhh..
    ...hhihhhhhhh...
  `)
  if (hood) {
    stamp(2, 3, `
      .......ccccc........
      .....eceeeccccc.....
      ...ceecccccccccb....
      ..cecccccccccccbb...
      .cecccccccccccccbb..
      .eccccccccccccccbbb.
      eccccbbbbbbbbbbbbbbb
      cccbbbaaaaaaaaabbbbb
      ccbbaa.........aabbb
      cbaa............aabb
      cbaa............aabb
      cbaa............aabb
      cbaa............aabb
      cbaa............aabb
      .cba............abb.
      ..ba............ab..
    `)
    if (back) {
      block(5, 9, 14, 8, 'c')
      stamp(3, 10, 'ccc...........cbbb ccc...........bbbb bcc..........ccbbb bccc.........cbbbb bbccc......ccbbbab .bbbbccccccbbbaaa. ..abbbbbbbbbbbaa.. ...aaaaaaaaaaaa...')
    }
  }
  if (!back) {
    face(tile, side, closed, style === 7)
    if (!hood) {
      stamp(4 + offset, 9, `
        jjjjjjjjjjjjijii
        jjijjjijjijjiiji
        jiijiijiijhhiiih
        iihi..hi.h..hhih
        ih............hi
        ih............hi
      `)
    } else {
      stamp(4 + offset, 10, `
        aaahhhhhhihhaaaa
        ahijjjijjijjihaa
        hhiijiihijiiiihh
        hi.hh.h..h..hhh.
      `)
    }
    if (side) {
      stamp(3, 9, hood ? 'cccbbaa cccbba. ccbba.. cbbaa.. cbbaa.. cbbaa.. cbaa... baa....' :
        '.jjjjji .jijjii .jijiih .ijiih. .ijji.. .iijh.. ..ihh.. ..hh...')
      stamp(7, 14, 'ss rd dd')
    }
  }

  if (style === 0) {
    stamp(3, 2, `
      .......ij..i......
      .......jkjjji.....
      ....ijjjkkjijiii..
      ..jjjkkjjjjjjjjii.
      .jkkjjjjjjjkjjjiii
      ijkjjjjjjjjjjjijii
      .jjjjijjjjjjijijii
      jjjiijjjjijiiijiih
      .iijjjjijiiijiiih.
      .ijjjjiiihhihi.hh.
      ijiiijh.h....h....
      .ih.hh............
    `)
  } else if (style === 1) {
    stamp(5, 3, '....eeeecc.... ..eeccccccee.. .eccc........b ec..........bb')
    if (!back) stamp(3, 15, 'ebh. cbih .bih .aii ..ut ..tg')
    stamp(side ? 16 : 15, 6, 'Y.O. .YYW WYO. .O..')
  } else if (style === 2) {
    stamp(2, 3, `
      ......ccccc.........
      ....ceeeeccccc......
      ..ceeeccccccccbb....
      .eccccccecccccccb...
      ecccccccccccccccbb..
      cbbbcbbbbbbbbcccccba
      baabuuttgggggttttgba
      .abbbecceeecccccbbb.
      ...abbbbbbbbbbbbb...
    `)
    stamp(3, 1, 'WW.... WuW... .WYW.. .WWuW. ..WWYO ...WY. ....O.')
  } else if (style === 3) {
    stamp(1, 1, `
      ........ccccc.........
      ......cceeccbb........
      ......ecccccabb.......
      .....cecccccba........
      ....cecccccccbb.......
      ....ecccbcccccb.......
      ...bguuuuuuttttg......
      ..cbbgtttgggggggbb....
      .eccccbcccccccccbbbbb.
      ceccccccccccccccbbbbba
      .bbbbaaaaaaaaaaabbbba.
    `)
    stamp(13, 5, '.Y. YWY .O.')
    if (!back) {
      stamp(4, 13, 'kj. ji. ijh jih iih ih. h..')
      if (!side) stamp(17, 13, '.ij .ii hij hii hii .hh')
    }
  } else if (bun) {
    if (style === 4) {
      const puff = '.ijji. ijkkji jkjjii jjijih iijiih .ihhh.'
      stamp(1, 3, puff)
      stamp(17, 3, puff)
      stamp(3, 7, '.jjj....jjj...... .jkjj.jjkjji.iji. jjjjjijjjiiijjiji ijjjijijjijiiijii .iiiji.ihi.iiihi. .ihih..hh..hh.h..')
      stamp(3, 7, '.Y.Y. YWYWW .YOY. YYWYY .O.O.')
    } else {
      stamp(7 - offset * 3, 1, '..jjjj.. .jkWkkj. jkkjjjji jkjjiiji .ijjiii. ..hihh..')
      stamp(6 - offset * 3, 5, '.fgtuuutgf gtgggggggg')
      if (!back) stamp(4 + offset, 7, 'jkkjjjjjjjjjjjii jjjjjjiijjjjjjii jjjiijhhiijjjjii jiihhh..hhiijjii iih.......hhiiih ih...........hih')
    }
  } else if (style === 5) {
    stamp(2, 4, `
      .......cccccc.......
      .....ceeeeccccc.....
      ...ceccceccccccbb...
      ..ceccceccccccccbb..
      ..eccceccceccbcbbb..
      .cbccbcccbccbbbbbba.
      cuuuuuuutttttttttttb
      bugutgutgutgttgttgtg
      .gggggggggggggggggf.
    `)
    stamp(9 - offset * 2, 1, '.uuu. uWWuu Wuutg utttg .ggg.')
    stamp(6, 18, 'uuttuuttuttt .tggttggttg. ...gggggg...')
  } else if (style === 6) {
    stamp(1, 4, `
      .......eeeeeeee.......
      .....eccecccecccc.....
      ....ecccccecccccbb....
      ....tuutttttttttgg....
      ..eeeegggtttgggggbbb..
      .ecccccceeeeccccccbbb.
      eeeceececccccceececcbb
      .bbbbaaaaaaaaaaabbbba.
    `)
    stamp(6, 18, 'ttttuuuuuttt .gggtttttgg. ......ggg... .......gtg.. .......gtg.. ........gg..')
  } else if (style === 8) {
    stamp(3, 1, 'cc.... cec... ceec.. ceWec. ceWWcc cecccc ccccc.')
    stamp(15, 1, '....cc ...cec ..ceeb .ceWeb ccWWbb ccccbb .cccbb')
    stamp(3, 14, 'uu tu .tg .tug ..ug')
    if (!side) stamp(17, 14, '..tt ..tg .tg. utg. tg..')
  } else if (style === 9) {
    stamp(3, 5, '.....jjjjjkkj. ...jjkkkjjjiji .ijjkjjjjjijii jjkjjjjjijjiih jjjjjijjiihhh. ijjjijjih..... iijjjihh...... .ijihh........ .ihh..........')
    stamp(3 + 2 * offset, 13, 'iji. jkii ijih .iih jji. .ijh .gtg ..g. .ijh .ih.')
    stamp(15, 7, '.WW.. .WW.W WWYWW .WO.. WW.W.')
  }
}

function frame(index, direction, step, rest, blink, expression, seated) {
  const tile = bitmap(24, 28, colors(index))
  const side = direction === 'left' || direction === 'right'
  const back = direction === 'up'
  outfit(tile, side, back, step, rest, seated)
  hair(tile, index % 10, side, back, rest || blink)
  if(expression && !back) {
    const center=side?14:11
    // Pinched eyes and a frown, or wide eyes and a small gasp. Paint on
    // the same pixel grid as the villager so the expression mirrors too.
    if(expression==='dying'){
      tile.stamp(center-3,13,'ss Xs sX')
      tile.stamp(center+3,13,'ss sX Xs')
      tile.stamp(center-1,16,'.XX. dssd')
    }else if(expression==='sad'){
      tile.stamp(center-3,16,'T T')
      tile.stamp(center+4,16,'T')
      tile.stamp(center-1,16,'.KK. dssd')
    }else if(expression==='happy'){
      tile.stamp(center-1,16,'K..K .KK.')
    }else{
      for(const eye of [center-3,center+3])tile.stamp(eye,13,'WW WX WW')
      tile.stamp(center,16,'XX KK')
    }
  }
  return tile.flatten(direction === 'left')
}

/** Draw a 24 x 28 villager using bottom-center world coordinates. Time is in seconds. */
export function drawVillager(ctx, index, x, y, scale = 1, {
  direction = 'down', walking = false, time = 0, resting = false, carrying = null, expression = '', seated = '',
} = {}) {
  const clock = time + index * 0.317
  const step = walking && !resting ? [0, 1, 0, -1][Math.floor(clock * 10) % 4] : 0
  const blink = expression!=='dying' && expression!=='shocked' && !resting && clock % 4.7 > 4.55
  const lift = step ? scale : resting ? -scale : 0
  const top = y - 28 * scale - lift
  const key = [index, direction, step, resting, blink, expression, seated].join('/')
  blit(ctx, key, () => frame(index, direction, step, resting, blink, expression, seated),
    x - 12 * scale, top, 24 * scale, 28 * scale)
  if (carrying) {
    const offset = direction === 'up' ? -5 : direction === 'left' ? -13 : 3
    drawIcon(ctx, carrying, x + offset * scale, top + 16 * scale, 10 * scale, 'pixel')
  }
}

/** Square face crop, anchored at the top left. */
export function drawPortrait(ctx, index, x, y, size, expression='') {
  blit(ctx, 'portrait/' + index + '/' + expression, () => frame(index, 'down', 0, false, false, expression),
    x, y, size, size, true)
}

import {technologyIcons} from './tech-sprites.js'
import {materialIcons} from './material-sprites.js'

const iconColors = {
  X: INK, W: '#fff9e2', U: '#ffeca1', T: '#ffce80', t: '#e19251',
  B: '#a85b32', b: '#603032', Y: '#ffda36', y: '#ffa823', O: '#ff7825', o: '#c04b27',
  R: '#fa4247', r: '#c6223c', M: '#831d40', P: '#ff8c8d', p: '#eb4d79',
  L: '#c7ee53', l: '#68be36', n: '#27844f', N: '#19534e',
  A: '#aff4e9', a: '#4ddde3', F: '#32b0f4', f: '#397dd9', v: '#354895',
  C: '#e7e4c9', G: '#abb9bc', g: '#697584', D: '#47475d',
  I: '#fffaff', i: '#c4e6ff', j: '#a698dd', k: '#6f578d', s: '#ffc8e6',
  H: '#503273', h: '#8655cb', J: '#c183fc', E: '#4d2848',
  Q: '#226379', q: '#219e9d', m: '#64dfa1', d: '#683126',
}
const icons = {
  ...materialIcons,
  ...technologyIcons,
  amber: `
    .....yyyyy....
    ...yYUUUUYy...
    ..yYWIUUYyOO..
    .yYWYYyyOyyO..
    .YYUYyOyYyyOo.
    yYUyYyByYOyOo.
    yYyYOyOByOOOob
    yyyYOOBBOOyoob
    .yYyOBBOOyYoo.
    .OYYyOOyYYyob.
    ..oOYYYYyOob..
    ...ooOOOobb...
    .....bbbb.....
  `,
  pearl: `
    ...........W..
    ....ssss..WWW.
    ..siIIIIis.W..
    .siIIIIIIIj...
    .iIIIiiIIIij..
    sIIIiiAAIIIsj.
    sIIiiAAAIiIsj.
    sIIIiAAiiIIsj.
    jiIIiiiiiIsjk.
    .jsIIIIIIsijk.
    .jsssssjjAik..
    ..kjjjiiijk...
    ...kkkkkkk....
  `,
  ore: `
    .....GGgg.....
    ....GTCGgg....
    ...GtyTGggD...
    ..GtyOtggGgD..
    ..gtOBgDgttD..
    .GggBgDGYTOgD.
    .gDDgDGTyOgDD.
    DDDgggTBggDXX.
    .XXDDDggDXXGgD
    ..GTTgXX.GTtD.
    .GtyOBg..gBDD.
    .gBggDD...DD..
    ..DDD.........
  `,
  cart: `
    .TTTTTTTTTGt..
    .tBBBBBBBBgB..
    ..TTTTTTTgtt..
    ..tBBBBBBgB...
    TTTTTbbTTTTTTt
    BBBbtttbbBbbbB
    ...tBXBBb.Bb..
    ..btXGXBt.Bb..
    ..btXgXBt.Bb..
    ...BBXBb..bb..
    ....BBB.......
  `,
  mill: `
    ..TB..........
    .TWtB......T..
    ..TUtB...BtWT.
    ...TtBrrBtUT..
    ....BTOBtTT...
    ....rBYBrr....
    ...rBtBOBrr...
    ..BtUTggBtB...
    .tWUTXCCBtUB..
    ..TTGGCGGTtWT.
    ...BCGGGGgBT..
    ...TGGbbGgB...
    ..BCGGXBgGgB..
    ..BBBBBBBBBB..
  `,
  pump: `
    ..........BtTB
    .....BttTTttBB
    .BTTTYyBBB....
    ..BTtbb.......
    ...GTttB......
    ..GggtBB......
    .TGggTttttttB.
    .btBBtBBBBBtB.
    ..bYyyB...bBB.
    ..bttBB....a..
    ..btBBB...AAa.
    .GgGGggD..aFf.
    .gggggDD...f..
    DDDDDDDDD.....
  `,
  altar: `
    ......U.......
    .....U.Y......
    ...UY.a.Yy....
    ...Y.AIa.y....
    .Y..y.a.y...Y.
    UWO..yOy...UWO
    .tTYUUUUUYTtt.
    .bGGggggggGb..
    .b.gDByBDg.b..
    .b.gDyayDg.b..
    .tGGDBYBDGGt..
    GCCGGGGGGGCCG.
    .ggggggggggg..
    GGGGGGGGGGGGGG
  `,
  berries: `
    .....l..Llll..
    .LLl.lnLllln..
    .lllLlnlnnn...
    ..nnlnlbXRRR..
    ....XXXRWPPRr.
    ..RRRRXRPRRRr.
    .RWWPRrXRRrrM.
    .RPRRRrXrrMM..
    .RRRRrrXMMM...
    .rRRrrMPRRr...
    ..rMMMPWRRrr..
    .....RRRRrrM..
    .....rRRrrMM..
    ......rMMMM...
  `,
  wheat: `
    .......Y......
    ...U..UYY.....
    ..UYY.YYy..U..
    ...YYyyOy.UYY.
    ..U.OYYy.YYy..
    .UYY.yYO.yO.U.
    ..YYy.OBYY.YY.
    ..U.OyUyOyYO..
    ...YYyYyYO....
    ....OyYyO.....
    ....tBBbB.....
    .....bbBt.....
    ....YtyyY.....
    ...yt.y.Yy....
  `,
  fish: `
    .......OO.....
    ......Oyo.....
    .....afffFf...
    ....aAWAAFFf..
    ...aAAWAAXAFf.
    ..fAAaAaAXAFf.
    ..faAaaWAAFF..
    ..faaffUWTf...
    .ffafffTyO....
    .aFffyOO......
    Oyyff..O......
    .OyyO.........
    .OOyy.........
    ....O.........
  `,
  wood: `
    ........BBB...
    ......BtttBB..
    ....BtBBbbBtB.
    ..BttBBbbBBbB.
    .TtBBbbBBBbbb.
    TUtTBBBBbbXX..
    UtBtBbbbXXttB.
    TtTtbbXXBtBBB.
    .ttbXXBtBBbbB.
    ...XTTBBbbBBb.
    ...TUtTBBBBb..
    ...UtBtBbb....
    ...TtTtb......
    ....tt........
  `,
  stone: `
    ......GGG.....
    ....GCCCCG....
    ...GCCCGGGg...
    ..GCCGGGGGg...
    ..GCGGGGGggD..
    .GGGGGGgggDD..
    .GGGgggggDDD..
    .ggggggDDXXGG.
    ..gDDDDXXGCCGG
    .CCGXXX.GCGGGg
    CGGgg..GGGgggD
    GgggD..ggggDD.
    .DDD....DDD...
  `,
  apple: `
    ...Ll...B.....
    ...lLLlBb.....
    ....nllb......
    ...RRnRbRRR...
    ..RPPPRRRRRr..
    .RPWWRRRRRRRr.
    .RWPRRRRRRRRr.
    .RPRRRRRRRRRr.
    .RRRRRRRRRrrM.
    .RRRRRRRRRrrM.
    ..RRRRRRRrrM..
    ..rRRRRrrrMM..
    ...rrrMrrMM...
    ....MM.MM.....
  `,
  bread: `
    ........yyy...
    ......UyUUyy..
    .....UTtTUUyy.
    ....YUUtTTyyO.
    ...UTtUUTyyOO.
    ..UUttTUyyOOB.
    .YYUUTTyyyOBB.
    .UUUTUyyyOBB..
    UUTTtyyyOBB...
    UYUTTyyOBB....
    YYUyyyOBB.....
    yyyyyOBB......
    .OOOBBB.......
    ..BBb.........
  `,
  mushroom: `
    .....RRRR.....
    ...RRRWWRRR...
    ..RPRRWWRRr...
    ..RWWRRRRRrr..
    .RRWWRRRRRWWr.
    .RRRRRRWWRWWr.
    RRRRRRRWWRRrrr
    rWWRRRRRRRrrrM
    .rrrMMMMMrrMM.
    ..MMTttttMMM..
    ....WWUUT.....
    ....WWWUt.....
    ...UWWWUTt....
    ....TTTTt.....
  `,
  water: `
    ......A.......
    ......Aa......
    .....AAaF.....
    .....AAaF.....
    ....AWAaaF....
    ...AWAAaaFF...
    ...AWAaaaFF...
    ..AWWaaaFFFf..
    ..aWaaaaFFFf..
    ..aaaaaFFFff..
    ..FaFFFFFFfv..
    ...FFFFaffv...
    ....ffffvv....
    .....vvv......
  `,
  fire: `
    ......O.......
    ...Y..OO......
    ......yOOR....
    .....OyyOR..Y.
    ..O.OyyyOOR...
    ..OOyyyyOORO..
    .OyyyyUyyyOOO.
    .OyyyUUUyyOOR.
    .ROyUUWWUyOOR.
    ..ROyUWUUyOR..
    TtBROYYyyORBtT
    BtBBbbXXbbBBtB
    .bBBttBBttBBb.
    tTBbb....bbBTt
  `,
  sun: `
    ......YY......
    ..Y...yy...Y..
    ..yy......yy..
    ...o.YYYY.o...
    ....YUUYYY....
    ...YUUWWYYy...
    Yy.YUWYYYYy.yY
    Yy.YUYYYYyy.yY
    ...YYYYYyyy...
    ....Yyyyyy....
    ...y.yyyy.y...
    ..Yy......yY..
    ..Y...yy...Y..
    ......YY......
  `,
  moon: `
    .....W........
    ...WWU....Y...
    ..WWU....YWY..
    .WWUU.....Y...
    .WUUU.........
    WWUUY.......U.
    WUUTY.....U.W.
    WUUUYy...UWU..
    WUTUYYy...U..U
    .WUUUUYYy..UUY
    .WUUUUUUUUUYY.
    ..UUUUUUUUYYy.
    ...YYYYYYYyy..
    .....yyyyy....
  `,
  heart: `
    ..RRRR..RRRR..
    .RPPPRRRRPPRr.
    RPPWWPRRRRRRRr
    RPWWPRRRRRRRRr
    RPPPRRRRRRRRRr
    RRRRRRRRRRRRrr
    .RRRRRRRRRRrr.
    ..RRRRRRRRrr..
    ...RRRRRRrr...
    ....RRRRrr....
    .....RRrr.....
    ......rr......
  `,
  energy: `
    ......UYYYy...
    ......UYYy....
    .....UYYYy....
    ....UYYYy.....
    ....UYYy......
    ...UYYYyyyyyy.
    ..UYYYYYYYYy..
    .UYYYYYYYYy...
    .yyyyyYYYy....
    .....UYYy.....
    ....UYYy......
    ...UYYy.......
    ...UYy........
    ..Uy..........
  `,
  tool: `
    ....GGG.......
    ...GCCGG......
    ....GGCGG.....
    .....ggCGG.G..
    ......ggCGGCG.
    ......tBgGGCCG
    .....ttBbgGGGg
    ....ttBb..ggg.
    ...ttBb....g..
    ..ttBb........
    .ttBb.........
    ttBb..........
    tBb...........
    .b............
  `,
  coin: `
    .....YYYY.....
    ...YUUUUYYY...
    ..YUyyyyyyYy..
    .YUyOOYYOOyYy.
    .UYyOYYYOOyYy.
    UYYOOYUYOOOYYy
    UYYOOYUYOOOYYy
    UYYOOYUYOOOYYy
    YYYOOYUYOOOYYy
    .YYyOYYYYOyYy.
    .YYyOOOOOOyYy.
    ..YYyyyyyyYy..
    ...YYYYYYYY...
    .....yyyy.....
  `,
  chat: `
    ..WWWWWWWWWW..
    .WWWWWWWWWWWC.
    WWWWWWWWWWWWWC
    WWWWWWWWWWWWWC
    WWXXWWXXWWXXWC
    WWXXWWXXWWXXWC
    WWWWWWWWWWWWWC
    WWWWWWWWWWWWWC
    .WWWWWWWWWWWC.
    ..WWWWCCCCCC..
    ..WWWC........
    ..WWC.........
    ..WC..........
  `,
  skull: `
    ....CCCCCC....
    ..CWWWWWWWWC..
    .CWWWWWWWWWGC.
    .WWWWWWWWWWWC.
    WWWWWWWWWWWWWG
    WWXXXWWWWXXXCG
    WWXXXWWWWXXXCG
    CWXXXWWCWXXXCG
    .CWWWWXXWWWCG.
    ..GCCCCCCCCG..
    ...WCWCWWCG...
    ...WCWCWWCG...
    ...CCGCCGCG...
  `,
}

import {drawExtraIcon} from './beasts.js'

import {avatarStyle} from './appearance.js'
import {drawDetailedIcon} from './illustrated-icons.js'

/** Paint an item into a square anchored at the top left. */
export function drawIcon(ctx, type, x, y, size, style=avatarStyle()) {
  if(style==='detailed' && drawDetailedIcon(ctx,type,x,y,size))return true
  if (!Object.hasOwn(icons, type)) return drawExtraIcon(ctx,type,x,y,size)
  blit(ctx, 'icon/' + type, () => {
    const tile = bitmap(16, 16, iconColors)
    const rows = icons[type].trim().split(/\s+/)
    tile.stamp(1, Math.floor((16 - rows.length) / 2), icons[type])
    return tile.flatten()
  }, x, y, size)
}
