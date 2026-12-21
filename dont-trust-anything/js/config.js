/* Don't Trust Anything! — game configuration & data */
(function (global) {
  'use strict';
  const DTA = (global.DTA = global.DTA || {});

  // Localized getter helper: reads DTA.I18n at access time so switching language
  // updates every table without rebuilding objects.
  function tr(key, fb, params) {
    const I = DTA.I18n;
    return I ? I.t(key, params, fb) : fb;
  }
  function T(key, fb) {
    return { enumerable: true, configurable: true, get: function () { return tr(key, fb); } };
  }
  function Tp(key, fb, params) {
    return { enumerable: true, configurable: true, get: function () { return tr(key, fb, params); } };
  }

  const SCREEN_W = 1280, SCREEN_H = 720;
  const PX_PER_M = 30;
  const GROUND_Y = 600, MID_Y = 496, HIGH_Y = 392;
  const FONT = '"Microsoft YaHei","PingFang SC","Hiragino Sans","Malgun Gothic","Leelawadee UI",Tahoma,sans-serif';

  const PHYS = {
    runSpeed: 330,
    accel: 3100,
    decel: 3600,
    airAccel: 2500,
    gravity: 2300,
    jumpVel: 860,
    jumpCut: 0.42,
    maxFall: 1350,
    coyote: 0.10,
    jumpBuffer: 0.13,
    playerW: 34,
    playerH: 46,
    startX: 150,
    fallDeathY: 790
  };

  const STORAGE_KEY = 'dont-trust-anything-profile-v1';
  const COIN_VALUE = 10;
  const MAX_CLEARS_FOR_LENGTH = 27;

  function tierForClears(clears) {
    return Math.min(9, Math.floor(Math.max(0, clears) / 2));
  }
  function levelLength(clears) {
    return Math.min(1500, 150 + Math.max(0, clears) * 50);
  }

  const TIER_RAW = [
    ['新手散步',   100, 0.08, 50, 82,  180, 330, 160, 270],
    ['小试牛刀',   106, 0.11, 52, 89,  176, 322, 157, 262],
    ['初露锋芒',   112, 0.14, 54, 96,  172, 314, 154, 254],
    ['暗藏玄机',   118, 0.16, 56, 103, 168, 306, 151, 246],
    ['步步惊心',   124, 0.19, 58, 110, 164, 298, 148, 238],
    ['疑神疑鬼',   130, 0.21, 58, 117, 160, 290, 145, 230],
    ['草木皆兵',   136, 0.24, 60, 124, 156, 282, 142, 222],
    ['疯狂恶作剧', 142, 0.26, 60, 131, 152, 274, 139, 214],
    ['信任崩塌',   146, 0.29, 62, 138, 148, 266, 136, 206],
    ['万物皆陷阱', 150, 0.31, 62, 145, 144, 258, 133, 198]
  ];
  const TIERS = TIER_RAW.map(function (r, i) {
    return {
      gapMax: r[1], moverProb: r[2], pitMin: r[3], pitMax: r[4],
      groundMin: r[5], groundMax: r[6], platMinW: r[7], platMaxW: r[8],
      get name() { return tr('tier.' + i, r[0]); }
    };
  });

  const LANE = {
    minGap: 58,
    moverGapMax: 82,
    moverAmpMin: 28,
    moverAmpMax: 36,
    moverWMin: 140,
    moverWMax: 170,
    platH: 26
  };

  const ANIMAL_RAW = [
    ['cat',      '#F7B267', '猫',     '傲娇平衡感'],
    ['dog',      '#D9A066', '狗',     '热情冲太快'],
    ['raccoon',  '#9AA5B1', '浣熊',   '顺手牵金币'],
    ['penguin',  '#5B6B8C', '企鹅',   '肚皮滑行'],
    ['koala',    '#AEB7C2', '考拉',   '慢半拍但稳'],
    ['sheep',    '#FFF1DC', '羊',     '软绵绵弹跳'],
    ['redpanda', '#E07A5F', '小熊猫', '尾巴保平衡'],
    ['fox',      '#F28C4B', '狐狸',   '机灵又好奇'],
    ['rabbit',   '#FFE4EA', '兔子',   '蹦得高跑得快'],
    ['wolf',     '#7D8CA3', '狼',     '表面很冷静'],
    ['deer',     '#D9A373', '小鹿',   '一惊又一乍']
  ];
  const ANIMALS = ANIMAL_RAW.map(function (r) {
    return {
      id: r[0], color: r[1],
      get name() { return tr('animal.' + r[0] + '.name', r[2]); },
      get tag() { return tr('animal.' + r[0] + '.tag', r[3]); }
    };
  });

  const COLOR_RAW = [
    ['red', '#FF8FA3', '红'], ['orange', '#FFB56B', '橙'], ['yellow', '#FFE066', '黄'],
    ['green', '#A8E6A1', '绿'], ['cyan', '#7FE3E0', '青'], ['blue', '#93C5FD', '蓝'], ['purple', '#C4A1FF', '紫']
  ];
  const MACARON = COLOR_RAW.map(function (r) {
    return {
      id: r[0], hex: r[1],
      get name() { return tr('color.' + r[0], r[2]); }
    };
  });

  function accList(raw) {
    return raw.map(function (r) {
      return { id: r[0], get name() { return tr('acc.' + r[0], r[1]); } };
    });
  }
  const HEAD_ACCS = accList([['beret', '贝雷帽'], ['wreath', '花环'], ['crown', '小皇冠'], ['cap', '棒球帽'], ['goggles', '飞行护目镜']]);
  const NECK_ACCS = accList([['scarf', '围巾'], ['bowtie', '领结'], ['bell', '铃铛项圈'], ['bandana', '小领巾'], ['cape', '小披风']]);

  const ENV_RAW = [
    ['polar', '极地', 'POLAR', '❄', '冰原与极光', '雪鸮', 'owl', '#7FD8FF', '#C9B8FF', 'linear-gradient(135deg,#CFEFFF,#E9E4FF)', '粉蓝色的极地冰原，极光在远处慢慢流动。'],
    ['grassland', '草原', 'MEADOW', '🌼', '柔软的草坡', '小鸟', 'bird', '#7FD8A8', '#FFE27A', 'linear-gradient(135deg,#D8F8E3,#FFF6CC)', '一望无际的软绵草坡，风里带着淡淡花香。'],
    ['city', '城市', 'ROOFTOPS', '🏙', '城市天际线', '鸽子', 'pigeon', '#FF9FB2', '#B8A6FF', 'linear-gradient(135deg,#FFE0D2,#E4D8FF)', '一排排高楼的天台连成了路，脚下是整座城市。'],
    ['underwater', '海底', 'UNDERSEA', '🫧', '安静的海底', '水母', 'jelly', '#4FC3D9', '#FF9EC4', 'linear-gradient(135deg,#C8F4F2,#B9DDFF)', '珊瑚与气泡之间的安静海底，光线从水面洒下来。'],
    ['highland', '高原', 'HIGHLAND', '⛰', '云上的台地', '岩鹰', 'eagle', '#E8A75A', '#9CC9FF', 'linear-gradient(135deg,#FFEBC2,#FFD9C2)', '层层叠叠的高原台地，远处能望见雪山。'],
    ['european', '欧式建筑', 'EURO ARCH', '🏰', '奶油色老城', '白鸽', 'dove', '#F3A6B8', '#FFD98A', 'linear-gradient(135deg,#FFE6EC,#FFEBD2)', '奶油色石砖、拱窗和花箱组成的小城街景。'],
    ['ruins', '遗址', 'RUINS', '🗿', '藤蔓与古石', '蝙蝠', 'bat', '#79C99E', '#E0C36A', 'linear-gradient(135deg,#DDF5E4,#CBEBD8)', '被藤蔓轻轻盖住的古代石台，安静又古老。'],
    ['space', '宇宙', 'COSMOS', '🪐', '星云与陨石', '小飞碟', 'ufo', '#B49CFF', '#FF9EDB', 'linear-gradient(135deg,#E4D9FF,#FFD9F2)', '漂浮在星云里的陨石平台，四周满是星星。'],
    ['tech', '科技世界', 'TECH WORLD', '⚡', '霓虹实验室', '无人机', 'drone', '#5FE3F0', '#FF7EDB', 'linear-gradient(135deg,#D5F6FF,#E9DBFF)', '全息霓虹的实验室，地板亮得像会发光。'],
    ['sky', '天际', 'SKYLINE', '🌤', '云上与彩虹', '小飞机', 'plane', '#9FD8FF', '#FFC6E8', 'linear-gradient(135deg,#CDEEFF,#FBE1F4)', '软绵绵的云海铺满天际，彩虹横跨远方，小飞机在云里穿梭。'],
    ['abyss', '深渊', 'ABYSS', '🕳', '发光的深井', '幽火', 'wisp', '#A98BFF', '#4FE0D0', 'linear-gradient(135deg,#3D2A70,#163A54)', '深不见底的幽蓝深渊，幽火与晶石在暗涌里静静闪烁。'],
    ['cave', '洞穴', 'CAVERN', '🦇', '钟乳石洞窟', '萤火虫', 'glowbug', '#F3C77E', '#8FE0B8', 'linear-gradient(135deg,#5A4438,#2E3B42)', '布满钟乳石的暖色洞穴，萤火虫与蘑菇在岩壁间微微发光。'],
    ['music', '音乐世界', 'MUSIC WORLD', '🎵', '跃动的乐章', '音符', 'note', '#C4A1FF', '#FFB3D1', 'linear-gradient(135deg,#EDE0FF,#FFE0EE)', '五线谱在脚下流动，彩色音符在半空中跳跃的交响世界。'],
    ['museum', '博物馆', 'MUSEUM', '🏛', '会动的展品', '活展品', 'exhibit', '#E8C07A', '#A8C8E8', 'linear-gradient(135deg,#F6E8CE,#DCE6F2)', '暖色展厅里摆满画框与展柜，展品会在夜里悄悄动起来。'],
    ['palace', '中式宫殿', 'PALACE', '🏯', '朱墙琉璃瓦', '红灯笼', 'lantern', '#FF9E8A', '#FFD98A', 'linear-gradient(135deg,#FFDCCF,#FFEBC2)', '朱红宫墙配上金色琉璃瓦，红灯笼在飞檐下轻轻摇晃。']
  ];
  const ENVS = ENV_RAW.map(function (r) {
    const id = r[0];
    return {
      id: id, icon: r[3], hazardKind: r[6], accent: r[7], accent2: r[8], uiGrad: r[9],
      get en() { const I = DTA.I18n; return I && I.isEnglish && I.isEnglish() ? '' : r[2]; },
      get name() { return tr('env.' + id + '.name', r[1]); },
      get tag() { return tr('env.' + id + '.tag', r[4]); },
      get hazard() { return tr('env.' + id + '.hazard', r[5]); },
      get desc() { return tr('env.' + id + '.desc', r[10]); }
    };
  });

  const TRAP_RAW = [
    ['spike', 0, '▲', '突刺地面', '走到附近，地面突然冒出尖刺。跳过去，或者走上面的路。'],
    ['fakeCoin', 0, '●', '假金币', '有些硬币是假的，碰到就会倒大霉；看起来和真金币一模一样。'],
    ['collapse', 0, '▬', '塌陷平台', '踩上去会先抖几下，然后整个掉下去。别停留，快速通过！'],
    ['enemyJump', 0, '☻', '弹簧敌人', '靠近时它会突然扑过来撞你。看准它起跳的瞬间跟着起跳，从它头顶跃过。'],
    ['coinShift', 1, '✦', '瞬移金币', '眼看就要拿到，它却“嗖”地换了个位置。'],
    ['airBird', 1, '➤', '空中飞客', '空中突然有东西飞过，正好撞在你的脑门上。看准时机起跳。'],
    ['fakeGround', 1, '▭', '假地面', '看起来是地面，踩上去却会碎成坑。直接跳过去！'],
    ['controlInvert', 2, '⇄', '操作反转', '左右方向突然颠倒几秒。看准了再按，别被自己的手骗了。'],
    ['enemySwarm', 3, '✹', '敌人泉', '一连串敌人从同一个地方冒出来挡路。等它们蹦完，或者找空隙跳过去。'],
    ['screenFlip', 4, '↕', '天地颠倒', '整个画面突然上下颠倒几秒。别慌，路线没有变。'],
    ['flagRun', 0, '⚑', '长腿终点旗', '终点旗一看到你就长腿跑路。追上去抓住它！'],
    ['flagBackMid', 5, '↩', '回头旗', '高难度下，终点旗会逃回路程中间，得原路返回抓它。'],
    ['gift', 0, '🎁', '礼物盒', '可能是金币翻倍，也可能是金币减半。拆开才知道。']
  ];
  const TRAPS = {};
  TRAP_RAW.forEach(function (r) {
    const id = r[0];
    TRAPS[id] = {
      id: id, unlock: r[1], icon: r[2],
      get name() { return tr('trap.' + id + '.name', r[3]); },
      get desc() { return tr('trap.' + id + '.desc', r[4]); }
    };
  });

  // ---------------------------------------------------------------------------
  // Rating: 12 tiers. Percentage decays smoothly with deaths; the tier is picked
  // automatically from the death count, so adding/removing tiers only needs the
  // table below.
  // ---------------------------------------------------------------------------
  const RATING_RAW = [
    { maxDeaths: 0,        emoji: '👁', color: '#F5A524', bg: '#FFF4D6', title: '开了上帝视角的神人', comment: '陷阱还没反应过来，你已经站在终点旗旁边了。' },
    { maxDeaths: 1,        emoji: '😇', color: '#F59E0B', bg: '#FFF6DE', title: '差点封神的零失误选手', comment: '只差一点点就完美通关，连陷阱都替你惋惜。' },
    { maxDeaths: 2,        emoji: '🏆', color: '#F0653C', bg: '#FFE8DF', title: '大神', comment: '这些小把戏对你来说只是热身运动。' },
    { maxDeaths: 4,        emoji: '⚡', color: '#E0522F', bg: '#FFE9E0', title: '陷阱克星', comment: '被坑一两次就立刻学会反制，反应快得不像话。' },
    { maxDeaths: 6,        emoji: '🧭', color: '#2BA98C', bg: '#DDF7EF', title: '老练冒险家', comment: '被坑几次就摸清了套路，稳。' },
    { maxDeaths: 8,        emoji: '🔍', color: '#2A9D8F', bg: '#DDF5F1', title: '摸清套路的人', comment: '你已经看穿了大部分把戏，只差一点点细心。' },
    { maxDeaths: 11,       emoji: '🔥', color: '#E07A2F', bg: '#FFF0DA', title: '倔强的挑战者', comment: '越挫越勇，终点旗已经开始发抖了。' },
    { maxDeaths: 15,       emoji: '💪', color: '#D9772B', bg: '#FFEFD9', title: '越挫越勇的硬骨头', comment: '摔了这么多次还没放弃，终点旗都有点佩服你。' },
    { maxDeaths: 20,       emoji: '🍼', color: '#D86AA3', bg: '#FFE6F2', title: '容易上头的小孩子', comment: '嘴上说不玩了，手指却很诚实地按了重试。' },
    { maxDeaths: 27,       emoji: '🪖', color: '#B0569B', bg: '#FBE3F3', title: '和陷阱死磕到底', comment: '这张地图的每个坑都认识你了，再试一次说不定就过了。' },
    { maxDeaths: 36,       emoji: '🎯', color: '#8E5BD8', bg: '#EFE6FF', title: '被陷阱重点关照', comment: '陷阱们好像商量好了专门等你，但你已经走到这里了。' },
    { maxDeaths: Infinity, emoji: '🌱', color: '#7A6BD6', bg: '#ECE8FF', title: '被陷阱拿捏的萌新', comment: '别灰心，至少你为陷阱事业做出了巨大贡献。' }
  ];
  const RATING_TIERS = RATING_RAW.map(function (r, i) {
    return {
      maxDeaths: r.maxDeaths, emoji: r.emoji, color: r.color, bg: r.bg,
      get title() { return tr('rating.' + i + '.title', r.title); },
      get comment() { return tr('rating.' + i + '.comment', r.comment); }
    };
  });
  function pctForDeaths(deaths) {
    const d = Math.max(0, Math.floor(deaths || 0));
    if (d === 0) return 100;
    return Math.max(5, Math.round(100 * Math.pow(0.94, d)));
  }
  function ratingIndexForDeaths(deaths) {
    const d = Math.max(0, Math.floor(deaths || 0));
    for (let i = 0; i < RATING_TIERS.length; i++) {
      if (d <= RATING_TIERS[i].maxDeaths) return i;
    }
    return RATING_TIERS.length - 1;
  }
  function ratingIndexForPct(pct) {
    const p = Math.max(0, Math.min(100, Math.floor(Number(pct) || 0)));
    if (p <= 0) return -1;
    for (let i = 0; i < RATING_TIERS.length; i++) {
      const m = RATING_TIERS[i].maxDeaths;
      const low = m === Infinity ? 5 : pctForDeaths(m);
      if (p >= low) return i;
    }
    return RATING_TIERS.length - 1;
  }
  function ratingForDeaths(deaths) {
    const d = Math.max(0, Math.floor(deaths || 0));
    const idx = ratingIndexForDeaths(d);
    const t = RATING_TIERS[idx];
    return { deaths: d, pct: pctForDeaths(d), tierIndex: idx, title: t.title, emoji: t.emoji, color: t.color, bg: t.bg, comment: t.comment };
  }
  function ratingTitleForPct(pct) {
    const idx = ratingIndexForPct(pct);
    if (idx < 0) return tr('rating.none', '刚来的冒险家');
    return RATING_TIERS[idx].title;
  }

  const BOT_RAW = [
    ['fox', 24, 6420, 100, '毛茸茸战神'],
    ['wolf', 19, 5180, 100, '芝士雪豹'],
    ['raccoon', 15, 4090, 94, '不信任任何人'],
    ['rabbit', 12, 3280, 94, '跳跳虎克'],
    ['redpanda', 9, 2510, 88, '奶盖小熊猫'],
    ['penguin', 7, 1980, 88, '气球企鹅'],
    ['sheep', 5, 1420, 83, '椰蓉小羊'],
    ['cat', 4, 1100, 78, '半熟猫猫'],
    ['koala', 3, 860, 73, '熬夜考拉'],
    ['deer', 2, 540, 69, '蘑菇小鹿'],
    ['dog', 1, 280, 60, '弹簧小狗'],
    ['wolf', 0, 60, 0, '摸鱼狼']
  ];
  const BOTS = BOT_RAW.map(function (r, i) {
    return {
      animal: r[0], clears: r[1], coins: r[2], bestPct: r[3],
      get name() { return tr('bot.' + i, r[4]); }
    };
  });

  const TIP_COUNT = 10;
  const TIPS = [
    '金币越紫，越有问题。', '旗子长腿？追就完事了。', '画面颠倒时，先深呼吸。', '礼物盒从不骗人……吧？',
    '平台塌之前，会先抖三下。', '别只盯着地面，头顶也有路。', '踩到假地面？下次直接跳过去。', '上方那条路，通常更安全一点点。',
    '别在同一个坑里摔两次——虽然很好玩。', '左右突然反了？那就反着按。'
  ];

  const DEATH_MESSAGES = {
    spike: '地面突然冒出尖刺，把你扎成了毛绒串！',
    fakeCoin: '那是假金币！有些金币碰不得。',
    collapse: '平台：我先撤了，你随意。',
    enemyJump: '敌人突然起跳，给你来了个头槌！',
    enemySwarm: '敌人一个接一个冒出来，把路堵得死死的！',
    fakeGround: '这块地面是假的，踩上去就塌了！',
    fall: '掉进坑里了……下次记得跳过去！',
    airBird: '空中突然掠过什么东西，正中脑门！',
    default: '又中招了！'
  };

  DTA.Config = {
    SCREEN_W, SCREEN_H, PX_PER_M, GROUND_Y, MID_Y, HIGH_Y, FONT,
    PHYS, STORAGE_KEY, COIN_VALUE, MAX_CLEARS_FOR_LENGTH,
    TIERS, LANE, ANIMALS, MACARON, HEAD_ACCS, NECK_ACCS, ENVS, TRAPS,
    RATING_TIERS, BOTS, TIPS, TIP_COUNT, DEATH_MESSAGES,
    tierForClears, levelLength, ratingForDeaths, pctForDeaths, ratingIndexForDeaths, ratingIndexForPct, ratingTitleForPct
  };
})(typeof window !== 'undefined' ? window : globalThis);
