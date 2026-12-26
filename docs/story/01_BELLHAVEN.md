# Village 01: Bellhaven（钟湾村）— Complete NPC Roster & Dynamic Quest Script

> **Status**: **100% Approved** (29/29 base NPCs + 5/5 dynamic side quests).
> **Roster Source**: Exported directly from `world.bin` via `townsfolk.ts` & `residents.ts` (IDs `#1`–`#29`).
> **Dialogue Tiers**: Every NPC includes `1. First Meet`, `2. Second Chat` (safe for immediate re-click), and `3. Loop Barks` (2 short lived-in lines), followed by the dedicated **Dynamic Quest States** (`In-Progress` + `Completion` + `Post-Completion Changes`).

---

## Side Quest Overview & NPC Bindings

| # | Type | Chinese Title | English Title | Trigger & Key NPCs |
| :-: | :--- | :--- | :--- | :--- |
| ① | 日常 / 工务 | 《量湾不量河，下水变木盆》 | *Measure Twice, Float Once* | Trigger: `#2 Lew` · Assist: `#5 Dove` · Partner: `#4 Neve` |
| ② | 日常 / 人情 | 《船归船，桨归桨，熊孩子归我管》 | *Oars to the Quay, Kids to the Stocks* | Trigger: `#1 Ana` · Culprits: `#11 Sen`, `#18 Tern` |
| ③ | 严肃 / 历史 | 《沉城无契，长歌有名》 | *Unwritten in Deed, Unbroken in Song* | Client: `#24 Wren` · Singer: `#3 Ada` · Witnesses: `#14 Dale`, `#15 Pell`, `#26 Bren` · Easter Egg: `#9 Ashe` |
| ④ | 严肃 / 异象 | 《沉渊之息》 | *Breath of the Deep Works* | Trigger: `#10 Grey` · Witness: `#20 Bram` |
| ⑤ | 严肃 / 埃琳 | 《致潮退之后的测绘者》 | *To the Surveyor After the Tide* | Trigger: `#7 Val` · Letter: Elin (Chalk Headland) |

---

## Part I — Base Everyday Dialogues (`#1`–`#29`)

### `#1` Ana（安娜）
- **Appearance**: 暖沙褐长袍、脑后盘发带发饰、耳环｜深栗发、浅麦肤色、中等身高｜`porter` · 装订台 · `(1482, -571)`
- **Role**: 码头公用绿船看管人，嘴硬心热、眼神极毒。｜**支线②触发人**
- **1. First Meet**
  - **Ana**: “嗨，刚到钟湾？一路走过来风挺大的吧。——不好意思啊，我叫安娜，正搁这儿一遍遍数码头上的绿船呢，总觉得眼里空了一块。”
    - *EN*: "Hey there, just arrived in Bellhaven? Breezy walk down the shore, wasn't it? Sorry—I'm Ana, just counting the green skiffs at the steps again. Swear there's an empty gap staring right back at me."
  - **Maren**: “安娜你好！数来数去少了一条？有没有可能……它嫌码头太无聊，自己‘随波逐流’去散心了？”
    - *EN*: "Afternoon, Ana! Coming up one short? Any chance it got bored at the quay and just… drifted off to find itself?"
  - **Ana**: “哈哈，你这外乡人嘴倒挺贫！船要是能自己长出胳膊划去白垩岬角，我当场把这根系船木桩啃了。说正经的，昨天确实少了一条长前甲板的公用绿船——你要是顺岸边溜达撞见了，替我连船带人一起拎回来！”
    - *EN*: "Ha, cheeky traveller, aren't you? If a skiff grows arms and rows itself toward the chalk headland, I'll chew this bollard clean in half. Jokes aside, a long-deck loan boat really did vanish yesterday—if you spot her along the shore, haul both boat and culprit back here!"
- **2. Second Chat**
  - **Ana**: “咋，还有事啊？哦对——你要是自己借船，认准长前甲板的，千万别错坐了带三颗铜钉的客渡船。渡夫老头脾气可比我臭多了。”
    - *EN*: "Still need something? Oh—if you're taking a boat yourself, grab the long-deck one. Touch the ferry with the brass studs and the ferryman'll bite your head off."
  - **Maren**: “放心，惹不起老头，也惹不起你。”
    - *EN*: "Relax. I'm scared of the ferryman, and frankly a little scared of you too."
  - **Ana**: “少贫。往岬角那头多瞅两眼啊，十有八九是村里哪两个皮猴子干的。”
    - *EN*: "Oh, hush. Keep an eye out toward the headland—I'd bet my boots it was a couple of the harbour brats."
- **3. Loop Barks**
  - **A**: “这海风吹的，头发全糊脸上了。” / *EN*: "This sea breeze—hair's glued to my face."
  - **B**: “瞅见那条绿船喊我一嗓子啊。” / *EN*: "Holler if you spot that green skiff."

---

### `#2` Lew（卢）
- **Appearance**: 深砖红短装、布帽、皮革围裙、腰间皮囊 + 胸口折叠工具袋、下巴胡须｜深栗发、深棕肤色、偏矮｜`porter` · 制陶台 · `(1518, -587)`
- **Role**: 手艺极稳的矮个造船填缝匠，坚持海湾与上游浅滩双水尺。｜**支线①触发人**
- **1. First Meet**
  - **Lew**: “哎，脚底下慢点！沥青刚刷的，沾鞋上能陪你走半个环。生面孔啊，刚来钟湾？我叫卢，这码头补船的。”
    - *EN*: "Oi, watch your boots—fresh pitch! Get that on your soles and it'll hike half the ring with you. New face in Bellhaven, eh? Name's Lew, I caulk the hulls here."
  - **Maren**: “卢师傅好！看你对着这船板发愁呢——实在拿不准尺寸就先下水呗，大不了叫它‘浅尝辄止’号？”
    - *EN*: "Afternoon, Master Lew! You're staring awfully hard at that keel—if you're guessing the draught, why not launch her anyway and name her 'Shallow Ambition'?"
  - **Lew**: “哈哈哈，你这起名倒损！海湾里漂得再美，开去上游浅滩搁浅照样变木盆。偏偏我那根上游水尺前阵子泡烂了，不敢封板——你腿脚看着利索，顺路去白垩崖下帮我量一眼旧水位线呗？”
    - *EN*: "Ha, cheeky name! Pretty hull in the bay still turns into a washtub upriver. My upriver gauge rotted clean through last week, so I daren't seal the planks—got good legs on you, fancy checking the old chalk waterlines down the cliff for me?"
- **2. Second Chat**
  - **Lew**: “咋还不走，想看我刷沥青啊？——哦对了，去白垩崖下量水线别图省事踩最底下那级湿石头，滑得跟抹了鱼油似的，摔水里我可不捞你。”
    - *EN*: "Still hanging round to watch pitch dry? Oh—down by the chalk cliff, don't step on the lowest wet shelf. Slick as fish oil, and I'm not fishing you out."
  - **Maren**: “放心，我这人最擅长‘脚踏实地’。”
    - *EN*: "Don't worry, I'm very grounded."
  - **Lew**: “行了行了，你这冷笑话再讲下去，我锅里的沥青都要提前凉了。快去吧。”
    - *EN*: "Alright, alright—one more joke like that and my pitch pot'll freeze solid. Shoo."
- **3. Loop Barks**
  - **A**: “肚子饿了，特夫那炉面包烤好了没有啊？” / *EN*: "Stomach's growling—wonder if Tev's bread is out of the oven yet?"
  - **B**: “量着旧水位线了记得早点拿过来啊。” / *EN*: "Bring that waterline measure back soon as you've got it."

---

### `#3` Ada（艾达）
- **Appearance**: 梅子暗紫长袍、脑后盘发带发饰、耳环｜**银白发（长者）**、浅麦肤色、中等身高｜`porter` · 装订台 · `(1529, -572)`
- **Role**: 钟湾最老的码头女工，傍晚坐在石阶上哼唱《港口挽歌》。｜**支线③关键人物**
- **1. First Meet**
  - **Ada**: “哎呀，姑娘，快别站在风口吹着，坐这级石阶歇歇脚。我叫艾达，老了，搬不动重货，傍晚就爱在这儿看着天上的水，随口哼两句老调子。”
    - *EN*: "Oh, mind the harbour breeze, dear—come sit a moment on the warm step. I'm Ada. Too old for heavy crates now, so I sit here at dusk, watch the water up in the sky, and hum the old tunes."
  - **Maren**: “艾达奶奶好。您刚才哼的那段曲子，听着像在点谁家的名字？”
    - *EN*: "Good evening, Granny Ada. That tune you were humming—it sounded almost like you were calling a roll of names."
  - **Ada**: “耳朵真灵。晴天抬头看，天上那片发白的水下面就是老椴树镇。当年搬家仓促，冠桥村的地契漏写了六户人；可咱们钟湾人的《港口挽歌》，把那六个姓氏一字不落唱到了今天。你要是好奇，去街口找雷恩那丫头聊聊，她最近正满村子翻旧账呢。”
    - *EN*: "Sharp ears you've got. Look straight up on a bright day—that pale water in the sky covers old Linden. The deed on Crownbridge missed six families in the rush, so our harbour lament has sung their names ever since. If you're curious, ask young Wren up the lane—she's been turning half the village upside down looking into it."
- **2. Second Chat**
  - **Ada**: “陪我这老太婆多坐会儿也好，石阶晒了一下午，暖和着呢。对了，雷恩那丫头性子急，你见了她替我劝一句——老辈人的事慢慢问，别跟戴尔那老倔头吵起来。”
    - *EN*: "Stay and sit a bit if you like—the steps hold the sun nicely. Oh, and young Wren's got a short fuse; tell her from me not to snap at stubborn old Dale while she's digging up the past."
  - **Maren**: “放心吧艾达奶奶！他俩真要吵起来，我就坐旁边跟着您哼两句，准能让他们‘唱’不成反调。”
    - *EN*: "Leave it to me, Granny! If they start bickering, I'll hum along till they have to… change their tune."
  - **Ada**: “哈哈，你这丫头嘴真巧！可别把我的老调子哼跑偏喽。去转转吧，趁天色还亮。”
    - *EN*: "Haha, cheeky thing! Just don't sing my old lament flat. Go on and wander while there's still good light."
- **3. Loop Barks**
  - **A**: “雷恩、阿什、塔姆、芬恩、洛威、林恩……嗯，一个也没忘。” / *EN*: "Wren, Ash, Tam, Fenn, Lowe, Linn… mm, haven't dropped a name yet."
  - **B**: “太阳快落到白垩崖后头了，海风一下就凉了。” / *EN*: "Sun's dipping behind the chalk—breeze turns brisk fast."

---

### `#4` Neve（内夫）
- **Appearance**: 暖沙褐短装、布帽、皮革围裙、腰间皮囊 + 胸口折叠工具袋、下巴胡须｜深栗发、深棕肤色、中等身高｜`porter` · 制陶台 · `(1469, -588)`
- **Role**: 与 `#2 Lew` 共用半间码头工棚的搬运壮汉。｜支线①背景
- **1. First Meet**
  - **Neve**: “嘿，你好啊！稍微站上风头点，我这满身热沥青味儿，呛人得很。我叫内夫，跟前头那位矮个老卢合伙扛码头活儿的。”
    - *EN*: "Hey there! Better stand upwind of me—I reek of hot pitch today, makes your eyes water. Name's Neve, I share the quay shed with short old Lew up ahead."
  - **Maren**: “内夫你好！看来你俩真是‘如胶似漆’的好搭档啊。”
    - *EN*: "Afternoon, Neve! Sounds like you two really stick together."
  - **Neve**: “噗——这冷笑话比昨晚的海风还冻人！老卢那脾气跟凉透的沥青一样硬，真要跟他‘粘一块儿’我可受不了。不过说良心话，他量起船尺来比给亲闺女挑女婿还细，这码头没他真不行。”
    - *EN*: "Pfft—that pun's colder than last night's sea breeze! Lew's temper sets harder than cooled tar; I'd hate to be stuck to him for real. Fair's fair though, the man's fussier about hull beams than a father picking a son-in-law—quay'd sink without him."
- **2. Second Chat**
  - **Neve**: “咦，你不嫌呛啊，还敢凑这么近？顺嘴提醒你一句，我家门口晾着几只刚烧好的小陶罐，全是装沥青用的，可千万别当茶杯顺手端起来喝啊。”
    - *EN*: "Huh, fumes don't bother you? Fair warning—those little clay pots drying by my door are for hot pitch, not tea. Don't go taking a sip by mistake."
  - **Maren**: “放心，我喝东西讲究口感，沥青太‘黏嘴’了。”
    - *EN*: "Relax, I'm picky about drinks—pitch leaves a pretty sticky aftertaste."
  - **Neve**: “哈哈，又来！行了，你再讲下去我手里的罐子都要笑裂了，干活去喽。”
    - *EN*: "Ha, another one! Quit it before you crack my pots laughing. Back to work."
- **3. Loop Barks**
  - **A**: “搬完这趟陶罐，收工喝碗热鱼汤去。” / *EN*: "One more load of pots, then it's hot fish broth for me."
  - **B**: “老卢肯定又在念叨他那根烂掉的水尺了。” / *EN*: "Bet old Lew's still grumbling about that rotted gauge."

---

### `#5` Dove（多夫）
- **Appearance**: 深褐短装、无帽、皮革长围裙、右手持**锻铁锤**｜乌黑发、深棕肤色、中等身高｜`smith` · 带楼商铺 · `(1533, -616)`
- **Role**: 冷面幽默的钟湾铁匠，绝不浪费回炉金属。｜**支线①协助者**
- **1. First Meet**
  - **Dove**: “站远半步啊，火星子不长眼。你好，我是这儿的铁匠，叫多夫。——刚打完一批船钉，歇口气，有啥铁活儿要修？”
    - *EN*: "Half a step back—sparks don't watch where they land. Afternoon, I'm Dove, the smith here. Just finished a batch of boat nails. Need anything mended?"
  - **Maren**: “多夫师傅好！名字叫‘鸽子’……那找你订家伙事，你该不会‘放我鸽子’吧？”
    - *EN*: "Afternoon, Master Dove! A smith named Dove… wait, if I order a tool, you're not going to wing it, are you?"
  - **Dove**: “呵，冷得我炉火都差点灭了。放心，我打的船钉一颗不差——锅漏了顶多饿一顿，船漏了可是要掉水里的，我可不敢糊弄。”
    - *EN*: "Heh, joke that cold almost put my forge out. Relax, I don't cut corners on boat iron—a leaky pot ruins supper, a leaky hull ruins the cook."
- **2. Second Chat**
  - **Dove**: “还在炉子边烤着呢？对了，咱这儿的铁大多是早年旧船拆下来回炉的，精贵着呢。你在岸边要是捡着旧铆钉、碎铜片啥的，别随手扔了，拿来我能改出好东西。”
    - *EN*: "Still warming up by the hearth? Say, most of our iron is recycled from the old frames—too dear to waste. Find any scrap rivets or brass on the shore, bring 'em here instead of tossing 'em."
  - **Maren**: “好嘞，回头捡着好铁，我肯定‘趁热打铁’送过来。”
    - *EN*: "Deal—find any good scrap, I'll strike while it's hot."
  - **Dove**: “……你再这么讲下去，我真拿火钳把你请出门了。”
    - *EN*: "…One more like that and I'm escorting you out with the tongs."
- **3. Loop Barks**
  - **A**: “这炭火今天不太旺，还得拉两下风箱。” / *EN*: "Coal's sulking today—needs two more pulls on the bellows."
  - **B**: “胳膊酸死了，收工得好好泡盆热水。” / *EN*: "Arms are killing me—soaking 'em in hot water tonight."

---

### `#6` Jory（乔里）
- **Appearance**: 苔藓绿短装、布帽｜乌黑发、暖棕肤色、偏高｜`buyer` · 带楼商铺 · `(1467, -612)`
- **Role**: 腿长步子快的集市采买人，暗线轻铺垫上游放水迟缓。
- **1. First Meet**
  - **Jory**: “借过借过——哎哟，不好意思差点撞着你！新来的吧？我叫乔里，管广场这边采买的。今天货架空得比平时早，我正两头跑着盯船呢。”
    - *EN*: "Coming through—whoa, sorry, nearly clipped you! New in town? I'm Jory, I buy for the stalls on the green. Racks cleared out early today, so I'm running laps waiting on the next barge."
  - **Maren**: “乔里你好！跑这么急等粮船，要是空着手回去，岂不是‘颗粒无收’？”
    - *EN*: "Afternoon, Jory! Running that hard for flour—bet an empty rack really goes against your grain?"
  - **Jory**: “哈哈，可不是嘛！说真格的，这阵子上游放水老晚点，麦津村的面粉船一慢，我这儿货架就得晒太阳。再晚半个钟头，烤面包的都得来堵我门了。”
    - *EN*: "Ha, don't remind me! Seriously though, upriver releases have been late all week. When Barleyford's flour boat stalls, my boards sit empty—and the bakers start eyeing me like I'm the next loaf."
- **2. Second Chat**
  - **Jory**: “咋，你也等买东西啊？悄悄告诉你，广场两边货架轮着上货，别傻站在一头死等，多走两步准能捡着刚卸下来的新鲜货。”
    - *EN*: "Waiting on a delivery too? Quick tip—both sides of the green get stocked in turns. Don't stand glued to one rack; walk across and you'll catch the fresh bundles."
  - **Maren**: “谢啦！看来在钟湾买东西，腿长步子大才好‘步步领先’。”
    - *EN*: "Thanks! Sounds like shopping in Bellhaven is all about taking things in stride."
  - **Jory**: “那可不，我这两条长腿可不是白长的！行了不跟你贫了，我再去码头瞅一眼船影。”
    - *EN*: "You bet—didn't grow these long legs for nothing! Quit teasing, I'm off to check the quay again."
- **3. Loop Barks**
  - **A**: “今天这步数走得，鞋底都要冒烟了。” / *EN*: "Walked so many laps today my boots are smoking."
  - **B**: “刚才那筐干鱼怎么一眨眼就没了？” / *EN*: "Where'd that basket of dried fish go? I turned my back for ten seconds!"

---

### `#7` Val（瓦尔）
- **Appearance**: 赭黄长袍、浅色镶边高帽、腰间皮囊｜乌黑发、暖棕肤色、中等身高｜`host` · 装订台 · `(1418, -572)`
- **Role**: 钟湾旧搬迁名册与村簿保管人。｜**支线⑤触发人**
- **1. First Meet**
  - **Val**: “你好，请进请进，外头海风潮，别把纸角吹卷了。我叫瓦尔，帮村里看管旧名册的。——咦，你肩上那只帆布包……看着倒像老辈测绘员用的样式？”
    - *EN*: "Hello there—come on in out of the salt damp before the page corners curl. I'm Val, I keep the village rolls here. Wait… that canvas satchel of yours—looks just like the old surveyors' kit?"
  - **Maren**: “瓦尔你好，眼力真准。老东西结实，背惯了舍不得换。”
    - *EN*: "Good day, Val. Sharp eye—old gear holds up well, hard to part with."
  - **Val**: “巧了，我前阵子重订搬迁老账，翻到一位叫埃琳的女测绘员留的记录。村里人都以为最老那段护墙下刻着十字准星的石头是建造者留的，其实账上写得明明白白——那是她迁来钟湾后亲手凿的，方向正指着白垩岬角。你既然懂测绘，不妨顺路去瞅一眼。”
    - *EN*: "What a coincidence. I was rebinding the old removal roll and found a note by a surveyor named Elin. Everyone assumes that cross-marked stone under the sea wall is Builder work, but the roll says she carved it herself after the move—sighted straight toward the chalk headland. Since you know your bearings, might be worth a look."
- **2. Second Chat**
  - **Val**: “还有哪页想翻翻吗？哦对了，那块十字石藏在最老那段粗石护墙根底下，斜阳照过来时刻痕最清楚——顺着指向往岬角上头望，说不定能看见她当年选的观测点。”
    - *EN*: "Want to check another page? Oh—that cross-stone sits right at the foot of the oldest coarse sea wall. Shows clearest in low slanting light. Follow its sighting up the headland and you might spot her old lookout."
  - **Maren**: “谢啦瓦尔！顺便问一句，你整天把这些旧账本拆了又缝，这算不算……‘老账翻篇’？”
    - *EN*: "Thanks, Val! By the way, sewing all these old ledgers back together—does that make you literally… bound to the past?"
  - **Val**: “哈哈，翻篇可以，老账可不能忘！去吧，岬角那头碎石坡滑，风大的时候小心脚下。”
    - *EN*: "Ha—bound by linen thread, maybe, not nostalgia! Go on then, and watch your footing on the headland scree; wind gets fierce up there."
- **3. Loop Barks**
  - **A**: “窗台晒得真暖和，坐着都有点犯困。” / *EN*: "Window sill's nice and warm—almost making me sleepy."
  - **B**: “哎，又掉出一张夹页，刚才夹哪儿来着……” / *EN*: "Oh—another loose slip fell out. Now where did I tuck that…"

---

### `#8` Kestrel（凯斯特）
- **Appearance**: 深褐短装、布帽、皮革围裙、腰间皮囊 + 胸口折叠工具袋、下巴胡须｜乌黑发、暖棕肤色、中等身高｜`road` · 装订台 · `(1400, -573)`
- **Role**: 住瓦尔隔壁的航海日志装订匠，下手利落。
- **1. First Meet**
  - **Kestrel**: “哟，刚从瓦尔屋里出来？你好，我叫凯斯特，干装订的。正把几本泡了海雾的航海日志拆线晾干呢，这味儿有点冲，别介意。”
    - *EN*: "Hey—just coming out of Val's? Name's Kestrel, bookbinder. Unstitching a few salt-damp logbooks to air out; pardon the musty smell."
  - **Maren**: “凯斯特师傅好！海雾把航海日志泡烂了，这算不算……‘水’分太大？”
    - *EN*: "Afternoon, Kestrel! Sea fog soaking a ship's log—guess those captains have some pretty watered-down stories?"
  - **Kestrel**: “哈哈，可不是嘛，好多船长写日志本来就爱掺水！所以我装订一律留两指宽的页边——海边潮气重，三年线就烂，到时候把发霉的边裁掉重缝，照样能用。”
    - *EN*: "Ha, most captains pad their logs anyway! That's why I leave two fingers of wide margin—damp eats the thread in three years, so I just trim the rot and re-sew."
- **2. Second Chat**
  - **Kestrel**: “还在看我裁纸呢？其实我跟隔壁瓦尔手艺差不多，就是他爱惜旧纸像哄小孩，我下手狠点——能救的留，烂透的直接一刀切。”
    - *EN*: "Still watching me trim sheets? Val and I do the same trade, only he babies old paper like an infant. I'm blunt—save what holds, slice off the rot."
  - **Maren**: “怪不得，他叫‘妙手缝书’，你这叫‘一刀两断’。”
    - *EN*: "Makes sense—he's all about keeping things together, and you're more of a cut-and-dried fellow."
  - **Kestrel**: “哈哈，这个顺耳！行了，手头还压着三本渔船账呢，先忙了。”
    - *EN*: "Ha, I like that one! Alright, three fishing logs still waiting on my bench—back to it."
- **3. Loop Barks**
  - **A**: “这把裁纸刀有点钝了，回头得找多夫磨磨。” / *EN*: "Trimming knife's getting dull—need to drop it by Dove's."
  - **B**: “今天湿度还行，晾在窗台的纸总算不打卷了。” / *EN*: "Air's dry enough today—sheets on the sill finally stopped curling."

---

### `#9` Ashe（阿什）
- **Appearance**: 深褐长袍、浅色镶边高帽、腰间皮囊｜乌黑发、暖棕肤色、中等身高｜`road` · 带楼商铺 · `(1521, -544)`
- **Role**: 嘴硬心软的绳索铺主，六户同姓彩蛋人物。｜支线③彩蛋
- **1. First Meet**
  - **Ashe**: “哟，逛到我铺子门口啦？你好，我叫阿什，卖船绳的。——等我一下啊，这捆新进的麻绳不知被谁卷成了死疙瘩，正跟它较劲呢。”
    - *EN*: "Hey there, wandered up to my shop? Name's Ashe, I sell boat rope. Hang on a second—somebody coiled this fresh hemp into a dead knot and I'm wrestling with it."
  - **Maren**: “阿什老板好！看你理了半天绳结，这生意做得……真是‘千头万绪’啊。”
    - *EN*: "Afternoon, Ashe! Fighting a knot that big—sounds like you're pretty… tied up today."
  - **Ashe**: “呵，少拿我打趣，生意忙我高兴，绳子打结我真烦。要买麻绳就挑粗的，不买也别像巷口那帮人似的，一听我姓阿什就拉着我抹眼泪唱《港口挽歌》啊。”
    - *EN*: "Heh, don't start—busy I like, fouled rope I hate. Want hemp, grab the thick coil; just don't hear the name Ashe and start weeping the Harbour Lament at me like half the lane does."
- **2. Second Chat**
  - **Ashe**: “咋，还没挑好啊？……咳，其实我也不是真不在乎老辈的事。雷恩那丫头不是在查旧椴树镇那张面包单嘛？你要是真帮她翻出来了，顺路跟我念一声，我也好奇上面写着我家哪辈祖宗的名字。”
    - *EN*: "Still haven't picked a coil? …Look, it's not that I don't care about the old folks. Young Wren's hunting for that Linden bread list, right? If you turn it up, let me peek—curious which great-grandad's name is on it."
  - **Maren**: “明白，嘴硬心软。放心，查出眉目了肯定给你‘留个线头’。”
    - *EN*: "Got it—act tough, secretly curious. Don't worry, if I find a thread, I'll loop you in."
  - **Ashe**: “又来！行了行了，记住别跟别人说我打听过啊。”
    - *EN*: "There you go again! Alright, shoo—and keep it to yourself that I asked."
- **3. Loop Barks**
  - **A**: “大中午的，街上人都跑哪儿去了？” / *EN*: "Middle of the day and the lane's half empty—where'd everybody go?"
  - **B**: “谁把我的剪绳刀顺手放二楼去了？” / *EN*: "Who walked my rope knife upstairs again?"

---

### `#10` Grey（格雷）
- **Appearance**: 靛蓝短装、布帽｜**银白发（长者）**、暖棕肤色、偏高｜`road` · 装订台 · `(1455, -661)`
- **Role**: 耳朵极灵的退休高个老渔夫。｜**支线④触发人**
- **1. First Meet**
  - **Grey**: “嘿，你好啊，外乡姑娘。我叫格雷，打了半辈子鱼，现在老了，就在岸边晒晒太阳、听听水声。……不过这两天，这海湾安静得有点不对劲。”
    - *EN*: "Afternoon, traveller. Name's Grey—fished this bay half my life. Too old for heavy nets now, so I mostly sit by the shore and listen to the water. Only… the bay's been awfully quiet these past two days."
  - **Maren**: “格雷大爷好！水声安静点，不是正好适合钓鱼吗？”
    - *EN*: "Good day, old Grey! Quiet water sounds like good fishing weather to me."
  - **Grey**: “外行话！银鱼最精，哪儿水底有冷缝才聚哪儿。这礼拜外湾的银鱼全跑光了——你坐条小船趴船底听听，湖底下那台老机器抽气抽得一顿一顿的，像卡了鱼刺！村里小伙子说我耳背，可布拉姆昨晚拿望远镜也瞅见怪事了。”
    - *EN*: "Spoken like a landlubber! Silver fish only school over the cool seams, and they've cleared right out of the outer bay. Lay your ear against a boat hull—the old works under the gravel are gulping uneven, like they've swallowed a fishbone! Young folks say I'm going deaf, but Bram saw it through his glass last night too."
- **2. Second Chat**
  - **Grey**: “咋，还真上心了？你要是肯划船去外湾看一眼，往以前银鱼最爱聚的那片冷水面划——最近那块水居然微微发暖，岸边石头缝里还露着建造者留的旧检修口。”
    - *EN*: "Actually looking into it, are you? If you row out to the outer bay, head where the silver fish used to school—the water's weirdly warm there now, and there's an old Builder hatch poking out of the shore rocks."
  - **Maren**: “放心吧格雷大爷，连鱼都躲着走，我肯定划过去替你‘探探底’。”
    - *EN*: "Count on it, Grey. If even the fish cleared out, I'll row out and… get to the bottom of it."
  - **Grey**: “哈哈，探探底行，可别真沉到底下去了！那块水流抽得有点怪，划近了握紧桨。”
    - *EN*: "Ha—get to the bottom of it, sure, just don't sink to it! Pull gets odd near that spot, so keep a tight grip on your oars."
- **3. Loop Barks**
  - **A**: “膝盖又开始发酸了，准是要起海雾。” / *EN*: "Knee's aching again—harbour fog's coming in."
  - **B**: “唉，年纪大了，说句实话都没人信喽。” / *EN*: "Get a few grey hairs and nobody believes your ears anymore."

---

### `#11` Sen（森）
- **Appearance**: 深砖红短装、布帽｜乌黑发、浅麦肤色、偏高｜`road` · 装订台 · `(1437, -661)`
- **Role**: 嘴硬心虚的高个码头少年（未接支线②前不自爆）。｜**支线②涉事少年①**
- **1. First Meet (Base — Pre-Quest)**
  - **Sen**: “哎哟！吓我一跳——咳，你好你好！我叫森，就站这儿吹吹海风，啥也没干……真没干啥！”
    - *EN*: "Whoa! Gave me a fright—uh, hey there! Name's Sen. Just standing here enjoying the breeze, totally not doing anything… seriously, nothing!"
  - **Maren**: “森你好！站风口吹风还能吹出满脑门汗，身体挺虚啊？”
    - *EN*: "Hey, Sen! Working up a sweat just standing in a sea breeze—everything alright?"
  - **Sen**: “哪、哪虚了！我刚跑了两步而已！没事别老盯着我看，我吹我的风，你逛你的街啊！”
    - *EN*: "I'm fine! Just jogged up the steps, that's all! Quit staring—enjoy your walk!"
- **2. Second Chat (Base)**
  - **Sen**: “姐姐你怎么还站我边上啊？真没啥好看的——我发誓我今天乖得很，连码头都没靠近半步！”
    - *EN*: "Still standing next to me? Seriously nothing to see—I swear I've been good today, haven't gone within ten yards of the quay!"
  - **Maren**: “哦？我又没问你去没去码头。”
    - *EN*: "Oh? Funny, I didn't ask about the quay."
  - **Sen**: “呃……我就是随口一说！随口一说！”
    - *EN*: "Uh… just making conversation! Pure conversation!"
- **3. Loop Barks**
  - **A**: “安娜婶婶刚才往这边瞪了一眼没有？没有吧？” / *EN*: "Did Auntie Ana just glare over here? No, right?"
  - **B**: “早知道就不贪那两块破铁片了……” / *EN*: "Should've left those stupid scraps on the rocks…"

---

### `#12` Heath（希思）
- **Appearance**: 靛蓝长袍、脑后盘发带发饰、耳环｜深栗发、浅麦肤色、偏高｜`road` · 带楼商铺 · `(1479, -544)`
- **Role**: 爽朗高挑的干鱼海盐铺女老板。
- **1. First Meet**
  - **Heath**: “哟，欢迎欢迎，别光站门外闻味儿啊！我叫希思，这铺子卖干鱼和海盐的。今天玻璃墙那头倒灌的风大得邪乎，我刚挂出去的咸鱼都快自己起飞了。”
    - *EN*: "Hey there, step on in—don't just stand outside sniffing the breeze! I'm Heath, dried fish and sea salt. Draught off the glass is wild today; my salt fish are half a gust away from taking flight."
  - **Maren**: “希思老板好！咸鱼都要上天了，那您这铺子岂不是……‘咸鱼翻身’？”
    - *EN*: "Afternoon, Heath! Salt fish flying off the line—guess business is really… taking off?"
  - **Heath**: “哈哈哈，翻身我高兴，飞回海里游第二遍我可就赔本喽！走累了买包盐渍小鱼干路上嚼呗，管饱还抗饿。”
    - *EN*: "Haha, business taking off I'd love—my fish flying back to the bay for a second swim, not so much! Grab a pouch of salt-cured strips for the road, keeps your stomach quiet."
- **2. Second Chat**
  - **Heath**: “还没挑好呀？跟你说，别看这海盐粗，撒一撮进热汤里鲜得眉毛都能掉下来。就是别学上回那位外乡人，把盐袋子和白垩粉放一块儿搞混了。”
    - *EN*: "Still deciding? Tell you what, this sea salt looks coarse, but a pinch wakes up any stew. Just don't mix your salt pouch up with chalk dust like the last traveller did."
  - **Maren**: “放心吧希思老板，听您夸自家海盐夸得头头是道，还真挺‘盐’之有理的。”
    - *EN*: "Relax, Heath—though when a salt-seller praises her own salt that hard, shouldn't I take it with a grain of salt?"
  - **Heath**: “哎哟，这嘴皮子利索的！行了，赏你一条小鱼干尝尝鲜，不好吃不要钱。”
    - *EN*: "Oh, very clever—take a whole pinch if you like! Here, try a dried strip on the house."
- **3. Loop Barks**
  - **A**: “这风向一转，门帘又拍得啪啪响。” / *EN*: "Wind shifted—door curtain's slapping again."
  - **B**: “下午得把盐筐往里搬搬，省得受潮结块。” / *EN*: "Better haul the salt baskets inside before they cake up."

---

### `#13` Vera（维拉）
- **Appearance**: 苔藓绿短装、布帽、皮革围裙、腰间皮囊 + 胸口折叠工具袋、下巴胡须｜深栗发、深棕肤色、中等身高｜`road` · 制陶台 · `(1390, -638)`
- **Role**: 专烧厚壁储水大陶瓮的蓄须陶匠。
- **1. First Meet**
  - **Vera**: “哎，小心脚边那排泥坯啊，刚晒半干，碰一下就塌！你好，我叫维拉，烧水瓮的。”
    - *EN*: "Whoa, mind those half-dry pots by your feet—one bump and they're flat! Name's Vera, I throw water crocks."
  - **Maren**: “维拉师傅好！看您对着泥巴转了一上午，真够‘陶’醉的。”
    - *EN*: "Afternoon, Vera! Spinning clay all morning—sounds like a job that really keeps your head spinning."
  - **Vera**: “陶醉啥呀，腰都快坐僵了！不过咱钟湾人过日子都讲究家里囤两口大水瓮，上游放水不准的时候心里不慌。你要买吗？挑敲着脆的，闷声的别拿。”
    - *EN*: "Spinning's one word for it—my lower back's stiff as a plank! Still, folks round here like two big crocks in the corner for dry weeks. Want one? Pick a crisp ring, leave the dull ones."
- **2. Second Chat**
  - **Vera**: “还没看够转泥巴啊？刚才我闭着眼修瓮口你看见没——可不是装神弄鬼，真就是靠大拇指摸哪块沉，比瞪眼瞅准多了。”
    - *EN*: "Still watching me throw clay? Saw me shut my eyes on that rim, didn't you? Not showing off—my thumb just finds the thick lump faster than my eyes do."
  - **Maren**: “那您闭着眼的时候，我偷偷顺走一只小罐子您也发现不了喽？”
    - *EN*: "So if I swipe a little jug while your eyes are shut, you'd never know?"
  - **Vera**: “你试试！我耳朵可没闭着，咱这院子碎瓦片一踩就嘎吱响。”
    - *EN*: "Try it! My ears aren't shut, and this yard's full of crunchy potsherds."
- **3. Loop Barks**
  - **A**: “嗓子干死了，刚倒的水搁哪儿了？” / *EN*: "Throat's dry—where'd I set my cup?"
  - **B**: “指甲缝里的泥洗三天都洗不干净。” / *EN*: "Clay under my nails—won't come clean for three days."

---

### `#14` Dale（戴尔）
- **Appearance**: 靛蓝短装、无帽、背后披风 + 胸扣、左侧腰间皮囊、下巴胡须｜**银白发（长者）**、暖棕肤色、中等身高｜`road` · 量布台 · `(1549, -573)`
- **Role**: 嘴硬倔强的银发老量布匠。｜**支线③证人①**
- **1. First Meet**
  - **Dale**: “嘿，进门轻点脚，别把风带进屋，我刚压平的布角又卷起来了！生面孔啊，我叫戴尔，量布的。”
    - *EN*: "Hey, easy on the door—you're letting the draught in, and this cloth's curling up again! New face, eh? Name's Dale, I measure cloth."
  - **Maren**: “戴尔大爷好！这布角老爱翘着，看来挺‘布’听话的呀。”
    - *EN*: "Afternoon, old Dale! Cloth won't lie flat? Sounds like it's being pretty… un-ruly."
  - **Dale**: “哼，小丫头嘴倒贫！艾达是不是又在背后说我脾气倔了？布不铺平量出来就短半寸，回头买主来扯皮，我能不较真吗！”
    - *EN*: "Hmph, cheeky lass! Did Ada tell you I'm a stubborn old mule again? Measure cloth while it's curled and it comes up half an inch short—you think the buyer's gonna let that slide?"
- **2. Second Chat (Base — Pre-Quest)**
  - **Dale**: “还没走啊？要买布就挑架子边那匹粗麻，结实耐造；要是只想看我量布，站远半步别挡着窗台的光。”
    - *EN*: "Still here? If you want cloth, pick the coarse linen by the rack—wears like iron. If you're just watching me measure, half a step back out of my window light."
  - **Maren**: “行行行，不挡您光，我这就站边上欣赏。”
    - *EN*: "Fair enough—wouldn't want to cast a shadow on a master at work."
  - **Dale**: “哼，油嘴滑舌。”
    - *EN*: "Hmph. Smooth talker."
- **3. Loop Barks**
  - **A**: “这老花眼越来越不中用了，尺子刻痕快看不清喽。” / *EN*: "Old eyes aren't what they were—can barely read the notches on this rod."
  - **B**: “雷恩那丫头性子太急，跟她奶奶当年一模一样。” / *EN*: "Young Wren's way too impatient—just like her gran used to be."

---

### `#15` Pell（佩尔）
- **Appearance**: 深砖红长袍、浅色镶边高帽、腰间皮囊｜**银白发（长者）**、浅麦肤色、偏矮｜`road` · 带楼商铺 · `(1467, -546)`
- **Role**: 矮个热心的干货铺老掌柜。｜**支线③证人②**
- **1. First Meet**
  - **Pell**: “哎哟，来客人啦！请进请进，别笑话我踮着脚够货架——我叫佩尔，开杂货铺的。刚才想拿顶上那罐干豆子，差半寸够不着。”
    - *EN*: "Oh, a customer! Come on in—don't laugh at me standing on tiptoe. I'm Pell, dry goods. Tried to reach that jar of dried beans on the top shelf and came up half an inch short."
  - **Maren**: “佩尔大爷好！我来帮您够——看来在您这铺子里买东西，还得先‘高看一眼’啊。”
    - *EN*: "Afternoon, old Pell! Let me grab that for you—guess shopping here means setting your sights pretty high."
  - **Pell**: “哈哈，可不是嘛！老了缩个头，年轻那会儿我蹦一下还能摸着架子边呢。谢啦姑娘，要带点干豆子、干果路上嚼不？”
    - *EN*: "Ha, you said it! Shrinking with age—used to be I could jump and tap that ledge. Thanks, lass. Need any dried beans or fruit for the road?"
- **2. Second Chat (Base — Pre-Quest)**
  - **Pell**: “还在看呀？悄悄跟你说，靠门那筐咸杏干是昨晚刚晒好的，比架子上那批甜，买一包路上嚼最解闷。”
    - *EN*: "Still looking round? Between us, that basket of salted apricots by the door came off the racks last night—sweeter than the shelf ones. Good chewing for the road."
  - **Maren**: “哇，谢谢佩尔大爷指路，我就爱听这种内部消息。”
    - *EN*: "Ooh, appreciate the insider tip, old Pell."
  - **Pell**: “哈哈，谁让你刚才帮我够着豆子罐呢！回头有空常来坐。”
    - *EN*: "Ha, only fair after you reached my bean jar! Drop by anytime."
- **3. Loop Barks**
  - **A**: “回头得让木匠把顶层货架往下挪两寸。” / *EN*: "Need to get a carpenter to drop that top shelf two inches."
  - **B**: “哎，刚才那袋干梅子放哪儿来着……” / *EN*: "Now where did I tuck that bag of dried plums…"

---

### `#16` Eben（埃本）
- **Appearance**: 深褐短装、布帽、皮革围裙、腰间皮囊 + 胸口折叠工具袋、下巴胡须｜乌黑发、浅麦肤色、偏矮｜`road` · 制陶台 · `(1566, -571)`
- **Role**: 专做窄嘴防风小油灯盏的细心矮个陶匠。
- **1. First Meet**
  - **Eben**: “你好呀！进来坐，门顺手掩一下就行——我叫埃本，做防风油灯盏的。刚把灯嘴收窄了两分，正拿火苗试风呢。”
    - *EN*: "Hey there! Come on in, just pull the latch behind you—I'm Eben, I make windproof oil lamps. Pinched this spout in two lines and I'm testing the flame."
  - **Maren**: “埃本师傅好！把灯嘴收窄挡海风，这主意真是……‘眼前一亮’啊。”
    - *EN*: "Afternoon, Eben! Pinching the spout against harbour gales—now that's a… bright idea."
  - **Eben**: “哈哈，可不是嘛！海边风大，宽嘴灯盏点着就是给风吹着玩的。火苗缩在窄嘴里头，风再急也吹不灭。”
    - *EN*: "Ha, I like to think so! Wide spouts by the bay are just fancy toys for the wind. Tuck the flame in a narrow lip and it holds steady all night."
- **2. Second Chat**
  - **Eben**: “还在看灯盏呢？咱钟湾人晚上在屋里都不爱烧大炉火，太费柴。架子上放一盏小油灯，够找水杯喝口水就成。”
    - *EN*: "Still eyeing the lamps? Folks here don't keep the hearth roaring all night—wastes firewood. One little lamp on the shelf is plenty to find your cup."
  - **Maren**: “挺省事的，也不怕半夜起夜踢到板凳。”
    - *EN*: "Practical—and saves your toes from the stools at midnight."
  - **Eben**: “嘿，摸黑踢过两次板凳，你就知道一盏稳当小灯有多值钱喽！”
    - *EN*: "Heh, stub your toe twice in the dark and you'll gladly pay double for a steady wick!"
- **3. Loop Barks**
  - **A**: “外头风声停了？难得清静会儿。” / *EN*: "Wind finally died down? Nice to get some quiet."
  - **B**: “手指头沾了灯油滑溜溜的，拧不开瓶盖了。” / *EN*: "Lamp oil on my fingers—can't twist this jar open."

---

### `#17` Sel（塞尔）
- **Appearance**: 亚麻米灰短装、无帽、背后披风 + 胸扣、左侧腰间皮囊、下巴胡须｜乌黑发、深棕肤色、中等身高｜`road` · 量布台 · `(1576, -589)`
- **Role**: 晴天在石阶上铺大帆裁剪的帆布匠。
- **1. First Meet**
  - **Sel**: “哎哎哎，脚下留情！你好啊——差点让你一脚把我的压布石头踢飞。我叫塞尔，裁帆布的，屋里铺不开，只能趁晴天借石阶用用。”
    - *EN*: "Whoa, whoa—watch those boots! Afternoon—you nearly kicked my sail-weights into the bay. I'm Sel, sailmaker. Too cramped indoors, so I borrow the stone steps on dry days."
  - **Maren**: “塞尔师傅好！幸好我刹车及时，不然踩坏您的帆，咱俩今天可就不太‘一帆风顺’了。”
    - *EN*: "Afternoon, Sel! Glad I braked in time—would've hated to take the wind right out of your sails."
  - **Sel**: “哈哈，嘴还挺会绕！说真的，主帆折边要是裁歪一指，顺风船都能直接拐进人家厨房里去，马虎不得。”
    - *EN*: "Ha, quick tongue on you! Seriously though, cut a mainsail hem one finger off and a following wind'll park the boat straight in somebody's kitchen."
- **2. Second Chat**
  - **Sel**: “还蹲边上看呢？别说，裁完帆剩下的厚边角料可结实了，拿来补你那只旧帆布包正合适——要不回头我给你留两块？”
    - *EN*: "Still crouching by the cloth? Tell you what, the heavy offcuts from this sail would patch that old satchel of yours nicely—want me to save you a couple scraps?"
  - **Maren**: “真的呀？那敢情好，厚帆布最抗造，我可记账上了！”
    - *EN*: "Really? Yes please—heavy sailcloth outlasts everything. Holding you to that!"
  - **Sel**: “放心，跑不了，过两天顺路来拿就行！”
    - *EN*: "Count on it—swing by in a couple days!"
- **3. Loop Barks**
  - **A**: “这阵风别吹过来啊，刚压平的帆角又要翻了。” / *EN*: "Easy, breeze—don't flip this corner again."
  - **B**: “大剪刀夹得虎口生疼，歇两分钟再剪。” / *EN*: "Shears are chewing up my thumb—two-minute breather."

---

### `#18` Tern（特恩）
- **Appearance**: 赭黄短装、布帽｜暖棕发、深棕肤色、中等身高｜`road` · 带楼商铺 · `(1533, -544)`
- **Role**: `#11 Sen` 的胆小死党（未接支线②前只露心虚破绽）。｜**支线②涉事少年②**
- **1. First Meet (Base — Pre-Quest)**
  - **Tern**: “啊！谁——哦，不认识的姐姐，你好你好！我叫特恩，我就……我就站巷口看看今天海湾里浪大不大，真没别的事！”
    - *EN*: "Ack! Who's—oh, hey, didn't know you! I'm Tern. Just, uh… checking how high the chop is in the bay today. Totally nothing else!"
  - **Maren**: “特恩你好！看你缩在巷口不敢露头，这可不太像爱‘冲浪’的年轻人啊。”
    - *EN*: "Hey, Tern! Hiding round a corner like that—thought a lad named Tern wouldn't be scared to… take a turn by the water?"
  - **Tern**: “别提水了，我现在听见拍岸声腿肚子都发软！……咳，没啥没啥，就是昨天吹风有点着凉，你别老往码头那边瞅啊，真没啥好看的！”
    - *EN*: "Please don't mention the water—even hearing the tide slap the steps makes my knees go weak! Uh… I mean, caught a chill yesterday, that's all! Nothing to see down at the quay!"
- **2. Second Chat (Base)**
  - **Tern**: “姐姐你怎么还在这儿啊……提醒你一句，回头要是碰见一个穿深砖红衣服、个子高高、特爱吹牛的家伙，千万别信他说什么‘岬角那边有好东西’，他十句话里九句半不靠谱！”
    - *EN*: "Still here? Look, word of advice—if you run into a tall loudmouth in a brick-red tunic bragging about 'good stuff on the headland,' don't believe a word. Nine times out of ten he's trouble!"
  - **Maren**: “哈哈，听起来你像是刚吃过他的亏？”
    - *EN*: "Ha, sounds like you learned that the hard way?"
  - **Tern**: “呃——我可啥也没说啊！我、我得喝口热水压压惊去了！”
    - *EN*: "Uh—I didn't say anything! I'm, uh, going to get some warm water!"
- **3. Loop Barks**
  - **A**: “早知道昨天就装肚子疼不跟他出门了……” / *EN*: "Should've faked a stomachache yesterday and stayed home…"
  - **B**: “安娜婶婶嗓门怎么那么大，隔两条巷子都听得见。” / *EN*: "How does Auntie Ana's voice carry two whole lanes over?"

---

### `#19` Matt（马特）
- **Appearance**: 深褐短装、无帽、背后披风 + 胸扣、左侧腰间皮囊、下巴胡须｜乌黑发、暖棕肤色、中等身高｜`road` · 量布台 · `(1585, -573)`
- **Role**: 天天被双谷水库历法绕晕的麻布中间商。
- **1. First Meet**
  - **Matt**: “你好你好！不好意思啊，刚对着两张发货单算糊涂了，脑门直嗡嗡。我叫马特，替上游商队验麻布的。”
    - *EN*: "Hey there! Pardon the blank stare—I've been staring at two shipping slips till my head's buzzing. Name's Matt, I broker linen for the upriver carts."
  - **Maren**: “马特师傅好！算麻布账算到头晕，这可真是……‘一团乱麻’啊。”
    - *EN*: "Afternoon, Matt! Losing your head over linen slips—sounds like you're getting all… spun up."
  - **Matt**: “哈哈，可不是一团乱麻！跨谷公文全按天上水库那边定日子——我昨天按咱们海边日头付的定金，单子上居然写着明天才发货，搞得像我在给明天的自己还债似的！”
    - *EN*: "Ha, you don't know the half of it! Cross-valley bills are all dated at the reservoir. I paid my deposit yesterday by harbour light, and the slip says it ships tomorrow—feels like I'm settling debts with my future self!"
- **2. Second Chat**
  - **Matt**: “还在看我算账呢？外乡人刚来双谷最容易栽在日子上——牧民按山坡日落算一天，磨坊按放水算一天，咱跑商的夹在中间，每天光对日历就得掉三根头发。”
    - *EN*: "Still watching me wrestle these dates? Newcomers always trip over the clocks here—herders end the day at dusk, millers at the sluice gate, and us traders lose three hairs a day just lining up the calendar."
  - **Maren**: “那你头发看着还挺茂密的嘛，看来算得挺顺手。”
    - *EN*: "Still got a full head of hair, though—must be doing alright."
  - **Matt**: “嘿，那全靠我每天晚饭前准时合上账本保命！不说了，再核一遍单子，回头又该对不上了。”
    - *EN*: "Heh, only because I slam the ledger shut before supper! Back to the slips before I lose my place."
- **3. Loop Barks**
  - **A**: “水库今天算初六，咱海边算初五……算了，先吃饭。” / *EN*: "Sixth at the reservoir, fifth at the bay… forget it, time for lunch."
  - **B**: “这支炭笔又断尖了。” / *EN*: "Charcoal stick snapped again."

---

### `#20` Bram（布拉姆）
- **Appearance**: 赭黄短装、无帽、背后披风 + 胸扣、左侧腰间皮囊、下巴胡须｜**银白发（长者）**、暖棕肤色、偏高｜`road` · 量布台 · `(1545, -697)`
- **Role**: 爱拿望远镜看海湾的退休高个老水手。｜**支线④目击证人**
- **1. First Meet**
  - **Bram**: “哟，新面孔！你好啊，我叫布拉姆。以前跑船的，现在退下来闲得发慌，没事就爱拿单筒望远镜瞅瞅外湾和白垩岬角。”
    - *EN*: "Hey there, new face! Name's Bram—used to sail the bay. Retired now with too much time on my hands, so I mostly spy on the outer water and the chalk headland through my glass."
  - **Maren**: “布拉姆大爷好！天天拿望远镜盯着海湾看，您这眼光可真够‘长远’的。”
    - *EN*: "Afternoon, old Bram! Watching the whole bay through a field glass—sounds like you've got a pretty… far-sighted hobby."
  - **Bram**: “哈哈，可不是嘛！老了腿脚慢，眼神可还没退步。从这儿拿镜子往岬角那头望，连谁家船底挂了海草都看得明明白白。”
    - *EN*: "Ha, damn right! Legs slowed down, eyes haven't. Through this glass I can spot weed trailing off a keel clear across the bay."
- **2. Second Chat (Base — Pre-Quest)**
  - **Bram**: “你也爱看远处啊？这镜片最怕海雾沾盐霜，每晚睡前都得拿软布擦两遍——要是镜片花了，瞅着水面啥都像糊了一层米汤。”
    - *EN*: "Fancy a look yourself? Only nuisance is salt haze on the lens—gotta wipe it down with soft cloth every night, or the whole bay looks like warm milk."
  - **Maren**: “擦这么勤，难怪您看啥都‘一清二楚’。”
    - *EN*: "Polishing it that often, guess you keep everything crystal clear."
  - **Bram**: “嘿，必须的！村里小伙子老嫌我爱操心，等哪天外湾真出点啥动静，还得靠我这副老镜片呢。”
    - *EN*: "Heh, you bet! Young folks say I'm nosy, but the day something odd stirs in the outer bay, they'll be glad I kept watching."
- **3. Loop Barks**
  - **A**: “今天海面反光太刺眼，瞅两眼就流泪。” / *EN*: "Glare off the bay's too bright today—makes my eyes water."
  - **B**: “老格雷那老伙计今天怎么还没出来晒太阳？” / *EN*: "Wonder why old Grey hasn't come out to sit in the sun yet."

---

### `#21` Oak（奥克）
- **Appearance**: 亚麻米灰长袍、脑后盘发带发饰、耳环｜暖棕发、暖棕肤色、偏高｜`road` · 带楼商铺 · `(1544, -547)`
- **Role**: 门口挂“绿底浅菱借火牌”的热心二楼旅舍女老板。
- **1. First Meet**
  - **Oak**: “嗨，快进屋烤烤火呀！刚从海边吹风回来吧？我叫奥克，这二楼留了几张客床。看见门边那块绿底浅菱牌没？炉子还热着，要烘靴子还是热干粮，尽管用别客气。”
    - *EN*: "Hey there—come warm up by the hearth! Just in from the bay breeze? I'm Oak, I keep a few guest beds upstairs. See that green lozenge board by the door? Fire's hot—dry your boots or heat your rations, make yourself at home."
  - **Maren**: “奥克姐好！一进门就能烤靴子，您这待客之道真是‘热情似火’啊。”
    - *EN*: "Afternoon, Oak! Offering a stranger your hearth right off the street—talk about a… warm welcome."
  - **Oak**: “哈哈，海边湿冷，哪有把客人晾门外的道理！顺便蹭我半碗热鱼汤也行——不过得拿外村的新鲜见闻来换啊。”
    - *EN*: "Ha, sea air's too damp to leave a traveller shivering outside! Help yourself to half a bowl of fish broth too—just pay me in fresh gossip from upriver."
- **2. Second Chat**
  - **Oak**: “靴子烤干啦？二楼靠窗那张床今天空着呢，要是走累了想借宿一晚，跟我说一声就行，被褥上午刚晒过太阳。”
    - *EN*: "Boots dry yet? The upstairs bed by the window's free tonight—if your legs give out, just holler. Aired the blankets out in the sun this morning."
  - **Maren**: “谢啦奥克姐，闻着太阳味儿的被子最让人走不动道了。”
    - *EN*: "Thanks, Oak—sun-warmed blankets are the hardest thing to walk away from."
  - **Oak**: “哈哈，那今晚干脆别走了呗，省得大半夜在白垩滩上摸黑！”
    - *EN*: "Ha, then stay the night—beats tripping over chalk pebbles in the dark!"
- **3. Loop Barks**
  - **A**: “锅里的鱼汤快开了，得把火拨小点。” / *EN*: "Broth's about to boil over—better bank the embers."
  - **B**: “楼上那扇木窗风一吹就吱呀响，回头得塞块木片。” / *EN*: "Upstairs shutter's squeaking again—needs a wood shim."

---

### `#22` Hal（哈尔）
- **Appearance**: 苔藓绿短装、布帽、皮革围裙、腰间皮囊 + 胸口折叠工具袋、下巴胡须｜乌黑发、暖棕肤色、中等身高｜`road` · 带楼商铺 · `(1456, -546)`
- **Role**: 退潮捡上游雪松村漂流杉木箍桶的精明小店主。
- **1. First Meet**
  - **Hal**: “嘿，你好啊！来看看我刚从白垩滩捡回来的宝贝？我叫哈尔，修渔网顺带箍木桶的。雪松村木匠一削大梁，边角料全顺水漂到我这儿来了，免费的好杉木！”
    - *EN*: "Hey there! Come look at what I just hauled off the shingle! Name's Hal, I mend nets and hoop buckets. Every time the Cedarholt carpenters square a beam, their offcuts float straight down to me—free seasoned cedar!"
  - **Maren**: “哈尔老板好！海浪天天给您往岸上送木头，这可真是笔‘漂’亮生意啊。”
    - *EN*: "Afternoon, Hal! Free timber washing straight up to your door—sounds like a pretty… swell deal."
  - **Hal**: “哈哈，可不是嘛，泡过盐水的杉木还不生虫！就是得起早去滩上抢，去晚了全让邻居抱回去当柴烧了。”
    - *EN*: "Ha, you bet—brine-cured cedar won't rot either! Only catch is you gotta beat the neighbours to the beach before they haul it off for firewood."
- **2. Second Chat**
  - **Hal**: “咋，想挑只水桶还是补补绳网？我这儿箍的桶铁箍紧得很，提满水摔石阶上都不带散架的。”
    - *EN*: "Need a bucket or a net mended? My hoops sit tight—you could drop a full pail on the stone steps and she wouldn't budge."
  - **Maren**: “那我可记住啦，真摔散了我就抱一捆木片回来找你退货。”
    - *EN*: "Holding you to that—if it bursts, I'm bringing back a bundle of staves."
  - **Hal**: “哈哈，行！不过你可别故意拿大石头砸着试啊。”
    - *EN*: "Ha, deal—just don't test it with a boulder!"
- **3. Loop Barks**
  - **A**: “明天退潮早点去东滩转一圈，准还有好料。” / *EN*: "Low tide's early tomorrow—ought to comb the east shingle for good staves."
  - **B**: “刚才好像看见只白鸟落我屋顶上了。” / *EN*: "Swear I just saw a white bird land on my roof."

---

### `#23` Kit（基特）
- **Appearance**: 深褐短装、布帽、皮革围裙、腰间皮囊 + 胸口折叠工具袋、下巴胡须｜暖棕发、浅麦肤色、中等身高｜`road` · 带楼商铺 · `(1456, -614)`
- **Role**: 满手松油味、看鞋底就能猜出你走哪条路的修鞋皮匠。
- **1. First Meet**
  - **Kit**: “你好啊！哟，看你靴子边沾的白垩灰和红泥点——刚从低岸小路抄过来的吧？我叫基特，这铺子修皮靴和手套的。”
    - *EN*: "Hey there! Whoa, look at that chalk dust and red silt on your boots—took the low shingle path, didn't you? Name's Kit, I mend boots and gloves."
  - **Maren**: “基特师傅好！扫一眼鞋底就猜中我走哪条路，您这双眼睛可真够摸清‘底’细的。”
    - *EN*: "Afternoon, Kit! Reading my whole route off my boots—guess you really know how to look into a traveller's… sole."
  - **Kit**: “哈哈，哪有什么神通，白垩岸的碎石最啃鞋底，走低岸小路回来的人十个有八个得来找我钉掌。下次走上头车路，省鞋！”
    - *EN*: "Ha, no magic in it—chalk shingle chews leather faster than anything. Eight out of ten folks who take the low shore end up at my bench. Stick to the upper cart road next time!"
- **2. Second Chat**
  - **Kit**: “靴子要是磨开线了早点拿来，我给你刷两层松油蜡，防水又耐磨。别等鞋底真掉了才光脚蹦跶过来啊。”
    - *EN*: "If those stitches ever start to split, bring 'em in early—two coats of pine wax keep the water out. Don't wait till the sole flaps off and hop in barefoot."
  - **Maren**: “明白！鞋跟要真磨歪了，就全指望基特师傅帮我‘改鞋归正’了。”
    - *EN*: "Got it—sounds like you're the only guy in town who can heal a bad heel."
  - **Kit**: “噗，改鞋归正都让你编出来了！行，真走歪了拿来，保准给你敲得笔直。”
    - *EN*: "Pfft—alright, you got me! Bring 'em by whenever they wear crooked and I'll set you straight."
- **3. Loop Barks**
  - **A**: “中午吃啥好呢，今天真不想再啃干鱼了。” / *EN*: "What's for lunch… really not in the mood for dried fish again."
  - **B**: “刚才那双大码皮靴，人来取了没有啊？” / *EN*: "Did anyone ever pick up those big boots?"

---

### `#24` Wren（雷恩）
- **Appearance**: 靛蓝长袍、脑后盘发带发饰、耳环｜乌黑发、浅麦肤色、中等身高｜`road` · 带楼商铺 · `(1544, -614)`
- **Role**: 六户缺失人家 Wren 氏后裔，干练执拗、性子急。｜**支线③委托人**
- **1. First Meet**
  - **Wren**: “你好呀，外乡人！抱歉桌面堆得有点乱，我叫雷恩，正翻祖母留下的旧杂记本呢，快把自己翻晕了。”
    - *EN*: "Hey there, traveller! Excuse the mess on the table—I'm Wren. Digging through my gran's old notebooks and making myself dizzy."
  - **Maren**: “雷恩你好！翻旧本子找什么重要的东西吗？”
    - *EN*: "Afternoon, Wren! Hunting for something important in those old pages?"
  - **Wren**: “找一户差点被忘光的人家。大伙唱《港口挽歌》只唱当年地契漏掉的六户，可祖母临走前攥着我手说，门边画小蜜蜂的养蜂人隔壁，其实还住着第七户远亲。我一去问老邻里就容易急，你要是有空，能不能帮我走一趟戴尔大爷那儿打听打听？”
    - *EN*: "A family everyone nearly forgot. The harbour lament sings the six households left off the old deed, but Gran swore on her deathbed there was a seventh—kin living right next to the beekeeper with the painted bee by her door. I keep losing my temper asking the elders—if you've got time, could you go ask old Dale for me?"
- **2. Second Chat**
  - **Wren**: “哦对了，你帮我问戴尔的时候别提是我让你去的——那老倔头一见我就嫌我性子急，聊不到三句俩人就能吵起来。”
    - *EN*: "Oh—when you go ask old Dale, don't tell him I sent you. Stubborn old mule says I've got a short fuse; we can't get three sentences in without snapping at each other."
  - **Maren**: “放心，我去问肯定和和气气的——打听养蜂人的事嘛，嘴上多抹点‘蜜’就行。”
    - *EN*: "Relax, I'll handle him nice and smooth—asking about a beekeeper, you catch more flies with honey anyway."
  - **Wren**: “噗，算你会说！行，那戴尔那头就全拜托你啦。”
    - *EN*: "Pfft, fair enough! Alright, I'm counting on you with old Dale."
- **3. Loop Barks**
  - **A**: “祖母这本旧笔记字迹太淡了，得凑到太阳底下才看得清。” / *EN*: "Gran's old notebook is so faded—have to hold it right in the sun."
  - **B**: “楼下谁家又在炖鱼啊，香得我肚子直叫。” / *EN*: "Someone downstairs is stewing fish—making my stomach growl."

---

### `#25` Lise（莉丝）
- **Appearance**: 亚麻米灰短装、布帽｜深栗发、深棕肤色、偏高｜`road` · 带楼商铺 · `(1479, -523)`
- **Role**: 一心攒钱去白钉峰学飞翼的高挑渡船姑娘。
- **1. First Meet**
  - **Lise**: “嗨！你也刚抬头看天来着？你好，我叫莉丝，在码头帮着摇渡船的。天天待在全环最低的坑底，我这脖子仰得都快落枕了！”
    - *EN*: "Hey! Caught you looking up too, huh? I'm Lise, ferry hand down at the quay. Rowing at the absolute bottom of the ring every day gives me a permanent crick in the neck!"
  - **Maren**: “莉丝你好！天天仰头盯着天窗岛，要真攒钱买了滑翔翼飞上去，算不算……‘一步登天’？”
    - *EN*: "Hey, Lise! Staring up at the sky palace all day—if you save up for a wing and glide up there, does that count as… social climbing?"
  - **Lise**: “哈哈哈，登不登天我不管，我就是想试试在风里滑翔是啥滋味！等攒够钱，我就去白钉峰拜师当飞翼信使。”
    - *EN*: "Haha, forget high society—I just want to know what it feels like to catch a crosswind! Soon as I save enough, I'm heading up to the White Nail to train as a wing-courier."
- **2. Second Chat**
  - **Lise**: “哎等等，你背上那副家伙……是滑翔翼吧？！哇，近看比天上那些小黑点帅多了！飞起来的时候风声大不大，耳朵嗡嗡响吗？”
    - *EN*: "Wait a second—is that a wing strapped to your back?! Whoa, way cooler up close than those little specks in the sky! Does the wind roar in your ears when you jump?"
  - **Maren**: “风声挺大的，而且刚跳下去那两秒，心会先留在山顶上。”
    - *EN*: "Loud enough—and for the first two seconds, your stomach stays back on the cliff."
  - **Lise**: “哇，听着更想试了！回头你要是从白垩崖跳下去，记得提前喊我一声，我在底下给你鼓掌！”
    - *EN*: "Whoa, that just makes me want to try it more! Holler if you ever leap off the chalk cliff—I'll cheer from below!"
- **3. Loop Barks**
  - **A**: “今天云层薄，天窗岛的铜顶亮得跟镜子似的。” / *EN*: "Thin clouds today—the palace copper's shining like a mirror."
  - **B**: “又得去给渡船舀积水了，真烦。” / *EN*: "Time to bail out the ferry again. Ugh."

---

### `#26` Bren（布伦）
- **Appearance**: 亚麻米灰长袍、浅色镶边高帽、腰间皮囊｜**银白发（长者）**、深棕肤色、偏矮｜`road` · 带楼商铺 · `(1521, -521)`
- **Role**: 退休街巷老记录员，闭眼背得出全村旧地名。｜**支线③证人③**
- **1. First Meet**
  - **Bren**: “你好呀，外乡姑娘！站在台阶上找路呢？我叫布伦，以前替村里记了几十年街巷名录，现在退下来闲着，专给迷路的人指路。”
    - *EN*: "Good day, traveller! Looking for a lane on these steps? I'm Bren—kept the village street rolls half my life. Retired now, mostly just point lost folks in the right direction."
  - **Maren**: “布伦大爷好！海边怎么还有条街叫‘干仓坡’、‘旧泉阶’？看来钟湾人当年搬家，顺手把老地名也‘打包带走’了。”
    - *EN*: "Afternoon, old Bren! A harbour lane called 'Dry Store Slope' and 'Old Spring Step'? Sounds like Bellhaven folks really took their old addresses… to go."
  - **Bren**: “哈哈，说得太准了！当年从椴树镇搬下来，房子带不走，大伙舍不得老街名，干脆全装口袋里背来海边了。”
    - *EN*: "Ha, spot on! Couldn't carry the houses down from Linden, so folks stuffed the old street names in their pockets and brought 'em to the bay."
- **2. Second Chat**
  - **Bren**: “要找哪户人家尽管问我，全村哪条巷子有几级石阶我闭着眼都背得出来——就是最近老记混年轻人谁是谁。”
    - *EN*: "Need to find a house, just ask—I know every terrace and step in Bellhaven by heart. Only trouble lately is keeping all the young folks' faces straight."
  - **Maren**: “没事，反正咱们这环上大家名字都挺短的，好记！”
    - *EN*: "At least half the ring has short names—easier to remember!"
  - **Bren**: “呵呵，短是短，可隔三岔五就重名，在码头喊一嗓子能答应仨人！”
    - *EN*: "Heh, short sure, till three different folks answer when you shout one name down the quay!"
- **3. Loop Barks**
  - **A**: “阶梯爬两步就喘，真不服老不行喽。” / *EN*: "Two flights of steps and I'm winded—can't cheat old age."
  - **B**: “茶凉了，进去重新续点热水。” / *EN*: "Tea's gone cold—going inside for a fresh pour."

---

### `#27` Hugh（休）
- **Appearance**: 靛蓝短装、无帽、背后披风 + 胸扣、左侧腰间皮囊、下巴胡须｜暖棕发、暖棕肤色、偏矮｜`road` · 带楼商铺 · `(1533, -523)`
- **Role**: 跑白垩湾到芦洲村短途水运的矮个老船长。
- **1. First Meet**
  - **Hugh**: “嘿，新来的！你好，我叫休，专跑白垩湾到芦洲村短途水运的。刚卸完一船干芦苇，正搁这儿晒湿透的裤脚呢。”
    - *EN*: "Hey there, newcomer! Name's Hugh—I run short hauls from the bay down to Reedwick. Just unloaded a barge of reed bundles and airing out my soaked cuffs."
  - **Maren**: “休船长好！看您老往白垩崖根瞅，沿着那条发白的平路走去芦洲，是不是比划船快？”
    - *EN*: "Afternoon, Captain Hugh! That pale flat stripe along the chalk cliff—looks like you could walk to Reedwick faster than rowing?"
  - **Hugh**: “哈哈，我就知道外乡人准上当！从水上看那条白带子像大马路，其实是早年湖水切出来的旧岩阶，高高低低全是坑。上个月有个不信邪的走下去，水直接灌进领口里喽！”
    - *EN*: "Ha, knew a newcomer'd fall for it! Looks like a proper road from the water, doesn't it? It's a staircase of old lake levels! Some stubborn traveller tried walking it last month and the bay said hello right inside his collar."
- **2. Second Chat**
  - **Hugh**: “还打听去芦洲的水路呢？记住别傻傻顶风划，贴着白垩崖根借背风流，能省一半胳膊劲——不过拐进芦洲湿地可别乱钻，草地隔两步，水路绕半里。”
    - *EN*: "Still eyeing the run to Reedwick? Hug the chalk cliff out of the crosswind and you'll save half your arms—just don't guess the channels once you hit the reeds; two yards of grass can hide half a mile of detours."
  - **Maren**: “懂了！看来贴着崖根借风，才是老船长教的‘省力划水’啊。”
    - *EN*: "Got it! Hug the cliff and let the current do the work—sounds like you know how to… coast along."
  - **Hugh**: “哈哈哈，没错！老船长就讲究个省力划水，蛮干的都是新手。”
    - *EN*: "Haha, damn right—smart boatmen coast; only rookies fight the tide!"
- **3. Loop Barks**
  - **A**: “裤脚晒了半天还是潮乎乎的，难受。” / *EN*: "Cuffs are still damp after an hour in the sun. Annoying."
  - **B**: “下午顺风，回芦洲村应该能早点收工。” / *EN*: "Following wind this afternoon—should make it back to Reedwick early."

---

### `#28` Tev（特夫）
- **Appearance**: 深砖红短装、布帽、皮革围裙、腰间皮囊 + 胸口折叠工具袋、下巴胡须｜乌黑发、深棕肤色、中等身高｜`road` · 带楼商铺 · `(1521, -643)`
- **Role**: 偏心夜班码头搬运工的耿直面包炉主。
- **1. First Meet**
  - **Tev**: “哟，闻着香味找过来的吧？你好，我叫特夫，烤面包的。先说好啊，刚出炉这盘谁也不准动，全留给下夜班的码头兄弟，外客乖乖等第二炉！”
    - *EN*: "Hey there—followed your nose straight to my door, didn't you? Name's Tev, baker. Hands off this first tray though—it's spoken for by the night porters coming off the quay. Outsiders wait for batch two!"
  - **Maren**: “特夫师傅好！等第二炉没问题——不过我这会儿饿得前胸贴后背，真挺急需一点‘面’子工程的。”
    - *EN*: "Afternoon, Tev! Happy to wait for batch two—though I'm starving, I really… knead that bread."
  - **Tev**: “哈哈，嘴还挺贫！行，看你这么有耐心，第二炉出锅先紧着你挑块皮最脆的。”
    - *EN*: "Ha, cheeky! Alright, for waiting nice and quiet, you get first pick of the crustiest loaf in batch two."
- **2. Second Chat**
  - **Tev**: “还站炉口闻味儿呢？老卢那伙计估计又在码头念叨我面包熟没熟了——每次第一炉一出锅，他鼻子比巷子里的野猫还灵。”
    - *EN*: "Still sniffing by the oven? Bet old Lew's already grumbling down on the quay wondering if my loaves are out—his nose beats every stray cat in town."
  - **Maren**: “哈哈，我刚从他那儿过来，他还真念叨着呢！”
    - *EN*: "Ha, just came from his shed—he really was!"
  - **Tev**: “我就知道！待会儿得先给他留两个焦脆皮的，省得他又来敲我门。”
    - *EN*: "Knew it! Better set two crusty ones aside for him before he bangs my door down."
- **3. Loop Barks**
  - **A**: “炉膛火候差不多了，再烤五分钟就能出锅。” / *EN*: "Oven's just about right—five more minutes till I pull the tray."
  - **B**: “面粉又吸进鼻孔里了……阿嚏！” / *EN*: "Flour up my nose again… achoo!"

---

### `#29` Iven（伊文）
- **Appearance**: 暖沙褐短装、布帽、皮革围裙、腰间皮囊 + 胸口折叠工具袋、下巴胡须｜深栗发、暖棕肤色、中等身高｜`road` · 带楼商铺 · `(1467, -521)`
- **Role**: 爱把压舱卵石按颜色码齐的小强迫症装卸工。
- **1. First Meet**
  - **Iven**: “哟，你好啊！小心别踢乱我门口那两排石头——我叫伊文，替空船码压舱石的。正把白的跟灰的分开摆呢，看着顺眼。”
    - *EN*: "Hey there! Mind those two rows of stones by my door—I'm Iven, I sort ballast for the empty barges. Separating the pale ones from the grey ones; looks neater."
  - **Maren**: “伊文师傅好！把压舱石分得这么齐整，空船出港肯定能‘稳如磐石’啊。”
    - *EN*: "Afternoon, Iven! Sorting ballast that neatly—bet the barges leave port feeling… rock-solid."
  - **Iven**: “哈哈，可不是嘛！空船看着轻快，其实最容易让一阵横风掀翻。压舱石码匀了，船才肯乖乖听话。”
    - *EN*: "Ha, you bet! An empty hull looks nimble right up till a crosswind flips her. Pack the ballast even and she behaves."
- **2. Second Chat**
  - **Iven**: “还在瞧我码石头呢？前两天有个船老大嫌我分颜色太磨叽，自己乱抓一筐塞进船底——结果刚出湾船就歪着走，半道还得灰溜溜划回来找我重码。”
    - *EN*: "Still watching me sort pebbles? Two days ago a skipper called me fussy and shoved a random basket under his floorboards—he cleared the quay listing sideways and had to paddle right back."
  - **Maren**: “哈哈，看来海湾不管石头好不好看，轻重可一点骗不了人。”
    - *EN*: "Ha, guess the bay doesn't care about the colour, but it sure notices the weight."
  - **Iven**: “没错！不过颜色码齐了，我干活心情舒坦啊，哈哈！”
    - *EN*: "Spot on! Still, neat colours put me in a better mood, haha!"
- **3. Loop Barks**
  - **A**: “这块鹅卵石圆得真少见，留着自己揣兜里把玩。” / *EN*: "Rare to find a pebble this smooth—keeping this one for my pocket."
  - **B**: “搬了一上午石头，肩膀快抬不起来了。” / *EN*: "Hauling stones all morning—can barely lift my shoulders."

---

## Part II — Dynamic Side-Quest Dialogues (In-Progress & Post-Completion)

### Side Quest ①：《量湾不量河，下水变木盆》 / *Measure Twice, Float Once*

- **In-Progress (`#2 Lew` reminder)**:
  - **Maren**: “卢师傅，白垩崖下头那几道旧水位线，具体看哪一道来着？” / *EN*: "Master Lew, which of those chalk stripes down the cliff was I checking again?"
  - **Lew**: “数水面往上第二道！最底那道早淹水里了，湿滑得很，别一脚踩空。” / *EN*: "Second shelf up from the water! The lowest one's drowned and slick—don't slip."
- **In-Progress (`#5 Dove` brass capping)**:
  - **Maren**: “多夫师傅！我帮老卢把旧水位线量回来了，麻烦您给这根新木尺包个铜头——省得下回再泡烂。” / *EN*: "Master Dove! Got the old waterline measure for Lew—mind capping this fresh gauge rod in brass so it doesn't rot again?"
  - **Dove**: “哟，你真帮那老倔头跑了一趟啊？拿来吧——两分钟，套两枚回炉铜箍，泡十年海水都不带松的。回头替我带句话，就说他欠我两块特夫的脆皮面包。” / *EN*: "Huh, you actually ran that errand for the stubborn old goat? Hand it over—two minutes, couple of recycled brass ferrules, won't budge in ten years of brine. Tell him he owes me two of Tev's crusty loaves."
- **Completion (`#2 Lew`)**:
  - **Maren**: “卢师傅，新水尺送到了——多夫师傅给包的回炉铜头，还让我带话，说您欠他两块特夫的脆皮面包。” / *EN*: "Master Lew, fresh gauge rod—capped in recycled brass by Dove. Oh, and he says you owe him two of Tev's crusty loaves."
  - **Lew**: “哈哈，这铜箍打得真严实！多夫那小子就知道敲我竹杠——行，两块就两块！谢啦姑娘，这下新船龙骨能放心封板了。” / *EN*: "Ha, tight brass work! Dove's always shaking me down—fine, two loaves it is! Much obliged, lass. Now I can seal this hull proper."
  - **Maren**: “客气！看来这艘新船下水，总算不用叫‘浅尝辄止’号了。” / *EN*: "Anytime! Guess you won't have to name her the 'Shallow Ambition' after all."
  - **Lew**: “哈哈，可不是嘛！回头下水了我请你头一个试划！” / *EN*: "Ha, damn right! First test row's yours when she hits the water!"
- **Post-Completion Changes**:
  - `#2 Lew` (replaces Loop B): “新水尺包了铜头就是顺手，封板快了一倍。” / *EN*: "That brass-capped gauge sits nice in the hand—planking's going twice as fast."
  - `#4 Neve` (replaces Loop B): “老卢总算不念叨他那破水尺了，耳根清静多了。” / *EN*: "Old Lew finally stopped grumbling about his gauge—my ears are grateful."
  - `#5 Dove` (post-quest reaction): “嘿，老卢真把两块热面包给我送过来了，难得这么大方。” / *EN*: "Heh, Lew actually brought those two warm loaves over. Generous for once."

---

### Side Quest ②：《船归船，桨归桨，熊孩子归我管》 / *Oars to the Quay, Kids to the Stocks*

- **In-Progress (`#11 Sen` confession)**:
  - **Maren**: “森，安娜婶婶刚才数绿船少了一条——该不会是‘船到桥头’没自然直，卡礁石里了吧？” / *EN*: "Sen, Auntie Ana's missing a green skiff—let me guess, you're in a bit of… hot water over a boat?"
  - **Sen**: “你怎么知道的？！嘘——小点声！我那叫借，不是偷！我就拉着特恩去白垩岬角捡铁片，谁知道退潮那么快，船一下卡暗礁缝里了……姐，你背着钩爪那么威风，帮我们把船拉出来呗？求你别告诉安娜婶婶！” / *EN*: "How'd you know?! Shh—keep it down! Borrowing isn't stealing! I just talked Tern into rowing to the headland for fallen sky-iron, and the tide dropped right out from under us—wedged her in the rocks! Please, you've got a proper grapple—help us haul her free before Auntie Ana skins us?"
- **In-Progress (`#18 Tern` directions)**:
  - **Maren**: “特恩，别抖啦——绿船卡在岬角哪块暗礁里了，老实交代。” / *EN*: "Quit shaking, Tern—which rocks by the headland is that green skiff wedged in?"
  - **Tern**: “就在玻璃墙底下拐弯那片白石头缝里！我就说别去吧，森非要捡那两块破铁片……姐姐你力气大，千万帮我们拉回来，要是桨真折了，咱俩这辈子都别想碰船了！” / *EN*: "Right round the bend under the glass, between the pale rocks! I told Sen not to go! Please haul her back—if an oar snapped, Auntie Ana won't let us near water till we're forty!"
- **Completion (`#1 Ana` — 2 Player Choices)**:
  - **Maren (Opening)**: “安娜，船和桨全完好无损带回来了——真没自己长腿跑掉。” / *EN*: "Ana, got your green skiff back in one piece, both oars aboard—turns out she didn't grow arms after all."
  - **Branch A (Cover for the boys)**:
    - **Maren**: “就卡在岬角浅水礁石边上，估摸是昨天系绳没系紧，让潮水带过去的。” / *EN*: "Found her wedged on the headland rocks—reckon the knot slipped and the tide took her."
    - **Ana**: “哼，绳子自己松了还能顺带把两支桨摆得整整齐齐？行吧，看你面子我不深究——反正船回来就行，谢啦！” / *EN*: "Hmph, tide untied a knot and tucked the oars neat, did it? Fine, I'll let it slide for your sake—boat's back, that's what counts. Thanks!"
  - **Branch B (Tell the truth)**:
    - **Maren**: “是森和特恩划去岬角捡铁片，退潮给卡住了——人我给你领回来了，怎么罚你说了算。” / *EN*: "Sen and Tern took her to the headland for scrap iron and got caught by low tide—brought the culprits with me, they're all yours."
    - **Ana**: “好啊，我就知道是这两个皮猴子！明天起给我连刷三天码头绿船底，刷不亮不准吃饭！——姑娘，谢你跑这一趟！” / *EN*: "Aha, knew it was those two brats! Three days scrubbing green hulls on the steps, starting tomorrow! Much obliged, lass!"
- **Post-Completion Changes**:
  - `#1 Ana` (replaces Loop B): “绿船全齐了，看着真舒心。” / *EN*: "Every green skiff back in its slot—much better."
  - `#11 Sen` (replaces Loop A/B): “以后打死我也不乱碰公用绿船了……” / *EN*: "Never touching a loan skiff without asking again…"
  - `#18 Tern` (replaces Loop A): “总算能正大光明路过码头不用绕远路了，呼——” / *EN*: "Finally don't have to detour three lanes to avoid the quay. Phew."

---

### Side Quest ③：《沉城无契，长歌有名》 / *Unwritten in Deed, Unbroken in Song*

- **In-Progress Step 1 (`#14 Dale`)**:
  - **Maren**: “戴尔大爷，听说以前在老椴树镇旧泉阶，您家跟门边画小蜜蜂的养蜂人共用一个烤炉？” / *EN*: "Old Dale, heard your folks shared an oven on Old Spring Step with the beekeeper who painted a little bee by her door?"
  - **Dale**: “哟，连这你也打听着了？可不是！她烤面包总爱偷偷抹勺蜜，香得我爹量布手都能抖半尺。她隔壁确实还借住着一户人家，姓氏我老糊涂忘了——搬家那晚是佩尔家帮着扛的蜂箱，你去杂货铺问佩尔吧。” / *EN*: "Huh, how'd you hear about that? Sure did—she sneaked honey onto her loaves; smelled so good my dad's measuring hand slipped half a foot. Someone did lodge right beside her shed, though my old head's lost the name. Pell's folks helped carry her hives that night—go ask Pell."
- **In-Progress Step 2 (`#15 Pell`)**:
  - **Maren**: “佩尔大爷，戴尔说搬家那晚您家帮养蜂人扛过蜂箱——您还记得她隔壁那户人家吗？” / *EN*: "Old Pell, Dale says your folks helped carry the beekeeper's hives the night Linden moved—remember who lived right next door?"
  - **Pell**: “哎呀，真亏你还惦记着！当年搬家乱糟糟的，我顺手把养蜂人隔壁拆下来的旧木门牌收起来了，就在顶层那只木盒里。来，你手长帮我够下来——街号我早认不全了，拿去给布伦看看，他准认得！” / *EN*: "My word, you're really digging into it! In all the rush I tucked away a wooden doorplate from right beside her shed—it's in that box on the top shelf. Reach it down for me—I can't make out the old street numbers anymore, take it over to Bren!"
- **In-Progress Step 3 (`#26 Bren`)**:
  - **Maren**: “布伦大爷，麻烦您帮我认认这块从老椴树镇拆下来的木门牌——‘旧泉阶七号’。” / *EN*: "Old Bren, could you read this old wooden doorplate from Linden for me—'Old Spring Step, No. 7'?"
  - **Bren**: “让我凑光亮处瞅瞅……旧泉阶七号！哎呀，那是**布兰布尔（Bramble）**家的门牌！一位老寡妇带着学徒借住在养蜂人棚子后头，地契上没地、搬家那天又病倒了，直接被七泉修院的车先拉去治病，连钟湾的挽歌都阴差阳错把她家给漏了！” / *EN*: "Hold it to the light… Old Spring Step, No. 7! Bless me—that's the **Bramble** house! A widow and her apprentice lodging behind the beekeeper's shed. No land on the deed, and she fell ill the night of the move, so Seven Wells took her straight up by cart. Even our harbour lament accidentally left them out!"
- **Completion (`#24 Wren`)**:
  - **Maren**: “雷恩，查清楚了——养蜂人隔壁那户叫**布兰布尔（Bramble）**，这是当年拆下来的旧门牌。搬家那晚她病倒了，被七泉修院先拉走照料，所以连挽歌都没把她家唱进去。” / *EN*: "Wren, found them—the family next to the beekeeper was **Bramble**, and here's their old doorplate. She fell ill the night of the move and Seven Wells took her straight up by cart, so even the lament missed them."
  - **Wren**: “布兰布尔……祖母临走前念叨的就是这个姓！太谢谢你了，我这就把这块门牌擦干净，再拿去给艾达奶奶看看。” / *EN*: "Bramble… that's the name Gran was trying to remember! Thank you so much—I'm wiping this plate clean and taking it straight down to Granny Ada."
- **Optional Follow-Up (`#9 Ashe` Easter Egg)**:
  - **Maren**: “阿什老板，替你留着线头呢——除了你们阿什家，当年其实还漏了第七户，姓布兰布尔。” / *EN*: "Hey Ashe, looping you in like I promised—turns out beside your folks, there was a seventh household missed: the Brambles."
  - **Ashe**: “……谢啦。哼，算你说话算数。回头买绳子给你打个折。” / *EN*: "…Thanks. Hmph, you actually kept your word. Next coil of rope's half off."
- **Post-Completion Changes**:
  - `#3 Ada` (replaces Loop A): “雷恩、阿什、塔姆、芬恩、洛威、林恩……还有布兰布尔。嗯，这回一个也没落下了。” / *EN*: "Wren, Ash, Tam, Fenn, Lowe, Linn… and Bramble. Mm. Nobody left behind now."
  - `#24 Wren` (replaces Loop A): “旧门牌挂在墙上了，祖母要是知道，肯定能安心喽。” / *EN*: "Hung the old doorplate on the wall—Gran'd be glad."
  - `#14 Dale` (replaces Loop B): “雷恩那丫头今天居然笑眯眯跟我道了谢，太阳打西边出来喽。” / *EN*: "Young Wren actually smiled and thanked me today—must be snowing in the bay."

---

### Side Quest ④：《沉渊之息》 / *Breath of the Deep Works*

- **In-Progress (`#20 Bram` witness)**:
  - **Maren**: “布拉姆大爷，格雷说您昨晚拿望远镜看见外湾有动静？” / *EN*: "Old Bram, Grey says you spotted something odd in the outer bay through your glass last night?"
  - **Bram**: “可不是嘛！村里小伙子总笑老格雷耳背，我昨晚看得清清楚楚——外湾靠礁石那片水自己冒热泡呢！总不能是银鱼在底下烧开水吧？你划船往北边白岩脚下绕过去，一眼就能瞅见那块旧铁栅栏口。” / *EN*: "Sure did! Young folks laugh at old Grey's ears, but I saw it plain as day—water bubbling warm off the outer rocks! Unless silver fish started boiling tea down there, something's off. Row round the north chalk shelf and you'll spot an old iron grate."
- **Field Beat**: Free the seaweed-draped cleaning maintenance spirit trapped by a fallen stone at the outer-bay intake grate; it flashes three green pulses at Maren's founding badge and dives back into the deep intake.
- **Completion (`#10 Grey`)**:
  - **Maren**: “格雷大爷，您耳朵真没老糊涂——外湾检修口被塌下来的碎石堵了，还卡住一只上古清理小机器。我把石头挪开、帮它脱身了，这会儿水底抽水声顺畅多啦。” / *EN*: "Old Grey, your ears are sharp as ever—a rockfall jammed the outer intake grate and trapped one of the old cleaning crawlers. Cleared the stone and freed it; the hum down below's steadied right out."
  - **Grey**: “嘿，我就说我没听岔吧！那帮笑话我的毛小子这下该闭嘴喽！……不过姑娘，我打了半辈子鱼，水底下那老家伙这两年喘气越来越费劲，堵石头是小事，怕只怕里头真老了。” / *EN*: "Ha, knew my ears weren't lying! That'll shut those cocky lads up! …Still, lass, I've fished this bay half my life—clearing one rock helps, sure, but the old works down there have been wheezing harder every year."
  - **Maren**: “您说得对，格雷大爷。这次算是治了标——往上游走的时候，我会继续留神水脉动静的。” / *EN*: "You're right, Grey. That was just a patch—I'll keep an eye on the works as I head upriver."
- **Post-Completion Changes**:
  - `#10 Grey` (replaces Loop B): “早起看见外湾又聚起银鱼群了，真好。” / *EN*: "Spotted silver fish schooling in the outer bay again this morning. Good sign."
  - `#20 Bram` (replaces Loop B): “老格雷今早神气得很，见人就夸自己耳朵尖。” / *EN*: "Old Grey's strutting round this morning, bragging about his sharp ears to anyone who'll listen."

---

### Side Quest ⑤：《致潮退之后的测绘者》 / *To the Surveyor After the Tide*

- **In-Progress (`#7 Val` reminder)**:
  - **Maren**: “瓦尔，那块十字石头指着白垩岬角哪一侧来着？” / *EN*: "Val, which side of the chalk headland did that cross-stone sight toward again?"
  - **Val**: “背风那侧的岩缝！迎风坡风太大，纸可藏不住——你顺着旧护墙边那道十字刻痕抬头望，准能找着。” / *EN*: "The leeward cleft! Wind's too fierce on the bay face to stash paper—sight straight up from the cross-mark by the sea wall and you'll find it."
- **Field Discovery (Elin's Sealed Copper Tube on the Chalk Headland)**:
  - **CN**:
    > *“玛伦：如果你正站在这块岬角上读这张纸，说明那该死的安全锁终于开了，而我大概早就变成老黄历了。第一：我知道你低头看着钟湾、想着水底下那座椴树镇，嘴里肯定憋着什么‘沉没成本’的冷笑话。憋回去。第二：咱们当年在地图上留块地画的镇子没有消失，它只是搬到海边继续活着了。等你歇够了就往上游走吧——沿途每个村子我都留了点记号，别一个人傻傻重测一遍。——埃琳”*
  - **EN**:
    > *"Maren — If you're standing on this headland reading this, the blasted safety lock finally gave way and I'm long gone. First: I know you're looking down at Bellhaven, thinking about drowned Linden, and about to crack a joke about 'sinking funds.' Don't. Second: the town we left room for on our map didn't vanish—it just moved down to the sea and kept living. Head upriver when you're ready. I left marks along both valleys so you won't have to survey alone. — Elin"*
- **Completion (`#7 Val`)**:
  - **Maren**: “瓦尔，我找到埃琳留在岬角岩缝里的铜管了——里面有张她当年手绘的白垩湾草图。这张图我抄了一份副本留给村簿，原件……我想自己收着。” / *EN*: "Val, I found Elin's copper tube up in the headland cleft—had her old hand-drawn chart of the bay inside. Made a clean copy for your village rolls; the original… I'd like to keep."
  - **Val**: “哎呀，居然真保存得这么完好！副本收进村簿就够珍贵了，原件你尽管带着——看你刚才看着那张图的眼神，这位埃琳测绘员，对你来说一定很重要吧？” / *EN*: "My word, it survived all these years intact! A copy for the village roll is treasure enough; keep the original. Way you looked at that chart—this surveyor Elin must mean a great deal to you?"
  - **Maren**: “嗯，老朋友了。几百年不见，她吐槽我冷笑话的本事倒是一点没退步。” / *EN*: "Yeah. Old friend. Centuries later, and she still hasn't lost her knack for groaning at my jokes."
  - **Val**: “呵呵，那位埃琳姑娘听着倒真像个有意思的人。往上游走一路顺风啊，测绘员。” / *EN*: "Heh, sounds like someone I'd have liked to meet. Fair roads upriver, surveyor."
- **Post-Completion Changes**:
  - `#7 Val` (replaces Loop B): “把埃琳那张海湾草图副本装订进村簿了，画得真细啊。” / *EN*: "Bound Elin's bay chart copy into the village roll—what a steady hand she had."
