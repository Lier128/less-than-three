/**
 * 纯正 16-bit 手绘像素图标生成器（零系统默认 Emoji！）
 * 每个图标由 12×12 像素字符矩阵渲染为锐利 Canvas 与 DataURL，供 Canvas 护符木牌与 DOM 木框 HUD 统一调用。
 */

const PALETTE: Record<string, string> = {
  '.': 'transparent',
  K: '#2b160e', // 深胡桃描边
  W: '#fff8e7', // 暖白高光
  G: '#ffd166', // 暖金/黄铜亮部
  B: '#c67d3b', // 蜜糖橡木/黄铜暗部
  R: '#e84855', // 围巾鲜红/朱砂
  O: '#ff8c42', // 篝火暖橘
  C: '#4cc9f0', // 冰晶青蓝
  T: '#72efdd', // 极光薄荷青
  P: '#ff5d8f', // 画师水彩粉
  V: '#c77dff', // 占星紫晶
  L: '#90be6d', // 守林人松叶绿
  S: '#adb5bd', // 钢笔银灰
};

const MATRICES: Record<string, string[]> = {
  // 8 件原装手作信物
  lantern: [
    '....KKKK....',
    '...KGGGGK...',
    '....KKKK....',
    '..KKBBBBKK..',
    '.KBWOOOOOBK.',
    '.KBWOGGGOBK.',
    '.KBWOGGGOBK.',
    '.KBOOOOOOBK.',
    '..KKBBBBKK..',
    '...KGGGGK...',
    '..KKKKKKKK..',
    '............',
  ],
  palette: [
    '...KKKKKK...',
    '..KBBBBBBK..',
    '.KBPPBBGGGK.',
    'KBPWPBBGWGK.',
    'KBBBBBBBBCCK',
    'KBLLBBBBBCWK',
    'KBLWLKKKBBBK',
    '.KBBBKBKBBK.',
    '..KBBKKKBBK.',
    '...KKKKKKK..',
    '............',
    '............',
  ],
  musicbox: [
    '.......KKKK.',
    '......KGGGK.',
    '......KGKKK.',
    '..KKKKKGK...',
    '.KGGGGGGK...',
    'KGBBBBBBGK..',
    'KGBWGGWBGK..',
    'KGBBBBBBGK..',
    'KGGGGGGGGK..',
    '.KKKKKKKK...',
    '............',
    '............',
  ],
  mirror: [
    '...KKKKKK...',
    '..KGGGGGGK..',
    '.KGVVCCWWGK.',
    '.KGVCCWWVGK.',
    '.KGVVVVVVGK.',
    '..KGGGGGGK..',
    '...KKKKKK...',
    '....KBBK....',
    '....KGGK....',
    '...KBBBBK...',
    '...KKKKKK...',
    '............',
  ],
  watch: [
    '....KKKK....',
    '....KGGK....',
    '...KKKKKK...',
    '..KGWWWWGK..',
    '.KGWWKKWWGK.',
    '.KGWWKWWWGK.',
    '.KGWWKKKWGK.',
    '.KGWWWWWWGK.',
    '..KGGGGGGK..',
    '...KKKKKK...',
    '............',
    '............',
  ],
  diary: [
    '..KKKKKKKK..',
    '.KRRRRRRRRK.',
    '.KRWWWWWWBK.',
    '.KRWKKKKWBK.',
    '.KRWGGGGWBK.',
    '.KRWKKKKWBK.',
    '.KRWWWWWWBK.',
    '.KRRRRRRRRK.',
    '.KBBBBBBBBK.',
    '..KKKKKKKK..',
    '............',
    '............',
  ],
  map: [
    '.KKKKKKKKKK.',
    'KGGGGGGGGGGK',
    'KGBBWWWWBBGK',
    'KGBWWRRWWBGK',
    'KGBWWWRWWBGK',
    'KGBWRRWWWBGK',
    'KGBWWWWWWBGK',
    'KGGGGGGGGGGK',
    '.KKKKKKKKKK.',
    '............',
    '............',
    '............',
  ],
  pen: [
    '.........KK.',
    '........KWWK',
    '.......KWWWK',
    '......KWWWWK',
    '.....KWWWWK.',
    '....KSSWWK..',
    '...KSSSSK...',
    '..KGGGGK....',
    '.KGGKK......',
    'KKK.........',
    '............',
    '............',
  ],

  // 8 位伙伴护符徽章像素图
  painter: [
    '........KKK.',
    '.......KPPPK',
    '......KPPWPK',
    '.....KBBBBK.',
    '....KBBBBK..',
    '...KBBBBK...',
    '..KGGGGK....',
    '.KCCCCK.....',
    'KCCWWK......',
    'KKKKK.......',
    '............',
    '............',
  ],
  match_girl: [
    '.....KK.....',
    '....KOOK....',
    '...KOWWOK...',
    '..KOOGGOOK..',
    '..KOOOOOOK..',
    '...KORROK...',
    '....KKKK....',
    '.....KBK....',
    '.....KBK....',
    '.....KBK....',
    '.....KKK....',
    '............',
  ],
  shiba: [
    '.KK......KK.',
    'KOGK....KGOK',
    'KOOOKKKKOOOK',
    'KOOWOOOOOWOK',
    'KOOKOOOOOKOK',
    'KOOOOKKOOOOK',
    '.KOWWWWWWWOK',
    '..KWWKKKWWK.',
    '...KKKKKKK..',
    '............',
    '............',
    '............',
  ],
  grandpa: [
    '....KKKKKKK.',
    '....KGGGGGK.',
    '....KGKKKKK.',
    '....KGK..KGK',
    '....KGK..KGK',
    '..KKKGK..KGK',
    '.KGGGGK.KKGK',
    '.KGGGGKKGGGK',
    '..KKKK..KKK.',
    '............',
    '............',
    '............',
  ],
  sculptor: [
    '.....KK.....',
    '..K..CC..K..',
    '...K.WW.K...',
    '.KKCCCCCCKK.',
    '..KCWWWWCK..',
    '.KKCWWWWCKK.',
    '...KCCCCK...',
    '..K..WW..K..',
    '.....CC.....',
    '.....KK.....',
    '............',
    '............',
  ],
  forester: [
    '..KKKKKKKK..',
    '.KGGGGGGGGK.',
    'KGLLLLLLLLGK',
    'KGLWWLLWWLGK',
    'KGLLLWWLLLGK',
    '.KGLLWWLLGK.',
    '.KGLLLLLLGK.',
    '..KGGGGGGK..',
    '...KGGGGK...',
    '....KKKK....',
    '............',
    '............',
  ],
  postman: [
    '............',
    '.KKKKKKKKKK.',
    'KWWWWWWWWWWK',
    'KWKWWWWWWKWK',
    'KWWKWWWWKWWK',
    'KWWWKRRKWWWK',
    'KWWKRRRRKWWK',
    'KWKWWWWWWKWK',
    'KWWWWWWWWWWK',
    '.KKKKKKKKKK.',
    '............',
    '............',
  ],
  diviner: [
    '.....KK.....',
    '....KGGK....',
    '....KWWK....',
    '.KKKVVVVKKK.',
    'KGGVWWWWVGGK',
    '.KKKVVVVKKK.',
    '....KWWK....',
    '....KGGK....',
    '.....KK.....',
    '............',
    '............',
    '............',
  ],
  flower: [
    '....KKKK....',
    '...KGGGGK...',
    '..KGWOOOWGK.',
    '..KGORROGKK.',
    '..KGWOOOWGK.',
    '...KGGGGK...',
    '....KLLK....',
    '...KLLLLK...',
    '....KLLK....',
    '....KKKK....',
    '............',
    '............',
  ],
  spool: [
    '..KKKKKKKK..',
    '.KGGGGGGGGK.',
    '..KRRRRRRK..',
    '..KRWWRRRK..',
    '..KRRRRRRK..',
    '..KRWWRRRK..',
    '..KRRRRRRK..',
    '.KGGGGGGGGK.',
    '..KKKKKKKK..',
    '............',
    '............',
    '............',
  ],
  broken_lantern: [
    '....KKKK....',
    '...KBBBBK...',
    '..KKBBBBKK..',
    '.KBCCCCCCBK.',
    '.KBCK..KCBK.',
    '.KB..KK..BK.',
    '.KBCK..KCBK.',
    '..KKBBBBKK..',
    '...KBBBBK...',
    '..KKKKKKKK..',
    '............',
    '............',
  ],
  dawn_crown: [
    '............',
    '.KK..KK..KK.',
    'KGGKKGGKKGGK',
    'KGWWWWWWWWGK',
    'KGGGGGGGGGGK',
    'KGRRGGGGRRGK',
    'KGGGGGGGGGGK',
    '.KKKKKKKKKK.',
    '............',
    '............',
    '............',
    '............',
  ],
  shield_silk: [
    '...KKKKKK...',
    '..KGGGGGGK..',
    '.KGWWWWWWGK.',
    '.KGWGGGGWGK.',
    '.KGWGRRGWGK.',
    '.KGWGGGGWGK.',
    '..KGWWWWGK..',
    '...KGGGGK...',
    '....KKKK....',
    '............',
    '............',
    '............',
  ],
  heart: [
    '............',
    '..KKK..KKK..',
    '.KRRRK.KRRRK',
    'KRWWRRRRRRRK',
    'KRWRRRRRRRRK',
    'KRRRRRRRRRRK',
    '.KRRRRRRRRK.',
    '..KRRRRRRK..',
    '...KRRRRK...',
    '....KRRK....',
    '.....KK.....',
    '............',
  ],
  heart_empty: [
    '............',
    '..KKK..KKK..',
    '.KBBBK.KBBBK',
    'KB...KB...BK',
    'KB....K...BK',
    'KB........BK',
    '.KB......BK.',
    '..KB....BK..',
    '...KB..BK...',
    '....KBBK....',
    '.....KK.....',
    '............',
  ],
  knot_seal: [
    '............',
    '..KKK..KKK..',
    '.KRRRK.KRRRK',
    'KRWWRKKRRWRK',
    'KRRRRGGGRRRK',
    '.KRRKGGKRRK.',
    '..KKKGGKKK..',
    '...KRRRRK...',
    '..KRRKKRRK..',
    '..KRK..KRK..',
    '...K....K...',
    '............',
  ],
  gear: [
    '....KKKK....',
    '....KGGK....',
    '.KKKGGGGKKK.',
    '.KGGKKKKGGK.',
    'KGGK....KGGK',
    'KGGK.GG.KGGK',
    'KGGK.GG.KGGK',
    'KGGK....KGGK',
    '.KGGKKKKGGK.',
    '.KKKGGGGKKK.',
    '....KGGK....',
    '....KKKK....',
  ],
  shield_ice: [
    '..KKKKKKKK..',
    '.KCCCCCCCCK.',
    'KCWWCCCCCCCK',
    'KCWCCCCCCCCK',
    'KCCCTTTTCCCK',
    'KCCCTWWTCCCK',
    '.KCCCTTTCCK.',
    '.KCCCCCCCCK.',
    '..KCCCCCCK..',
    '...KCCCCK...',
    '....KKKK....',
    '............',
  ],
  cocoa: [
    '....W..W....',
    '...W..W.....',
    '..KKKKKKKK..',
    '.KWWWWWWWWK.',
    '.KBBBBBBBBKK',
    '.KBOOOOOOBBK',
    '.KBBBBBBBBKK',
    '.KBRRRRRRBK.',
    '.KBBBBBBBBK.',
    '..KKKKKKKK..',
    '............',
    '............',
  ],
  fist_wrap: [
    '............',
    '...KKKKKK...',
    '..KRRRRRRK..',
    '.KRWWRRRWRK.',
    '.KRRRRRRRRK.',
    '.KRRGGGGGRK.',
    '.KRRRRRRRRK.',
    '..KBBBBBBK..',
    '..KGGGGGGK..',
    '...KKKKKK...',
    '............',
    '............',
  ],
  needle: [
    '.........KK.',
    '........KGGK',
    '.......KGWK.',
    '......KGK...',
    '.....KGK.RR.',
    '....KGK.R..R',
    '...KGK..R...',
    '..KGGK.R....',
    '.KWWK.RR....',
    '.KKK.R......',
    '....R.......',
    '............',
  ],
};

const iconCanvasCache: Map<string, HTMLCanvasElement> = new Map();
const iconUrlCache: Map<string, string> = new Map();

export function getPixelIconCanvas(key: string, pixelScale = 3): HTMLCanvasElement {
  const cacheKey = `${key}_${pixelScale}`;
  const hit = iconCanvasCache.get(cacheKey);
  if (hit) return hit;

  const mat = MATRICES[key] ?? MATRICES.flower;
  const rows = mat.length;
  const cols = mat[0].length;
  const c = document.createElement('canvas');
  c.width = cols * pixelScale;
  c.height = rows * pixelScale;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const ch = mat[y][x];
      const color = PALETTE[ch];
      if (color && color !== 'transparent') {
        ctx.fillStyle = color;
        ctx.fillRect(x * pixelScale, y * pixelScale, pixelScale, pixelScale);
      }
    }
  }
  iconCanvasCache.set(cacheKey, c);
  return c;
}

export function getPixelIconUrl(key: string, pixelScale = 3): string {
  if (typeof document === 'undefined') return '';
  const cacheKey = `${key}_${pixelScale}`;
  const hit = iconUrlCache.get(cacheKey);
  if (hit) return hit;
  const url = getPixelIconCanvas(key, pixelScale).toDataURL();
  iconUrlCache.set(cacheKey, url);
  return url;
}
