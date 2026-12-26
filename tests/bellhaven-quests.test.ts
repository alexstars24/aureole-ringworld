import { describe, expect, it } from 'vitest';
import type { Language } from '../src/game/controls.ts';
import {
  ELIN_LETTER,
  completeSpot,
  getQuestStage,
  hasFlag,
  questEntries,
  setFlag,
  setQuestStage,
} from '../src/game/quests.ts';
import { StreetTalk, conversation, splitBeats } from '../src/ring/conversation.ts';
import type { Walker } from '../src/ring/townsfolk.ts';

function resident(slot: number): Walker {
  return {
    s: 1500,
    z: -580,
    height: 2,
    task: 'browse',
    pause: 5,
    wave: 0,
    sleep: 0,
    saying: 0,
    seed: 0.5,
    slot,
    v: { index: 0 },
    trip: { stop: 'browse' },
    homeLife: { index: slot },
  } as Walker;
}

function drainPages(talk: StreetTalk) {
  let guard = 0;
  while (talk.active?.pages?.length && guard++ < 12) talk.ask(0);
}

function choose(talk: StreetTalk, index: number) {
  drainPages(talk);
  talk.ask(index);
}

function chatWith(
  talk: StreetTalk,
  w: Walker,
  lang: Language,
  ink: string[],
  toasts: string[],
) {
  talk.end();
  talk.greet(w);
  talk.talk(w, false, lang, ink, (msg) => {
    if (msg) toasts.push(msg);
  });
  drainPages(talk);
}

describe('quests.ts state helpers', () => {
  it('stores and replaces quest stages and flags inside book.ink cleanly', () => {
    const ink: string[] = ['wing', 'mill'];
    expect(getQuestStage(ink, 'bh-gauge')).toBe('idle');
    expect(setQuestStage(ink, 'bh-gauge', 'idle')).toBe(false);

    expect(setQuestStage(ink, 'bh-gauge', 'active')).toBe(true);
    expect(setQuestStage(ink, 'bh-gauge', 'active')).toBe(false);
    expect(getQuestStage(ink, 'bh-gauge')).toBe('active');

    expect(setQuestStage(ink, 'bh-gauge', 'measured')).toBe(true);
    expect(getQuestStage(ink, 'bh-gauge')).toBe('measured');
    expect(ink.filter((t) => t.startsWith('q:bh-gauge:'))).toEqual(['q:bh-gauge:measured']);

    expect(hasFlag(ink, 'bh-skiff-cover')).toBe(false);
    expect(setFlag(ink, 'bh-skiff-cover')).toBe(true);
    expect(setFlag(ink, 'bh-skiff-cover')).toBe(false);
    expect(hasFlag(ink, 'bh-skiff-cover')).toBe(true);
    expect(ink).toContain('wing');
    expect(ink).toContain('mill');
  });
});

describe.each<Language>(['en', 'zh'])('Bellhaven 5 side quests (%s)', (lang) => {
  it('Q1 bh-gauge: Lew -> waterline spot -> Dove -> Lew 2-beat completion & post-quest loops', () => {
    const ink: string[] = [];
    const toasts: string[] = [];
    const talk = new StreetTalk();
    const lew = resident(1); // #2 Lew
    const neve = resident(3); // #4 Neve
    const dove = resident(4); // #5 Dove

    // Start quest at Lew
    chatWith(talk, lew, lang, ink, toasts);
    expect(getQuestStage(ink, 'bh-gauge')).toBe('idle');
    talk.ask(0);
    expect(getQuestStage(ink, 'bh-gauge')).toBe('active');
    expect(toasts.length).toBe(1);

    // Lew reminder while active
    chatWith(talk, lew, lang, ink, toasts);
    expect(talk.active!.topics.length).toBe(2); // reminder + second chat
    talk.ask(0);
    expect(talk.active!.line).toContain(lang === 'zh' ? '第二道' : 'Second shelf');

    // Inspect waterline spot
    const spot1 = completeSpot(ink, 'bh-waterline', lang);
    expect(spot1.changed).toBe(true);
    expect(getQuestStage(ink, 'bh-gauge')).toBe('measured');
    expect(completeSpot(ink, 'bh-waterline', lang).changed).toBe(false);

    // Dove caps the gauge in brass
    chatWith(talk, dove, lang, ink, toasts);
    talk.ask(0);
    expect(getQuestStage(ink, 'bh-gauge')).toBe('capped');

    // Lew 2-beat completion
    chatWith(talk, lew, lang, ink, toasts);
    choose(talk, 0);
    expect(getQuestStage(ink, 'bh-gauge')).toBe('done');
    expect(talk.active!.topics.length).toBe(1); // Beat 2 follow-up
    choose(talk, 0);
    expect(talk.active!.line).toContain(lang === 'zh' ? '试划' : 'test row');

    // Post-completion loop updates on Lew, Neve, Dove
    expect(conversation(lew, false, lang, 3, ink).line).toContain(lang === 'zh' ? '铜头' : 'brass-capped');
    expect(conversation(neve, false, lang, 3, ink).line).toContain(lang === 'zh' ? '耳根清静' : 'ears are grateful');
    expect(conversation(dove, false, lang, 3, ink).line).toContain(lang === 'zh' ? '热面包' : 'warm loaves');
  });

  it('Q1 out-of-order: measuring waterline before meeting Lew never downgrades stage', () => {
    const ink: string[] = [];
    const toasts: string[] = [];
    const talk = new StreetTalk();
    const lew = resident(1);

    expect(completeSpot(ink, 'bh-waterline', lang).changed).toBe(true);
    expect(getQuestStage(ink, 'bh-gauge')).toBe('measured');

    chatWith(talk, lew, lang, ink, toasts);
    talk.ask(1); // base first-meet reply
    expect(getQuestStage(ink, 'bh-gauge')).toBe('measured');
  });

  it('Q2 bh-skiff Branch A (cover for boys) & post-quest loops', () => {
    const ink: string[] = [];
    const toasts: string[] = [];
    const talk = new StreetTalk();
    const ana = resident(0); // #1 Ana
    const sen = resident(10); // #11 Sen
    const tern = resident(17); // #18 Tern

    // Start at Ana
    chatWith(talk, ana, lang, ink, toasts);
    talk.ask(0);
    expect(getQuestStage(ink, 'bh-skiff')).toBe('active');

    // Sen confession & Tern directions
    chatWith(talk, sen, lang, ink, toasts);
    talk.ask(0);
    expect(hasFlag(ink, 'bh-skiff-sen')).toBe(true);

    chatWith(talk, tern, lang, ink, toasts);
    talk.ask(0);
    expect(hasFlag(ink, 'bh-skiff-tern')).toBe(true);

    // Free the green skiff
    expect(completeSpot(ink, 'bh-skiff-spot', lang).changed).toBe(true);
    expect(getQuestStage(ink, 'bh-skiff')).toBe('freed');

    // Turn in to Ana -> Opening -> Branch A (cover, index 0)
    chatWith(talk, ana, lang, ink, toasts);
    choose(talk, 0);
    expect(talk.active!.topics.length).toBe(2); // Cover vs Truth
    choose(talk, 0);
    expect(talk.active!.topics.length).toBe(0); // Mutually exclusive
    expect(getQuestStage(ink, 'bh-skiff')).toBe('done');
    expect(hasFlag(ink, 'bh-skiff-cover')).toBe(true);
    expect(hasFlag(ink, 'bh-skiff-truth')).toBe(false);

    // Post-completion loops
    expect(conversation(ana, false, lang, 3, ink).line).toContain(lang === 'zh' ? '绿船全齐' : 'Every green skiff');
    expect(conversation(sen, false, lang, 2, ink).line).toContain(lang === 'zh' ? '公用绿船' : 'loan skiff');
    expect(conversation(sen, false, lang, 3, ink).line).toContain(lang === 'zh' ? '公用绿船' : 'loan skiff');
    expect(conversation(tern, false, lang, 2, ink).line).toContain(lang === 'zh' ? '绕远路' : 'detour');

    const entry = questEntries(ink, lang).find((e) => e.id === 'bh-skiff')!;
    expect(entry.status).toBe('done');
    expect(entry.summary).toContain(lang === 'zh' ? '圆场' : 'covered');
  });

  it('Q2 bh-skiff Branch B (tell the truth)', () => {
    const ink: string[] = [];
    const toasts: string[] = [];
    const talk = new StreetTalk();
    const ana = resident(0);

    chatWith(talk, ana, lang, ink, toasts);
    talk.ask(0);
    completeSpot(ink, 'bh-skiff-spot', lang);

    chatWith(talk, ana, lang, ink, toasts);
    choose(talk, 0);
    expect(talk.active!.topics.length).toBe(2);
    choose(talk, 1); // Branch B: truth
    expect(talk.active!.topics.length).toBe(0);
    expect(getQuestStage(ink, 'bh-skiff')).toBe('done');
    expect(hasFlag(ink, 'bh-skiff-truth')).toBe(true);
    expect(hasFlag(ink, 'bh-skiff-cover')).toBe(false);

    const entry = questEntries(ink, lang).find((e) => e.id === 'bh-skiff')!;
    expect(entry.summary).toContain(lang === 'zh' ? '刷三天' : 'three days');
  });

  it('Q3 bh-lament: Wren -> Dale -> Pell -> Bren -> Wren -> optional Ashe Easter egg & Ada loop', () => {
    const ink: string[] = [];
    const toasts: string[] = [];
    const talk = new StreetTalk();
    const wren = resident(23); // #24 Wren
    const dale = resident(13); // #14 Dale
    const pell = resident(14); // #15 Pell
    const bren = resident(25); // #26 Bren
    const ada = resident(2); // #3 Ada
    const ashe = resident(8); // #9 Ashe

    chatWith(talk, wren, lang, ink, toasts);
    talk.ask(0);
    expect(getQuestStage(ink, 'bh-lament')).toBe('active');

    chatWith(talk, dale, lang, ink, toasts);
    talk.ask(0);
    expect(getQuestStage(ink, 'bh-lament')).toBe('dale');

    chatWith(talk, pell, lang, ink, toasts);
    talk.ask(0);
    expect(getQuestStage(ink, 'bh-lament')).toBe('pell');

    chatWith(talk, bren, lang, ink, toasts);
    talk.ask(0);
    expect(getQuestStage(ink, 'bh-lament')).toBe('bren');

    chatWith(talk, wren, lang, ink, toasts);
    talk.ask(0);
    expect(getQuestStage(ink, 'bh-lament')).toBe('done');

    // Post-completion loops on Ada, Wren, Dale
    expect(conversation(ada, false, lang, 2, ink).line).toContain(lang === 'zh' ? '布兰布尔' : 'Bramble');
    expect(conversation(wren, false, lang, 2, ink).line).toContain(lang === 'zh' ? '旧门牌' : 'doorplate');
    expect(conversation(dale, false, lang, 3, ink).line).toContain(lang === 'zh' ? '道了谢' : 'thanked me');

    // Optional Ashe Easter egg
    chatWith(talk, ashe, lang, ink, toasts);
    expect(talk.active!.topics[0][0]).toContain(lang === 'zh' ? '布兰布尔' : 'Brambles');
    talk.ask(0);
    expect(hasFlag(ink, 'bh-lament-ashe')).toBe(true);
    expect(talk.active!.line).toContain(lang === 'zh' ? '打个折' : 'half off');

    // Ashe Easter egg does not repeat once heard
    chatWith(talk, ashe, lang, ink, toasts);
    expect(talk.active!.topics.every(([q]) => !q.includes(lang === 'zh' ? '布兰布尔' : 'Brambles'))).toBe(true);

    const entry = questEntries(ink, lang).find((e) => e.id === 'bh-lament')!;
    expect(entry.status).toBe('done');
    expect(entry.note).toBeTruthy();
  });

  it('Q4 bh-gravel: Grey -> Bram -> grate spot -> Grey 2-beat completion & post-quest loops', () => {
    const ink: string[] = [];
    const toasts: string[] = [];
    const talk = new StreetTalk();
    const grey = resident(9); // #10 Grey
    const bram = resident(19); // #20 Bram

    chatWith(talk, grey, lang, ink, toasts);
    talk.ask(0);
    expect(getQuestStage(ink, 'bh-gravel')).toBe('active');

    chatWith(talk, bram, lang, ink, toasts);
    talk.ask(0);
    expect(hasFlag(ink, 'bh-gravel-bram')).toBe(true);

    const spot = completeSpot(ink, 'bh-grate', lang);
    expect(spot.changed).toBe(true);
    expect(getQuestStage(ink, 'bh-gravel')).toBe('cleared');

    chatWith(talk, grey, lang, ink, toasts);
    choose(talk, 0);
    expect(getQuestStage(ink, 'bh-gravel')).toBe('done');
    expect(talk.active!.topics.length).toBe(1); // Beat 2
    choose(talk, 0);

    expect(conversation(grey, false, lang, 3, ink).line).toContain(lang === 'zh' ? '银鱼群' : 'silver fish');
    expect(conversation(bram, false, lang, 3, ink).line).toContain(lang === 'zh' ? '耳朵尖' : 'sharp ears');
  });

  it('Q5 bh-tide: Val -> copper tube (Elin letter) -> Val 2-beat completion & journal note', () => {
    const ink: string[] = [];
    const toasts: string[] = [];
    const talk = new StreetTalk();
    const val = resident(6); // #7 Val

    chatWith(talk, val, lang, ink, toasts);
    talk.ask(0);
    expect(getQuestStage(ink, 'bh-tide')).toBe('active');

    // Val reminder while active
    chatWith(talk, val, lang, ink, toasts);
    talk.ask(0);
    expect(talk.active!.line).toContain(lang === 'zh' ? '背风' : 'leeward');

    // Open Elin's copper tube
    const spot = completeSpot(ink, 'bh-copper-tube', lang);
    expect(spot.changed).toBe(true);
    expect(spot.toast).toBe(ELIN_LETTER[lang]);
    expect(spot.duration).toBeGreaterThanOrEqual(10);
    expect(getQuestStage(ink, 'bh-tide')).toBe('found');

    // Journal includes Elin's full letter
    const midEntry = questEntries(ink, lang).find((e) => e.id === 'bh-tide')!;
    expect(midEntry.status).toBe('active');
    expect(midEntry.note).toBe(ELIN_LETTER[lang]);

    // Turn in to Val (2-beat completion)
    chatWith(talk, val, lang, ink, toasts);
    choose(talk, 0);
    expect(getQuestStage(ink, 'bh-tide')).toBe('done');
    expect(talk.active!.topics.length).toBe(1);
    choose(talk, 0);
    drainPages(talk);
    expect(talk.active!.line).toContain(lang === 'zh' ? '测绘员' : 'surveyor');

    expect(conversation(val, false, lang, 3, ink).line).toContain(lang === 'zh' ? '埃琳' : 'Elin');
    const doneEntry = questEntries(ink, lang).find((e) => e.id === 'bh-tide')!;
    expect(doneEntry.status).toBe('done');
    expect(doneEntry.note).toBe(ELIN_LETTER[lang]);
  });

  it('walking away from a quest-giver on First Meet never soft-locks starting the quest', () => {
    const ink: string[] = [];
    const toasts: string[] = [];
    const talk = new StreetTalk();
    const wren = resident(23);

    // Visit 0 & 1 without answering
    chatWith(talk, wren, lang, ink, toasts);
    talk.end();
    chatWith(talk, wren, lang, ink, toasts);
    talk.end();
    expect(getQuestStage(ink, 'bh-lament')).toBe('idle');

    // Visit 2 still offers the starter topic
    chatWith(talk, wren, lang, ink, toasts);
    expect(talk.active!.topics.length).toBeGreaterThan(0);
    talk.ask(0);
    expect(getQuestStage(ink, 'bh-lament')).toBe('active');
  });

  it('questEntries returns empty when idle and lists all 5 quests accurately', () => {
    const ink: string[] = [];
    expect(questEntries(ink, lang)).toEqual([]);

    setQuestStage(ink, 'bh-gauge', 'active');
    setQuestStage(ink, 'bh-skiff', 'active');
    setQuestStage(ink, 'bh-lament', 'dale');
    setQuestStage(ink, 'bh-gravel', 'cleared');
    setQuestStage(ink, 'bh-tide', 'done');

    const entries = questEntries(ink, lang);
    expect(entries.map((e) => e.id)).toEqual([
      'bh-gauge',
      'bh-skiff',
      'bh-lament',
      'bh-gravel',
      'bh-tide',
    ]);
    expect(entries.filter((e) => e.status === 'active')).toHaveLength(4);
    expect(entries.filter((e) => e.status === 'done')).toHaveLength(1);
    for (const e of entries) {
      expect(e.title.length).toBeGreaterThan(0);
      expect(e.summary.length).toBeGreaterThan(0);
    }
  });

  it('splits long speeches into short 1-2 line beats and advances cleanly before choices', () => {
    const ink: string[] = [];
    const talk = new StreetTalk();
    const ana = resident(0);
    talk.greet(ana);
    talk.talk(ana, false, lang, ink);
    expect(talk.active!.pages!.length).toBeGreaterThan(0);
    const firstBeat = talk.active!.line;
    talk.ask(0); // advances to next beat without consuming topic
    expect(talk.active!.line).not.toBe(firstBeat);
    expect(talk.active!.topics.length).toBe(1);
    const beats = splitBeats(
      lang === 'zh'
        ? '耳朵真灵。晴天抬头看，天上那片发白的水下面就是老椴树镇。当年搬家仓促，冠桥村的地契漏写了六户人；可咱们钟湾人的《港口挽歌》，把那六个姓氏一字不落唱到了今天。'
        : 'Sharp ears you have got. Look straight up on a bright day—that pale water covers old Linden. The deed missed six families, so our harbour lament has sung their names ever since.',
      lang,
    );
    expect(beats.length).toBeGreaterThanOrEqual(2);
  });
});
