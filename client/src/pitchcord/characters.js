// 참고용: records.pitchcord.com/src/characters.js 원본 그대로 (2026-12-21 받음, 수정하지 않음)
// 캐릭터 12종 (남녀 × 장르 6) — 입장 화면, 내 캐릭터, 다른 방문자, 미리보기 페이지가 모두 이 설정을 쓴다
export const GENRES = [
  { id: 'basic', label: '리스너' },
  { id: 'rapper', label: '래퍼' },
  { id: 'rocker', label: '락커' },
  { id: 'indie', label: '인디가수' },
  { id: 'idol', label: '아이돌' },
  { id: 'ballad', label: '발라더' },
];

export const LOOKS = {
  m: {
    basic: { blush: false, body: '#f4ede1', skin: '#f1d9bf', hair: 'mbasic', hairLen: 'even' },   // 뒷머리 없이 앞뒤 같은 일자
    rapper: { blush: false, body: '#151515', skin: '#d8ad86', hat: 'beanie', knit: true, hair: 'mbasic', hairLen: 'round', hairColor: '#1a1210', hatColor: '#151515', pom: false, glasses: 'sun', sleeves: 'short', necklace: 'chain', watch: '#d8b45a', watchSide: -1, pants: '#4a6a95', fit: 'wide', shoes: '#f4f1ea' },
    rocker: { blush: false, body: '#1a1a1a', skin: '#f1d9bf', hair: 'mrock', rockStyle: 'messylong', hairColor: '#2a1d16', outfit: 'leather', shoulderStuds: true, wristband: '#141414', wristbandSide: -1, belt: '#141414', prop: 'electric', pants: '#111111', fit: 'skinny', shoes: '#1a1a1a' },
    indie: { blush: false, body: '#cfdce6', skin: '#f1d9bf', hair: 'mcurl', hug: true, curlAmt: 0.034, curlVol: 'big', curlJitter: 1, fineEdge: 'mid', sideBack: true, hairColor: '#4a3020', outfit: 'shirt', neckline: 'v', neckDepth: 0.1, neckWidth: 0.07, tie: '#7a2f2f', prop: 'acoustic', pants: '#8a8478', fit: 'wide', shoes: '#6b3a22' },
    idol: { blush: false, body: '#d8dce6', skin: '#f6dcc4', hair: 'midol', hug: true, sideBack: true, hairColor: '#f2a7c3', outfit: 'stage', pants: '#f4f1ea', shoes: '#f4f1ea' },
    ballad: { blush: false, body: '#24304f', skin: '#f1d9bf', hair: 'shortbangs', hairColor: '#1e1510', outfit: 'knit', neckline: 'v', neckDepth: 0.12, neckWidth: 0.09, vInner: '#f7f6f1', collar: true, pants: '#8a8a8f', fit: 'wide', shoes: '#111' , prop: 'mic' },
  },
  f: {
    basic: { body: '#f4ede1', skin: '#f6dcc4', hair: 'blunt', thick: true, softEdge: true, straight: true, hairColor: '#2a1a12', skirt: '#1a1a1a',   // 일자 칼단발 그대로, 두께만 있게
    pants: '#f6dcc4', shoes: '#6b3a22' },
    rapper: { body: '#efe6d2', skin: '#d8ad86', hat: 'snapback', hatColor: '#c8b08a', glasses: 'sun', sleeves: 'short', necklace: 'chain', hair: 'hippie', long: 0.5, hFlowEdge: true, hWaveEdge: [0.065, 0.085], hRoundRim: 0.008, hSoftTips: 0.22, hEdge: 0, hairColor: '#1a1210', pants: '#58633a', fit: 'wide', shoes: '#5a3420' },
    rocker: { body: '#1a1a1a', skin: '#f6dcc4', hair: 'pixie', hairColor: '#2a1d16', sleeves: 'none', neckline: 'scoop', neckDepth: 0.1, belt: '#141414', wristband: '#141414', wristbandSide: 1, prop: 'electric', pants: '#111111', fit: 'skinny', shoes: '#1a1a1a' },
    indie: { body: '#2f3a5c', floral: true, skin: '#f6dcc4', hair: 'topbun', volume: 1, bangs: 'part', strands: false, hairColor: '#4a3020', sleeves: 'short', neckline: 'scoop', neckDepth: 0.12, skirt: 'dress', prop: 'acoustic', pants: '#f6dcc4', shoes: '#4a2c1c' },
    idol: { body: '#d8dce6', skin: '#f6dcc4', hair: 'blunt', bangEnd: 0.47, long: 0.6, thick: true, softEdge: true, hairColor: '#f2a7c3', outfit: 'stage', sleeves: 'none', neckline: 'scoop', neckDepth: 0.1, bow: '#f7f6f1', bowY: 0.585, skirt: '#d8dce6', pleats: true, pants: '#f6dcc4', shoes: '#f4f1ea' },
    ballad: { body: '#24304f', skin: '#f6dcc4', hair: 'sidepart', part: 'center', partShift: 0.18, partLine: 'soft', softEdge: true, hem: true, forward: 0.25, volume: 1, long: 0.5, hairColor: '#5a3a26', outfit: 'knit', neckline: 'v', neckDepth: 0.12, neckWidth: 0.1, skirt: '#8a8a8f', pants: '#f6dcc4', shoes: '#111' , prop: 'mic' },
  },
};

export const DEFAULT_CHAR = 'm-basic';
// 캐릭터 ID: '성별-장르' (예: 'f-rocker')
export const CHAR_IDS = Object.keys(LOOKS).flatMap((s) => GENRES.map((g) => `${s}-${g.id}`));
export const validChar = (id) => (CHAR_IDS.includes(id) ? id : DEFAULT_CHAR);
export function lookFor(id) {
  const [s, g] = validChar(id).split('-');
  return LOOKS[s][g];
}
// 쪽지 등에 쓰는 대표 색 (옷 색)
export const charColor = (id) => lookFor(id).body;
