// 맵 셋의 이름과 숫자. 이름을 바꾸려면 여기만 고치면 돼요. 돈 단위는 만원
const city = (name, region, icon, landmark, ...tags) => ({ name, kind: 'city', region, icon, landmark, tags });
const town = (name, icon, ...gifts) => ({ name, kind: 'town', icon, gifts, tags: [] });
const spot = (name, act, icon, color, ...tags) => ({ name, kind: 'spot', act, icon, color, tags });

const spots = { // 동네마다 진짜 유명한 것 둘 (여기에 랜드마크를 더해 딱 셋). 이름과 그림은 여기서 고치면 돼요
  동대구역: [['평화시장 닭똥집', '🐔'], ['뭉티기', '🥩']],
  갓바위: [['합격엿 수레', '🎓'], ['선본사', '🏮']],
  복현오거리: [['대구막창', '🔥'], ['경북대 일청담', '⛲']],
  동화사: [['팔공산 케이블카', '🚡'], ['통일대불', '🙏']],
  동촌유원지: [['아양기찻길', '🛤️'], ['해맞이다리', '🌅']],
  엑스코: [['하중도 유채꽃', '🌼'], ['구암서원', '📜']],
  서문시장: [['납작만두', '🥟'], ['씨앗호떡', '🥞']],
  동성로: [['통옥수수빵', '🌽'], ['야끼우동', '🍝']],
  국채보상공원: [['동인동 찜갈비', '🍖'], ['국채보상 기념관', '💍']],
  청라언덕: [['첫 사과나무', '🍎'], ['만세운동 90계단', '📣']],
  근대골목: [['이상화 고택', '🖋️'], ['한의약박물관', '🌿']],
  대구오페라하우스: [['칠성시장 장어', '🐟'], ['칠성야시장', '🌙']],
  김광석길: [['방천시장 족발', '🍖'], ['골목 공연장', '🎤']],
  앞산: [['앞산 카페거리', '☕'], ['해넘이전망대', '🌇']],
  두류공원: [['치맥 치킨', '🍗'], ['성당못 정자', '🪷']],
  달성고등학교: [['달떡', '🌶️'], ['반고개 무침회', '🥗']],
  안지랑골목: [['안지랑곱창', '🍢'], ['대명공연거리', '🎭']],
  대구수목원: [['거대 원시인', '🗿'], ['선인장 온실', '🌵']],
  도동서원: [['환주문', '🚪'], ['수월루', '🏯']],
  비슬산: [['반딧불이 전기차', '🚙'], ['얼음동산', '🧊']],
  디아크: [['달성습지', '🐸'], ['강정보 물풍금', '🎶']],
  범어동: [['신천시장 떡볶이', '🌶️'], ['범어도서관', '📚']],
  간송미술관: [['훈민정음 해례본', '📖'], ['청자 학 매병', '🏺']],
  라이온즈파크: [['야구장 떡볶이', '🧀'], ['대구스타디움', '🏟️']],
  수성못: [['들안길 먹거리', '🍚'], ['수성랜드', '🎠']],
};
const fair = (id, month, name, icon, city, where, line, act, o = {}) => ({ id, month, name, icon, city, where, line, act, ...o });
export const FAIRS = [ // 2026년에 실제로 열린 대구 축제들 (기사로 확인). city: 진짜 열리는 곳(또는 바로 옆) 칸, 판에 그 동네가 없으면 '축제' 칸, act: 열릴 때 생기는 일
  fair('marathon', 2, '대구마라톤', '🏃', '라이온즈파크', '대구스타디움', '4만 명이 함께 달려요', 'shoes', { rain: ['#ffd43b', '#4dabf7', '#ffffff'] }),
  fair('cherry', 3, '옥포 벚꽃축제', '🌸', '축제', '달성군 송해공원', '1.5km 벚꽃 터널', 'shoes', { rain: ['#ffc2d6', '#ffe3ec', '#ff9dbd'] }),
  fair('azalea', 4, '비슬산 참꽃문화제', '🌺', '비슬산', '달성군 비슬산', '산이 온통 분홍 바다', 'grow', { rain: ['#e0449a', '#f58ac4', '#ffd0ea'] }),
  fair('herb', 5, '약령시 한방문화축제', '🌿', '근대골목', '중구 약전골목', '368년 된 한약 시장', 'card', { rain: ['#7bc96f', '#ffe9b0', '#4c9f5a'] }),
  fair('street', 5, '동성로축제', '🎤', '동성로', '중구 동성로', '서른일곱 번째 거리 잔치', 'show', { rain: ['#ff6b6b', '#ffd43b', '#4dabf7'] }),
  fair('rose', 5, '이곡 장미축제', '🌹', '축제', '달서구 이곡 장미공원', '장미 향기가 솔솔', 'card', { rain: ['#ea3f3a', '#ff9dbd', '#ffd93a'] }),
  fair('musical', 6, '대구국제뮤지컬페스티벌', '🎭', '국채보상공원', '대구 도심 곳곳', '스무 살 된 뮤지컬 잔치', 'show', { rain: ['#ffd43b', '#ff6b6b', '#ffffff'] }),
  fair('chimac', 7, '대구치맥페스티벌', '🍗', '두류공원', '달서구 두류공원', '여름엔 역시 치킨!', 'feast', { rain: ['#ffd45c', '#fffdf4', '#ffb04a'] }),
  fair('summer', 7, '동구 여름축제 두두썸동', '🦆', '동촌유원지', '동구 금호강변', '강가에서 시원하게 첨벙', 'heat', { rain: ['#8fd3ff', '#cfe8ff', '#ffffff'] }),
  fair('yamac', 8, '칠성야시장 야맥페스티벌', '🍢', '대구오페라하우스', '북구 칠성야시장', '밤에 열리는 먹거리 시장', 'feast', { night: 1, rain: ['#ffb04a', '#ffe27a', '#ff6b6b'] }),
  fair('kite', 9, '팔공산 왕건축제', '🪁', '축제', '동구 신숭겸장군유적지', '연날리기와 옛날 놀이', 'card', { rain: ['#ea3f3a', '#3f8cf0', '#fff6e6'] }),
  fair('firework', 9, '수성못페스티벌', '🎆', '수성못', '수성구 수성못', '음악 불꽃쇼가 펑펑!', 'show', { night: 1, up: 1, rain: ['#fff2a0', '#ff8fc0', '#8fd3ff'] }),
  fair('opera', 10, '대구국제오페라축제', '🎼', '대구오페라하우스', '북구 대구오페라하우스', '한 달 내내 노래 이야기', 'show', { rain: ['#ffc53a', '#d61f4a', '#ffffff'] }),
  fair('piano', 10, '달성 100대 피아노', '🎹', '축제', '달성군 사문진', '피아노 100대가 한꺼번에!', 'card', { night: 1, up: 1, rain: ['#ffe27a', '#ffffff', '#8fd3ff'] }),
  fair('song', 10, '서문시장 시월애 가요축제', '🎵', '서문시장', '중구 서문시장', '시장에서 부르는 노래', 'show', { rain: ['#ff8a34', '#3f8cf0', '#ffd93a'] }),
  fair('lantern', 10, '대구 국가유산 야행', '🏮', '청라언덕', '중구 청라언덕', '등불 들고 옛 골목 산책', 'card', { night: 1, up: 1, rain: ['#ffb04a', '#ffe27a', '#ff8a5c'] }),
  fair('tteok', 10, '대구 떡볶이 페스티벌', '🌶️', '대구오페라하우스', '북구 고성동', '전국 떡볶이가 다 모여요', 'feast', { rain: ['#ff6b4a', '#ffd93a', '#fff3dd'] }),
  fair('makchang', 10, '동구 막창축제', '🔥', '동촌유원지', '동구 동촌유원지', '지글지글 고소한 막창', 'feast', { rain: ['#ffb04a', '#e0906a', '#ffe27a'] }),
  fair('maple', 10, '팔공산 단풍축제', '🍁', '갓바위', '동구 갓바위지구', '소원 빌며 걷는 단풍길', 'grow', { rain: ['#e8482c', '#ff8a34', '#ffd93a'] }),
  fair('mum', 11, '대구수목원 국화전시회', '🌼', '대구수목원', '달서구 대구수목원', '국화로 만든 동물 친구들', 'grow', { rain: ['#ffc21f', '#ffffff', '#ff9dbd'] }),
  fair('lotus', 11, '도동서원 도동연화', '🪷', '도동서원', '달성군 도동서원', '서원에 피는 빛 그림', 'card', { night: 1, up: 1, rain: ['#ffd0ea', '#fff2a0', '#b7f0ff'] }),
  fair('dessert', 11, '동성로 디저트 페스타', '🍰', '동성로', '중구 동성로', '달콤한 디저트가 가득', 'feast', { rain: ['#ffa9c6', '#ffeccb', '#b58a6a'] }),
  fair('snow', 12, '앞산 겨울정원', '⛄', '앞산', '남구 앞산', '반짝반짝 겨울 산책길', 'card', { night: 1, rain: ['#ffffff', '#e8f4ff', '#cfe8ff'] }),
  fair('light', 12, '수성빛예술제', '🌙', '수성못', '수성구 수성못', '빛으로 물드는 겨울밤', 'show', { night: 1, up: 1, rain: ['#fff2a0', '#ffffff', '#9fd8ff'] }),
];
const SHORT = { marathon: '마라톤', cherry: '벚꽃축제', azalea: '참꽃축제', herb: '한방축제', street: '거리축제', rose: '장미축제', musical: '뮤지컬', chimac: '치맥축제', summer: '여름축제', yamac: '야맥축제', kite: '왕건축제', firework: '수성못', opera: '오페라', piano: '피아노', song: '가요축제', lantern: '야행', tteok: '떡볶이', makchang: '막창축제', maple: '단풍축제', mum: '국화전시', lotus: '도동연화', dessert: '디저트', snow: '겨울정원', light: '빛예술제' };
for (const f of FAIRS) f.short = SHORT[f.id]; // 위쪽 줄에 쓰는 짧은 이름
export const FAIR_SHOW = { // 축제 장면: 움직임과 함께 나오는 것들
  marathon: ['run', '🏃', '🏃‍♀️', '👟', '🥇'], cherry: ['fall', '🌸'], azalea: ['fall', '🌺', '🦋'], herb: ['dance', '🌿', '🍵', '🫚'], street: ['dance', '🎤', '💃', '🕺', '🥁'], rose: ['fall', '🌹', '🦋'],
  musical: ['dance', '🎭', '💃', '🎩', '🎶'], chimac: ['dance', '🍗', '🍺', '🎉'], summer: ['run', '🦆', '💦', '🏊'], yamac: ['dance', '🍢', '🍺', '🍡'], kite: ['rise', '🪁'], firework: ['boom', '✨', '🌟'],
  opera: ['dance', '🎼', '🎻', '🌹', '🎶'], piano: ['rise', '🎵', '🎶', '🎹'], song: ['dance', '🎤', '🎵', '👏'], lantern: ['rise', '🏮'], tteok: ['dance', '🌶️', '🍢', '😋'], makchang: ['dance', '🔥', '🍖', '🥬'],
  maple: ['fall', '🍁', '🍂'], mum: ['fall', '🌼', '🦋'], lotus: ['rise', '🪷', '✨'], dessert: ['dance', '🍰', '🧁', '🍩', '🍦'], snow: ['fall', '❄️'], light: ['rise', '✨', '🌙', '⭐'] };
export const FAIR_ACT = { feast: ['😋', '모두 +10만원, 꼴찌는 +40만원'], shoes: ['👟', '모두 날쌘 신발 1장'], grow: ['🌱', '이 도시 명물이 쑥쑥 커져요!'], show: ['👏', '이 도시 주인은 +30만원'], heat: ['🔥', '물가 도시도 모두 통행료 2배'], card: ['🎁', '모두 손 카드 1장'] };
export const SHELTERS = [ // 무더위쉼터: 여름에 누구나 쉬어 가는 곳들
  ['🏛️', '행정복지센터', '에어컨 바람이 솔솔'], ['📚', '도서관', '시원하게 책 한 권'], ['🏠', '노인복지관', '할머니 할아버지와 도란도란'],
  ['🏥', '보건소', '더위 먹지 않게 조심!'], ['🏦', '은행', '시원한 의자에 털썩'], ['🚌', '쉼터 버스', '시원한 물 한 병!'],
];
export const TOUR = { // 도시에 처음 갔을 때 보여 주는 대구 자랑 한 줄
  동대구역: '기차 타고 대구 여행 시작!', 갓바위: '한 가지 소원은 꼭 들어준대요', 복현오거리: '초록 지붕 경북대와 막창 맛집', 동화사: '팔공산의 천 년 넘은 절', 동촌유원지: '금호강에서 오리배 타기', 엑스코: '큰 전시와 축제가 열리는 곳',
  서문시장: '조선 시대부터 이름난 큰 시장', 동성로: '대구에서 가장 북적이는 거리', 국채보상공원: '유네스코 세계기록유산 이야기', 청라언덕: '담쟁이가 푸른 옛 벽돌집', 근대골목: '골목마다 옛 대구 이야기', 대구오페라하우스: '유네스코 음악창의도시 대구', 김광석길: '벽화와 노래가 흐르는 골목',
  앞산: '케이블카 타고 대구 야경', 두류공원: '83타워와 치맥축제', 달성고등학교: '꿈이 자라는 학교', 안지랑골목: '연탄불 곱창집이 줄줄이', 대구수목원: '쓰레기 묻던 땅이 숲으로!', 도동서원: '유네스코 세계유산 서원',
  비슬산: '봄이면 참꽃이 활짝', 디아크: '두 강이 만나는 곳의 물고기 집', 범어동: '땅속에 숨은 예술거리', 간송미술관: '나라의 보물을 만나는 곳', 라이온즈파크: '여덟 모서리 야구장', 수성못: '오리배와 음악분수 산책',
};
const daegu = {
  id: 'daegu', title: '쿵쿵 대구여행', logo: ['쿵쿵', '대구여행'], short: '대구', icon: '🍎', blurb: '우리 동네 맛집과 명소', made: '우리가 만든 대구!',
  h: 138.6, size: 26.9, salary: 50, tier: { A: 0, C: 0, B: 1, D: 2 }, jail: 8,
  sky: ['#3f97e4', '#d3eefb'], ground: '#a6e285', center: '#dcedab', cell: '#fff6e0', theme: '#0f63b8',
  regions: { A: { name: '팔공산 바람', icon: '⛰️', color: '#5fbf6e' }, B: { name: '골목 대구', icon: '🏮', color: '#f0705f' }, C: { name: '앞산 달빛', icon: '🌙', color: '#f2ad2e' }, D: { name: '물길 대구', icon: '🦆', color: '#4b9fe8' } },
  escape: { title: '😌 아~ 시원하데이!', icon: '🚕', label: '바로 출발하기', lock: '🧊', rest: '더 쉬었다 가기', pass: '🍧 빙수 먹고 바로 출발!' },
  types: { mark: ['랜드마크', '🏆'] }, spots,
  water: ['동촌유원지', '디아크', '수성못'],
  sets: [
    { icon: '🪷', name: '꽃밭 연밭 세트', need: ['불로동', '반야월'], toll: 1.5, text: '내 도시 통행료 1.5배' },
    { icon: '🍲', name: '든든한 밥상 세트', need: ['가창', '현풍'], ticket: 1, text: '시원한 빙수 1그릇' },
    { icon: '🙏', name: '팔공산 소원 세트', need: ['갓바위', '동화사', '불로동'], salary: 1.2, text: '월급 +20%' },
  ],
  rules: [['🎲', '주사위를 굴려 도시에 도착해요'], ['🏠', '진짜 대구 명물을 세우고 통행료를 받아요'], ['👑', '동네마다 명물이 딱 셋! 다 모으면 내 땅!'], ['🎪', '바퀴마다 진짜 대구 축제가 열려요!'], ['🌀', '차원문 칸에 도착하면 다른 세상으로 슝!']],
  board: [
    spot('출발', 'start', '🏁', '#ffd75e'), city('동대구역', 'A', '🚄', '물결 지붕 큰 역'), spot('행운카드', 'key', '🍀', '#7fd08a'), city('갓바위', 'A', '🙏', '갓 쓴 돌부처'), town('불로동', '💐', '꽃다발', '꼬마 화분'),
    city('복현오거리', 'A', '🎓', '경북대학교'), city('동화사', 'A', '🪷', '단청 고운 절'), town('반야월', '🪷', '연근', '연꽃'), city('동촌유원지', 'A', '🦆', '오리배와 출렁다리'), city('엑스코', 'A', '🎪', '둥근 유리 전시장'),
    spot('무더위쉼터', 'jail', '🧊', '#86dcf7'), city('서문시장', 'B', '🍜', '큰 대문과 야시장'), spot('행운카드', 'key', '🍀', '#7fd08a'), city('동성로', 'B', '🎡', '건물 위 관람차'), city('국채보상공원', 'B', '🔔', '달구벌대종'),
    city('청라언덕', 'B', '🍎', '담쟁이 벽돌집'), city('근대골목', 'B', '⛪', '쌍둥이 뾰족탑 성당'), { ...town('죽전동', '🚒', '꼬마 소방모자', '장난감 소방차'), place: '죽전119안전센터' }, city('대구오페라하우스', 'B', '🎼', '피아노 닮은 극장'), city('김광석길', 'B', '🎵', '노래 벽화길'),
    spot('축제', 'fest', '🎉', '#ff9ec4'), town('가창', '🥟', '가창 찐빵', '옥수수빵'), city('앞산', 'C', '🚠', '케이블카 전망대'), spot('차원문', 'door', '🌀', '#b79cf5'), city('두류공원', 'C', '🗼', '83타워와 놀이동산'),
    spot('하늘열차', 'train', '🚝', '#9ad4f5'), city('달성고등학교', 'C', '🏫', '시계탑 학교'), city('안지랑골목', 'C', '🍢', '곱창골목'), city('대구수목원', 'C', '🌳', '꽃과 숲 정원'), town('현풍', '🍲', '현풍 곰탕', '도깨비 방망이'),
    spot('여행', 'travel', '✈️', '#8fd3ff'), city('도동서원', 'D', '📜', '은행나무 서원'), spot('세금', 'tax', '🧾', '#cfc7bb'), city('비슬산', 'D', '🌺', '참꽃 바다'), city('디아크', 'D', '🐠', '은빛 물고기 건물'),
    spot('저금통', 'fund', '🐷', '#ffb3c1'), city('범어동', 'D', '🎨', '지하 예술거리'), city('간송미술관', 'D', '🖼️', '나무 기둥 미술관'), city('라이온즈파크', 'D', '⚾', '여덟 모서리 야구장'), city('수성못', 'D', '🦢', '오리배와 음악분수'),
  ],
};
const EYE = '#7fb0ee', BACK = '#cf97e6', SPICE = '#ffa24a';
const dune = {
  id: 'dune', title: '사막별 황금의 길', logo: ['황금의 길', '사막별'], short: '사막별', icon: '🏜️', blurb: '스파이스를 모으고 모래벌레를 피해요', made: '우리가 만든 사막별!',
  h: 120, size: 28.8, salary: 50, tier: { A: 0, B: 1, C: 2, D: 3 }, jail: 8,
  sky: ['#e99a56', '#ffe2ab'], ground: '#e6b46c', center: '#d69654', cell: '#fff0cf', theme: '#d9641e',
  regions: { A: { name: '사막 부족', icon: '🏜️', color: '#d99a3c' }, B: { name: '예언 신전', icon: '🏛️', color: '#e8b820' }, C: { name: '별길 조합', icon: '🟠', color: '#ee7429' }, D: { name: '황제 심장부', icon: '👑', color: '#bd5340' } },
  escape: { title: '이단 심문소 탈출!', icon: '💰', label: '벌금 내기', lock: '🔒' },
  types: { market: ['향신료 가게', '🏺'], house: ['바위집', '⛺'], tower: ['바람 망루', '🗼'], hotel: ['오아시스 여관', '🌴'], park: ['스파이스 채굴차', '🚜'], mark: ['명소', '🕌'] },
  markets: {}, shops: {}, water: [], sets: [],
  rules: [['✨', '스파이스 하나마다 내 통행료 +5%'], ['🐛', '반짝이는 칸은 모래벌레가 덮쳐요!'], ['👑', '의회에 먼저 가면 신황제! 통행료 2배'], ['🔮', '카드로 미래도 보고 되살아나기도 해요']],
  tune: { spiceStart: 3, spiceField: 6, spicePass: 2, greenStart: 10, greenWater: 6, greenEvent: 8, wormCells: 2, reignRounds: 2, reignToll: 2, tax: 10 },
  board: [
    spot('스파이스 배급소', 'start', '🧂', '#ffcf6b'), city('물옷 초소', 'A', '🥽', '커다란 물옷', 'sand'), spot('예언의 파편', 'vision', '👁️', EYE), city('바위 은신처', 'A', '⛰️', '바위 마을', 'sand'), spot('스파이스 밭', 'field', '✨', SPICE, 'sand'),
    city('모래송어 웅덩이', 'A', '🐟', '송어 분수', 'sand', 'water'), spot('되살이의 대가', 'price', '🔮', BACK), city('바람덫 마을', 'A', '🌬️', '바람덫 탑', 'sand', 'water'),
    spot('이단 심문소', 'jail', '⛓️', '#b094ab'), city('신전 회랑', 'B', '🏛️', '금빛 회랑'), spot('예언의 파편', 'vision', '👁️', EYE), city('순례자 관문', 'B', '🚪', '높은 관문'), spot('스파이스 밭', 'field', '✨', SPICE, 'sand'),
    city('사제 재판소', 'B', '⚖️', '저울 탑'), spot('되살이의 대가', 'price', '🔮', BACK), city('종소리 첨탑', 'B', '🔔', '큰 종 탑'),
    spot('안개 쉼터', 'blind', '🌫️', '#ffc08a'), city('항법사 수조', 'C', '🟠', '주황 수조'), spot('예언의 파편', 'vision', '👁️', EYE), city('되살림 탱크', 'C', '🧪', '보글보글 탱크'), spot('스파이스 밭', 'field', '✨', SPICE),
    city('위장 시장', 'C', '🎭', '천 개의 가면'), spot('되살이의 대가', 'price', '🔮', BACK), city('별배 항구', 'C', '🚢', '거대한 별배'),
    spot('황금의 길 의회', 'council', '👑', '#ffd650'), city('스파이스 대창고', 'D', '📦', '스파이스 산', 'sand'), spot('예언의 파편', 'vision', '👁️', EYE), city('벌레 나루', 'D', '🐛', '벌레 타는 곳', 'sand'), spot('스파이스 밭', 'field', '✨', SPICE, 'sand'),
    city('황금 정원', 'D', '🌿', '사막 정원', 'water'), spot('되살이의 대가', 'price', '🔮', BACK), city('황제 옥좌', 'D', '🪑', '신황제 옥좌'),
  ],
};
const SIG = '#7fdc9d', VENT = '#a3aecb', LAB = '#8fd9ee', POD = '#ffce62';
const hive = {
  id: 'hive', title: '꼬물 우주선 대탈출', logo: ['대탈출!', '꼬물 우주선'], short: '꼬물 우주선', icon: '👾', blurb: '숨은 꼬물이를 피해 탈출해요', made: '우리가 탈출한 우주선!',
  h: 120, size: 28.8, salary: 50, tier: { A: 0, B: 1, C: 3, D: 2 }, jail: 8, dark: true,
  sky: ['#0d1030', '#3b3f7c'], ground: '#3d4670', center: '#464e70', cell: '#eef2ff', theme: '#4a63d8',
  regions: { A: { name: '선원 구역', icon: '🧑‍🚀', color: '#5b94dc' }, B: { name: '연구 구역', icon: '🔬', color: '#3fb7c0' }, C: { name: '버려진 수송선', icon: '🚨', color: '#e2555a' }, D: { name: '꼬물이 둥지', icon: '🥚', color: '#58b14c' } },
  escape: { title: '에어락 탈출!', icon: '🔧', label: '문 고치기', lock: '🔒' },
  types: { market: ['방어 격벽', '🚧'], house: ['잠자는 캡슐', '🛏️'], tower: ['감시탑', '🗼'], hotel: ['산소 정원', '🌿'], park: ['로봇 초소', '🤖'], mark: ['비밀 기지', '🛰️'] },
  markets: {}, shops: {}, water: [], sets: [],
  rules: [['👾', '숨은 꼬물이와 만나면 간질간질!'], ['🧫', '비밀 임무는 초록 둥지까지 가기'], ['🚀', '사출권으로 앞 친구를 우주로 슝!'], ['🛟', '자폭 경보가 울리면 탈출 포드로!']],
  tune: { bugTurns: 3, burstRange: 2, burstTake: 20, prowl: [2, 4], ping: 6, missionTurns: 3, missionPay: 80, missionFine: 10, countRounds: 4, survive: 100, lost: 50, trackGift: 10 },
  board: [
    spot('보급 도킹장', 'start', '🛰️', '#8ab8ff'), city('잠자는 캡슐방', 'A', '🛏️', '캡슐 탑'), spot('수상한 신호', 'signal', '📡', SIG), city('우주 식당', 'A', '🍽️', '빙글 식탁'), spot('환풍구', 'vent', '🕳️', VENT, 'danger'),
    city('별빛 온실', 'A', '🌱', '유리 온실'), spot('비밀 연구소', 'lab', '🧫', LAB), city('정비 창고', 'A', '🔧', '로봇 팔 창고'),
    spot('에어락', 'jail', '🚪', '#e68686'), city('표본실', 'B', '🧪', '큰 표본 병'), spot('수상한 신호', 'signal', '📡', SIG), city('유리 실험실', 'B', '🔬', '유리 돔 실험실'), spot('탈출 포드', 'pod', '🛟', POD, 'pod'),
    city('로봇 의무실', 'B', '🤖', '의사 로봇'), spot('환풍구', 'vent', '🕳️', VENT, 'danger'), city('컴퓨터실', 'B', '🖥️', '커다란 컴퓨터'),
    spot('안전 대피소', 'safe', '⛑️', '#7fd6b4'), city('어두운 화물칸', 'C', '📦', '쌓인 화물', 'danger'), spot('수상한 신호', 'signal', '📡', SIG), city('삐걱 복도', 'C', '🚨', '휘어진 복도', 'danger'), spot('환풍구', 'vent', '🕳️', VENT, 'danger'),
    city('녹슨 조종실', 'C', '🕹️', '낡은 조종석', 'danger'), spot('비밀 연구소', 'lab', '🧫', LAB), city('텅 빈 엔진실', 'C', '⚙️', '거대 엔진', 'danger'),
    spot('중앙 통제실', 'control', '🎛️', '#ffb27a'), city('알 방', 'D', '🥚', '커다란 알', 'nest'), spot('수상한 신호', 'signal', '📡', SIG), city('끈적 통로', 'D', '💦', '끈적 동굴', 'nest'), spot('탈출 포드', 'pod', '🛟', POD, 'pod'),
    city('여왕의 방', 'D', '👾', '꼬물 여왕', 'nest'), spot('환풍구', 'vent', '🕳️', VENT, 'danger'), city('탈출선 격납고', 'D', '🚀', '탈출선'),
  ],
};
export const MAPS = { daegu, dune, hive };
export const COLORS = ['#eb4646', '#3f7fe8', '#f2a900', '#3faa58'];
export const LANDS = { a: ['오면 +10'], b: ['손 카드 1장'], market: ['월급 +5'], house: ['오면 +10'], tower: ['통행료 +5', 5], hotel: ['통행료 +10', 10], park: ['손 카드 1장'], mark: ['통행료 +15', 15] };
export const PETS = [ // 대구시와 구·군의 대표 캐릭터 (둘인 곳은 하나만)
  { id: 'dodal', name: '도달쑤', perk: 'salary', from: '대구시', text: '월급 받을 때 +5만원' },
  { id: 'fashion', name: '패션이', perk: 'build', from: '대구시', text: '건물 4번 5만원 할인' },
  { id: 'geundae', name: '근대로', perk: 'home', from: '중구', text: '내 도시에 가면 +5만원' },
  { id: 'donggu', name: '동구르르', perk: 'start', from: '동구', text: '처음에 +15만원 더' },
  { id: 'doyak', name: '도약이', perk: 'double', from: '서구', text: '더블이 나오면 +6만원' },
  { id: 'neomi', name: '너미', perk: 'key', from: '남구', text: '카드 칸에서 +10만원' },
  { id: 'buki', name: '부키', perk: 'aim', from: '북구', text: '노린 숫자가 나오면 +2만원' },
  { id: 'ddubi', name: '뚜비', perk: 'gift', from: '수성구', text: '특산물 받으면 +5만원' },
  { id: 'dalsu', name: '달수', perk: 'build', from: '달서구', text: '건물 4번 5만원 할인' },
  { id: 'biseul', name: '비슬이', perk: 'gift', from: '달성군', text: '특산물 받으면 +5만원' },
];
export const HAND = {
  pick: { name: '콕 주사위', icon: '🎯', text: '1~6칸 골라 가요' },
  shoes: { name: '날쌘 신발', icon: '👟', text: '이번에 3칸 더' },
  train: { name: '기차표', icon: '🚝', text: '빈 도시로 슝' },
  pouch: { name: '복주머니', icon: '🧧', text: '돈 +15만원' },
  shield: { name: '방패', icon: '🛡️', text: '통행료를 낼 때 물어봐요' },
  hammer: { name: '반값 망치', icon: '🔨', text: '건물 살 때 물어봐요' },
  party: { name: '축제 폭죽', icon: '🎉', text: '내 도시에 가면 물어봐요' },
};
export const ZONES = [{ id: 'low', icon: '🐢', name: '조금', range: [2, 5] }, { id: 'mid', icon: '🐰', name: '보통', range: [6, 8] }, { id: 'high', icon: '🚀', name: '멀리', range: [9, 12] }];
export const won = v => Math.round(v).toLocaleString('ko-KR') + '만원';
const tail = w => { const c = w.charCodeAt(w.length - 1); return c >= 0xAC00 && c <= 0xD7A3 ? (c - 0xAC00) % 28 : 0; };
export const ro = w => w + (tail(w) === 0 || tail(w) === 8 ? '로' : '으로');
export const eun = w => w + (tail(w) ? '은' : '는');
