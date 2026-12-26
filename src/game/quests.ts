import type { Language } from './controls.ts';

export type QuestId = 'bh-gauge' | 'bh-skiff' | 'bh-lament' | 'bh-gravel' | 'bh-tide';
export type SpotId = 'bh-waterline' | 'bh-skiff-spot' | 'bh-grate' | 'bh-copper-tube';

export type QuestEntry = {
  id: QuestId;
  title: string;
  status: 'active' | 'done';
  summary: string;
  note?: string;
};

type Bilingual = { en: string; zh: string };

export const QUEST_IDS: readonly QuestId[] = [
  'bh-gauge',
  'bh-skiff',
  'bh-lament',
  'bh-gravel',
  'bh-tide',
];

export const QUEST_TITLES: Record<QuestId, Bilingual> = {
  'bh-gauge': {
    zh: '《量湾不量河，下水变木盆》',
    en: 'Measure Twice, Float Once',
  },
  'bh-skiff': {
    zh: '《船归船，桨归桨，熊孩子归我管》',
    en: 'Oars to the Quay, Kids to the Stocks',
  },
  'bh-lament': {
    zh: '《沉城无契，长歌有名》',
    en: 'Unwritten in Deed, Unbroken in Song',
  },
  'bh-gravel': {
    zh: '《沉渊之息》',
    en: 'Breath of the Deep Works',
  },
  'bh-tide': {
    zh: '《致潮退之后的测绘者》',
    en: 'To the Surveyor After the Tide',
  },
};

export const ELIN_LETTER: Bilingual = {
  zh: '“玛伦：如果你正站在这块岬角上读这张纸，说明那该死的安全锁终于开了，而我大概早就变成老黄历了。第一：我知道你低头看着钟湾、想着水底下那座椴树镇，嘴里肯定憋着什么‘沉没成本’的冷笑话。憋回去。第二：咱们当年在地图上留块地画的镇子没有消失，它只是搬到海边继续活着了。等你歇够了就往上游走吧——沿途每个村子我都留了点记号，别一个人傻傻重测一遍。——埃琳”',
  en: "\"Maren — If you're standing on this headland reading this, the blasted safety lock finally gave way and I'm long gone. First: I know you're looking down at Bellhaven, thinking about drowned Linden, and about to crack a joke about 'sinking funds.' Don't. Second: the town we left room for on our map didn't vanish—it just moved down to the sea and kept living. Head upriver when you're ready. I left marks along both valleys so you won't have to survey alone. — Elin\"",
};

export function getQuestStage(ink: string[], id: QuestId): string {
  const prefix = `q:${id}:`;
  for (let i = ink.length - 1; i >= 0; i--) {
    if (ink[i].startsWith(prefix)) return ink[i].slice(prefix.length);
  }
  return 'idle';
}

export function setQuestStage(ink: string[], id: QuestId, stage: string): boolean {
  const current = getQuestStage(ink, id);
  if (current === stage) return false;
  const prefix = `q:${id}:`;
  for (let i = ink.length - 1; i >= 0; i--) {
    if (ink[i].startsWith(prefix)) ink.splice(i, 1);
  }
  if (stage !== 'idle') ink.push(`${prefix}${stage}`);
  return true;
}

export function hasFlag(ink: string[], flag: string): boolean {
  return ink.includes(`f:${flag}`);
}

export function setFlag(ink: string[], flag: string): boolean {
  const tag = `f:${flag}`;
  if (ink.includes(tag)) return false;
  ink.push(tag);
  return true;
}

export function questToast(id: QuestId, kind: 'started' | 'updated' | 'done', lang: Language): string {
  const title = QUEST_TITLES[id][lang];
  if (lang === 'zh') {
    if (kind === 'started') return `新任务：${title}`;
    if (kind === 'done') return `任务完成：${title}`;
    return `任务更新：${title}`;
  }
  if (kind === 'started') return `New task: ${title}`;
  if (kind === 'done') return `Task complete: ${title}`;
  return `Task updated: ${title}`;
}

export function completeSpot(
  ink: string[],
  spot: SpotId,
  lang: Language,
): { changed: boolean; toast: string; duration?: number } {
  switch (spot) {
    case 'bh-waterline': {
      const stage = getQuestStage(ink, 'bh-gauge');
      if (stage === 'idle' || stage === 'active') {
        setQuestStage(ink, 'bh-gauge', 'measured');
        return {
          changed: true,
          toast:
            lang === 'zh'
              ? '量好了白垩崖第二道旧水位线——去找铁匠多夫给新水尺包铜头吧。'
              : 'Measured the second chalk waterline shelf — take the fresh rod to Dove the smith for brass caps.',
          duration: 6,
        };
      }
      return {
        changed: false,
        toast:
          lang === 'zh'
            ? '白垩崖第二道旧水位线的尺寸已经记妥了。'
            : 'Already measured the second chalk waterline shelf.',
        duration: 4,
      };
    }

    case 'bh-skiff-spot': {
      const stage = getQuestStage(ink, 'bh-skiff');
      if (stage === 'idle' || stage === 'active') {
        setQuestStage(ink, 'bh-skiff', 'freed');
        return {
          changed: true,
          toast:
            lang === 'zh'
              ? '把卡在礁石缝里的公用绿船和双桨都拉出来归位了——回码头向安娜报个信吧。'
              : 'Hauled the wedged green skiff free with both oars aboard — report back to Ana at the quay.',
          duration: 6,
        };
      }
      return {
        changed: false,
        toast:
          lang === 'zh'
            ? '浅礁处的公用绿船已经拖回码头了。'
            : 'The green skiff has already been hauled back to the quay.',
        duration: 4,
      };
    }

    case 'bh-grate': {
      const stage = getQuestStage(ink, 'bh-gravel');
      if (stage === 'idle' || stage === 'active') {
        setQuestStage(ink, 'bh-gravel', 'cleared');
        return {
          changed: true,
          toast:
            lang === 'zh'
              ? '挪开塌石、救出了缠满海藻的清理小机器；它朝你的徽章闪了三下绿光便潜回深处。回村告诉格雷大爷吧。'
              : 'Cleared the rockfall and freed the seaweed-draped cleaning crawler; it flashed three green pulses at your badge and dove deep. Tell old Grey.',
          duration: 7,
        };
      }
      return {
        changed: false,
        toast:
          lang === 'zh'
            ? '外湾检修口已经畅通，水底抽水声恢复了平稳。'
            : 'The outer-bay intake grate is clear and humming steadily again.',
        duration: 4,
      };
    }

    case 'bh-copper-tube': {
      const stage = getQuestStage(ink, 'bh-tide');
      if (stage === 'idle' || stage === 'active') {
        setQuestStage(ink, 'bh-tide', 'found');
        return {
          changed: true,
          toast: ELIN_LETTER[lang],
          duration: 14,
        };
      }
      return {
        changed: false,
        toast: ELIN_LETTER[lang],
        duration: 14,
      };
    }
  }
}

export function questEntries(ink: string[], lang: Language): QuestEntry[] {
  const entries: QuestEntry[] = [];

  for (const id of QUEST_IDS) {
    const stage = getQuestStage(ink, id);
    if (stage === 'idle') continue;
    const status: 'active' | 'done' = stage === 'done' ? 'done' : 'active';
    const title = QUEST_TITLES[id][lang];
    let summary = '';
    let note: string | undefined;

    if (id === 'bh-gauge') {
      if (stage === 'active') {
        summary =
          lang === 'zh'
            ? '卢的上游水尺泡烂了，去白垩崖下量一眼水面往上第二道旧水位线。'
            : "Lew's upriver gauge rotted through. Measure the second chalk waterline shelf below the cliff.";
      } else if (stage === 'measured') {
        summary =
          lang === 'zh'
            ? '已量好旧水位线，去找铁匠多夫给新木尺包上回炉铜头。'
            : 'Measured the old waterline. Visit Dove the smith to cap the fresh gauge rod in recycled brass.';
      } else if (stage === 'capped') {
        summary =
          lang === 'zh'
            ? '多夫已替新水尺包好铜头，带回码头交给卢师傅（别忘了转告他欠多夫两块特夫的脆皮面包）。'
            : 'Dove capped the gauge rod in brass. Bring it back to Lew at the quay (and mention the two crusty loaves).';
      } else {
        summary =
          lang === 'zh'
            ? '把包好铜头的新水尺交给了卢师傅，新船龙骨终于可以放心封板了。'
            : 'Delivered the brass-capped gauge rod to Lew so he can seal the new hull proper.';
      }
    } else if (id === 'bh-skiff') {
      if (stage === 'active') {
        const heardKids = hasFlag(ink, 'bh-skiff-sen') || hasFlag(ink, 'bh-skiff-tern');
        summary =
          lang === 'zh'
            ? heardKids
              ? '森和特恩偷划绿船去白垩岬角捡铁片，退潮把船卡在白岩浅礁里了。去岬角把船拉出来。'
              : '码头少了一条长前甲板的公用绿船。问问村里心虚的少年，或去白垩岬角岸边找找。'
            : heardKids
              ? 'Sen and Tern took the green skiff to the chalk headland for scrap iron and wedged her in the rocks. Haul her free.'
              : "A long-deck loan skiff vanished from Ana's quay. Ask around the harbour lads or search the chalk headland rocks.";
      } else if (stage === 'freed') {
        summary =
          lang === 'zh'
            ? '已把卡在岬角礁石里的公用绿船和双桨完整拉回，去码头找安娜交代吧。'
            : 'Freed the green skiff with both oars intact. Report back to Ana at the quay.';
      } else {
        const covered = hasFlag(ink, 'bh-skiff-cover');
        summary =
          lang === 'zh'
            ? covered
              ? '把绿船和双桨归还了安娜，并替森和特恩打了个圆场，说只是系绳松了。'
              : '把绿船归还了安娜，并如实交待了森和特恩——俩人明天起得连刷三天船底。'
            : covered
              ? 'Returned the green skiff to Ana and covered for Sen and Tern, blaming a slipped knot.'
              : 'Returned the green skiff to Ana and told the truth — Sen and Tern owe three days of hull scrubbing.';
      }
    } else if (id === 'bh-lament') {
      if (stage === 'active') {
        summary =
          lang === 'zh'
            ? '雷恩在找旧椴树镇养蜂人隔壁的第七户人家。去量布台向老戴尔打听旧泉阶的往事。'
            : 'Wren is searching for a forgotten seventh family next to the old Linden beekeeper. Ask old Dale about Old Spring Step.';
      } else if (stage === 'dale') {
        summary =
          lang === 'zh'
            ? '戴尔记得养蜂人隔壁确实住着一户，但忘了姓氏；搬家那晚是佩尔家帮着扛的蜂箱，去杂货铺问佩尔。'
            : "Dale remembers a family lodged beside the beekeeper, and Pell's folks carried her hives that night. Ask Pell.";
      } else if (stage === 'pell') {
        summary =
          lang === 'zh'
            ? '佩尔从顶层木盒里翻出了一块“旧泉阶七号”的旧木门牌，拿去请老记录员布伦辨认。'
            : "Pell had a wooden doorplate ('Old Spring Step, No. 7') tucked on his top shelf. Show it to Bren.";
      } else if (stage === 'bren') {
        summary =
          lang === 'zh'
            ? '布伦认出旧泉阶七号是布兰布尔（Bramble）家——搬家那晚她病倒被七泉修院先接走了。回去告诉雷恩。'
            : 'Bren identified No. 7 as the Bramble household — taken ill to Seven Wells on moving night. Tell Wren.';
      } else {
        const toldAshe = hasFlag(ink, 'bh-lament-ashe');
        summary =
          lang === 'zh'
            ? '把布兰布尔家的旧木门牌交给了雷恩，艾达奶奶的《港口挽歌》也终于把第七个姓氏唱了进去。'
            : "Returned the Bramble doorplate to Wren; Granny Ada's harbour lament now sings all seven names.";
        if (toldAshe) {
          note =
            lang === 'zh'
              ? '也顺路把布兰布尔家的消息告诉了绳索铺的阿什，他嘴硬说下回买绳子给打折。'
              : 'Looped Ashe in at the rope shop too — he grumbled and promised half off the next coil of rope.';
        }
      }
    } else if (id === 'bh-gravel') {
      if (stage === 'active') {
        const askedBram = hasFlag(ink, 'bh-gravel-bram');
        summary =
          lang === 'zh'
            ? askedBram
              ? '布拉姆亲眼看见外湾北侧白岩脚下的旧铁栅栏口冒热泡。划船去检修口查看究竟。'
              : '老渔夫格雷听出水底老机器抽气一顿一顿的，外湾银鱼也全散了。去问问布拉姆，或去外湾检修口看看。'
            : askedBram
              ? 'Bram saw warm bubbles off the north chalk shelf by an old iron intake grate. Row out and inspect it.'
              : 'Old Grey heard the deep works gulping uneven and the silver fish cleared out. Ask Bram or check the outer-bay grate.';
      } else if (stage === 'cleared') {
        summary =
          lang === 'zh'
            ? '挪开了卡住外湾检修口的塌石，救出了上古清理小机器。回村向格雷大爷报平安。'
            : 'Cleared the fallen stone from the outer-bay intake grate and freed the cleaning crawler. Report back to Grey.';
      } else {
        summary =
          lang === 'zh'
            ? '向格雷汇报了外湾检修口的情况，水底抽水声恢复平稳，银鱼群又回到了外湾。'
            : 'Reported the cleared intake grate to Grey; the deep works steadied and silver fish returned to the bay.';
      }
    } else if (id === 'bh-tide') {
      if (stage === 'active') {
        summary =
          lang === 'zh'
            ? '瓦尔在搬迁老账里发现埃琳曾亲手凿过护墙下的十字准星石，正指着白垩岬角背风侧的岩缝。去岬角找找。'
            : 'Val found in the old rolls that Elin carved the cross-stone by the sea wall, sighting toward a leeward cleft on the chalk headland.';
      } else if (stage === 'found') {
        summary =
          lang === 'zh'
            ? '在白垩岬角背风岩缝里找到了埃琳留下的密封铜管、白垩湾草图和一封写给玛伦的信。带份副本回去给瓦尔。'
            : "Found Elin's sealed copper tube, bay chart, and letter in the leeward headland cleft. Bring a copy back to Val.";
        note = ELIN_LETTER[lang];
      } else {
        summary =
          lang === 'zh'
            ? '把埃琳手绘白垩湾草图的副本交给了瓦尔装订进村簿，原件与信件留在了身边。'
            : "Left a clean copy of Elin's bay chart with Val for the village rolls and kept the original.";
        note = ELIN_LETTER[lang];
      }
    }

    entries.push({ id, title, status, summary, ...(note ? { note } : {}) });
  }

  return entries;
}
