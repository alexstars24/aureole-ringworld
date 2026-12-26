import type { Language } from '../game/controls.ts';

const ZH: Record<string, string> = {
  // Title & loading
  'Ringworld': '环世界',
  'Opening the field atlas…': '正在展开野外图册…',
  'Drawing the two shores…': '正在绘制双谷两岸…',
  'Lighting the valley…': '正在点亮双谷晨光…',
  'Explore': '开始探索',
  'Continue': '继续旅程',
  'New game': '新旅程',
  'Settings': '设置',

  // Pause & folio menus
  'Pause': '暂停',
  'Paused': '已暂停',
  'Map': '地图',
  'Journal': '任务',
  'Active': '进行中',
  'Completed': '已完成',
  'No field notes yet. Speak with Bellhaven folk to pick up errands and leads.': '尚无任务记录。与钟湾村居民交谈即可接取委托与线索。',
  'Resume': '继续',
  'Back': '返回',
  'Free flight': '自由飞行',
  'Exit flight here': '在此退出飞行',
  'Return to safe ground': '回到安全地面',
  'Save & quit': '保存并返回标题',
  'Start over…': '重新开始…',
  'Replace this save?': '要覆盖当前存档吗？',
  'Cancel': '取消',
  'Start new game': '开始新旅程',
  'Sound': '声音',
  'Reset sound': '重置音量',
  'Controls': '按键控制',
  'Restore defaults': '恢复默认',
  'Keyboard': '键盘',
  'Xbox': '手柄',
  'Reset keys': '重置按键',
  'Press a key…': '请按任意键…',

  // Preferences & sound labels
  'Language': '语言',
  'Camera view': '视角模式',
  'First person': '第一人称',
  'Third person': '第三人称',
  'Look speed': '镜头灵敏度',
  'Camera motion': '镜头动态',
  'Bearings & hints': '方位与提示',
  'Sound captions': '音效字幕',
  'On': '开',
  'Off': '关',
  'Master volume': '主音量',
  'Music': '音乐',
  'Footsteps': '脚步声',
  'Water': '水声',
  'Ambience': '环境音',
  'Wildlife': '动物声',
  'Residents': '居民声',
  'Effects': '交互音效',

  // Control bindings
  'Move': '移动',
  'Look': '视角',
  'Left stick': '左摇杆',
  'Right stick': '右摇杆',
  'Mouse': '鼠标',
  'Forward': '前进',
  'Back ': '后退',
  'Left': '向左',
  'Right': '向右',
  'Jump / climb / glide / rise': '跳跃 / 攀爬 / 滑翔 / 上浮',
  'Grapple / release': '发射 / 松开钩爪',
  'Reel in': '收短绳索',
  'Pay out / descend / dive': '放长绳索 / 下降 / 下潜',
  'Sprint / fast stroke': '冲刺 / 快速划水',
  'Walk / slow': '慢走 / 减速',
  'Interact / speak': '交互 / 对话',
  'Field glass': '望远镜',
  'Field atlas': '野外图册',
  'Toggle bearings': '切换方位指引',
  'Pause / settings': '暂停 / 设置',
  'Zoom in': '放大',
  'Zoom out': '缩小',
  'Switch camera view': '切换视角',

  // Atlas / map
  'Show pin': '查看标记',
  'Detail': '局部详图',
  'Whole ring': '全环总图',
  'Fly here': '飞往此处',
  'Pin centre': '标记中心',
  'Opposite shore': '对岸视图',
  'Centre': '回到当前位置',
  'Clear pin': '清除标记',
  'Field map': '野外地图',
  'Pin set': '已设标记',

  // HUD & actions
  'Reel': '收绳',
  'Pay out': '放绳',
  'Release': '松开',
  'Glide': '滑翔',
  'Dive': '下潜',
  'Rise': '上浮',
  'Let go': '松手',
  'Climb': '攀爬',
  'Next line': '继续',
  'Farewell': '告辞',
  'Greet': '打招呼',
  'Talk': '交谈',
  'Dismount': '下坐骑',
  'Wake up': '起床',
  'Stand up': '起身',
  'Leave skiff': '下船',
  'Lower bridge': '放下吊桥',
  'Raise bridge': '升起吊桥',
  'Cancel lift': '取消升降',
  'Read record': '阅读档案',
  'Read petition': '阅读请愿书',
  'Read ruling': '阅读批复',
  'Board skiff': '上船',
  'Take oars': '划船',
  'Ride Woolback': '骑乘毛背兽',
  'Scratch muzzle': '轻抚口鼻',
  'Wake resident': '唤醒居民',
  'Lie down': '躺下休息',
  'Sit down': '坐下',
  'Light lamp': '点灯',
  'Snuff lamp': '熄灯',
  'Pass shuttle': '推梭织布',
  'Draw water': '打水',
  'Sound crystal': '敲击晶柱',
  'Tap stem': '轻敲菌茎',
  'Stroke coat': '抚摸皮毛',
  'Open shutters': '打开百叶窗',
  'Close shutters': '关上百叶窗',
  'Inspect waterline': '勘测旧水位线',
  'Free green skiff': '拖出绿船',
  'Clear intake grate': '清理检修口',
  'Open copper tube': '打开铜管',

  // Toasts & sound captions
  'Local saves unavailable in this window': '当前窗口无法保存本地存档',
  'A heavy landing': '沉重着陆',
  'No anchor in reach': '射程内无锚点',
  'Find room to step down': '请找一处开阔地再下来',
  'The boards creak underfoot': '船板在脚下吱呀作响',
  'Waiting for the crossing to clear': '正在等待桥面清空',
  'A clear note travels down the vault': '清越回声顺着石窟传开',
  'Hollow notes answer among the trees': '林间传来空灵回响',
  'Wood rattles against the loom': '织布机发出清脆木响',
  'Rope creaks, then a splash': '井绳吱呀作响，水桶落入深井',
  'Reached the mark': '已抵达标记点',

  // Villages & regions
  'Bellhaven': '钟湾村',
  'Barleyford': '麦津村',
  'Cedarholt': '雪松村',
  'Highfold': '高牧村',
  'Crownbridge': '冠桥村',
  'Seven Wells': '七泉修院',
  'Stonequay': '石埠村',
  'Reedwick': '芦洲村',
  'Chalkwater Bay': '白垩湾',
  'The Cornlands': '麦田平原',
  'Cedar Vale': '雪松谷',
  'The High Downs': '高牧草甸',
  'Crown Gorge': '冠峡',
  'The Seven Falls': '七瀑之地',
  'The Long Lakes': '长湖区',
  'The Reed Isles': '芦苇诸岛',

  // Landmarks & sky islands
  'Court of the Keys': '双钥宫',
  'House of the Eight': '八村议事厅',
  'High Downs Oculus': '高原天眼岛',
  'Needlewater Cascade': '针水飞瀑',
  'Needlewater': '针水湖',
  'The White Nail': '白钉峰',
  'The Red Selvage': '红岩崖',
  'The Longwater': '长水河',
  'Alder Water': '赤杨泽',
  'The Timber Run': '运木道',
  'The Folds': '褶坡',
  'The Sisters': '双子冷湖',
  'Green Well': '绿泉',
  'Cinder Sound': '烬湾',
  'The Swallows': '陷坑',
  'The Stone Lanes': '石巷',
  'The Reed Shares': '芦田',
  'The Hook': '砂钩',
  'The Winnows': '盐簸三池',
  'Thread Lake': '线湖',
  'The Split': '双裂峡',
  'Sawwater': '锯水矿潭',
};

export function tr(lang: Language, text: string): string {
  if (lang !== 'zh') return text;
  return ZH[text] ?? text;
}

export function actionLabel(lang: Language, key: string, fallback: string): string {
  if (lang !== 'zh') return fallback;
  if (key === 'south') return '后退';
  return ZH[fallback] ?? fallback;
}

export function padText(lang: Language, text: string): string {
  if (lang !== 'zh') return text;
  return text.replace(/^D-pad /, '方向键 ');
}

export function formatPinSet(lang: Language, name: string): string {
  return `${tr(lang, 'Pin set')}  ·  ${tr(lang, name)}`;
}

export function bindingsAside(
  lang: Language,
  jump: string,
  grab: string,
  outKey: string,
  inKey: string,
  markKey: string,
  surveyKey: string,
): string {
  if (lang === 'zh') {
    return (
      `<aside>空中按 ${jump} 展开或收起滑翔翼。<br>` +
      `按 ${grab} 朝准星发射钩爪，落地后走远可自然放绳。<br>` +
      `地图：${outKey} / ${inKey} 缩放 · ${markKey} 标记 · ${surveyKey} 飞往此处</aside>`
    );
  }
  return (
    `<aside>Press ${jump} in the air to glide or fold.<br>` +
    `${grab} hooks straight ahead. Walk away to feed rope on foot.<br>` +
    `Map: ${outKey} / ${inKey} zoom · ${markKey} pin · ${surveyKey} fly here</aside>`
  );
}

export function applyTitleLang(lang: Language, hasSave: boolean): void {
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  document.title = tr(lang, 'Ringworld');
  const h1 = document.querySelector('#title h1');
  if (h1) h1.textContent = tr(lang, 'Ringworld');
  const begin = document.getElementById('begin');
  if (begin) begin.textContent = tr(lang, hasSave ? 'Continue' : 'Explore');
  const ng = document.getElementById('new-game');
  if (ng) ng.textContent = tr(lang, 'New game');
  const opt = document.getElementById('options');
  if (opt) opt.textContent = tr(lang, 'Settings');
}
