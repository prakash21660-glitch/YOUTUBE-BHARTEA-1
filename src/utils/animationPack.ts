import type { BharteaAnimationPreset, BharteaItem } from './bharteaStore';

export const ANIMATION_PACK_CATEGORIES = [
  'Success',
  'Discipline',
  'Motivation',
  'Struggle',
  'Focus',
] as const;

export type AnimationPackCategory = (typeof ANIMATION_PACK_CATEGORIES)[number];

export const LEGACY_DEFAULT_ANIM_IDS = [
  'default-anim-discipline-loop',
  'default-anim-distraction-shield',
] as const;

export interface AnimationPalette {
  bgTop: string;
  bgBottom: string;
  primary: string;
  secondary: string;
  accent: string;
}

export interface AnimationSpec {
  id: string;
  order: number;
  subCategory: AnimationPackCategory;
  title: string;
  shortTitle: string;
  subtitle: string;
  durationSeconds: number;
  preset: BharteaAnimationPreset;
  palette: AnimationPalette;
  scenes: [string, string, string, string];
  quote: string;
  highlights: [string, string, string];
  body: string;
}

type RawSeed = [
  AnimationPackCategory,
  number,
  BharteaAnimationPreset,
  string, // title
  string, // shortTitle
  string, // subtitle
  [string, string, string, string], // 4 storyboard scenes
  string, // quote
  [string, string, string], // 3 highlights
  string, // body
];

const CATEGORY_PALETTES: Record<AnimationPackCategory, AnimationPalette[]> = {
  Success: [
    { bgTop: '#2e1d08', bgBottom: '#08070a', primary: '#fbbf24', secondary: '#f97316', accent: '#fef3c7' },
    { bgTop: '#0b2b26', bgBottom: '#050a0c', primary: '#34d399', secondary: '#14b8a6', accent: '#d1fae5' },
    { bgTop: '#1e1640', bgBottom: '#07060d', primary: '#c084fc', secondary: '#fbbf24', accent: '#f3e8ff' },
    { bgTop: '#33121b', bgBottom: '#08060a', primary: '#fb7185', secondary: '#fbbf24', accent: '#ffe4e6' },
    { bgTop: '#0d2238', bgBottom: '#06080d', primary: '#38bdf8', secondary: '#f59e0b', accent: '#e0f2fe' },
  ],
  Discipline: [
    { bgTop: '#0d2638', bgBottom: '#05080f', primary: '#38bdf8', secondary: '#6366f1', accent: '#e0f2fe' },
    { bgTop: '#181e2c', bgBottom: '#06070b', primary: '#f59e0b', secondary: '#ef4444', accent: '#fef3c7' },
    { bgTop: '#0e292e', bgBottom: '#06090b', primary: '#22d3ee', secondary: '#10b981', accent: '#cffafe' },
    { bgTop: '#221536', bgBottom: '#06050b', primary: '#a78bfa', secondary: '#38bdf8', accent: '#ede9fe' },
    { bgTop: '#2b1811', bgBottom: '#070608', primary: '#fb923c', secondary: '#facc15', accent: '#ffedd5' },
  ],
  Motivation: [
    { bgTop: '#361313', bgBottom: '#080607', primary: '#f97316', secondary: '#ef4444', accent: '#ffedd5' },
    { bgTop: '#2d1a09', bgBottom: '#09070a', primary: '#facc15', secondary: '#fb923c', accent: '#fef9c3' },
    { bgTop: '#2e102e', bgBottom: '#08050b', primary: '#f472b6', secondary: '#fb923c', accent: '#fce7f3' },
    { bgTop: '#0c233b', bgBottom: '#05070e', primary: '#60a5fa', secondary: '#f43f5e', accent: '#dbeafe' },
    { bgTop: '#152c1b', bgBottom: '#050806', primary: '#4ade80', secondary: '#facc15', accent: '#dcfce7' },
  ],
  Struggle: [
    { bgTop: '#101d30', bgBottom: '#04060c', primary: '#60a5fa', secondary: '#fbbf24', accent: '#e0f2fe' },
    { bgTop: '#24182b', bgBottom: '#05050a', primary: '#e879f9', secondary: '#38bdf8', accent: '#fae8ff' },
    { bgTop: '#2b1510', bgBottom: '#070506', primary: '#fb923c', secondary: '#f87171', accent: '#ffedd5' },
    { bgTop: '#122624', bgBottom: '#050808', primary: '#2dd4bf', secondary: '#94a3b8', accent: '#ccfbf1' },
    { bgTop: '#1e1b33', bgBottom: '#06060b', primary: '#818cf8', secondary: '#f59e0b', accent: '#e0e7ff' },
  ],
  Focus: [
    { bgTop: '#0c2533', bgBottom: '#04070c', primary: '#22d3ee', secondary: '#818cf8', accent: '#cffafe' },
    { bgTop: '#0d261e', bgBottom: '#040807', primary: '#34d399', secondary: '#38bdf8', accent: '#d1fae5' },
    { bgTop: '#1c1838', bgBottom: '#05050b', primary: '#a78bfa', secondary: '#f472b6', accent: '#ede9fe' },
    { bgTop: '#2a1c0e', bgBottom: '#070608', primary: '#fbbf24', secondary: '#22d3ee', accent: '#fef3c7' },
    { bgTop: '#16202e', bgBottom: '#05070a', primary: '#93c5fd', secondary: '#2dd4bf', accent: '#dbeafe' },
  ],
};

const RAW_SEEDS: RawSeed[] = [
  // ==================== SUCCESS (10) ====================
  [
    'Success', 30, 'summit-dawn',
    'Silent Hard Work — Rise to the Summit',
    'Silent Summit',
    'चुपचाप मेहनत करो · सफलता शोर मचाएगी',
    ['Silent Effort', 'Step Up Daily', 'Break Every Doubt', 'Your Summit Awaits'],
    'Work in silence today so your result echoes tomorrow.',
    ['अपनी योजना सबके सामने नहीं, किताबों के साथ साझा करें।', 'हर छोटा अध्याय आपको शिखर के एक कदम करीब ले जाता है।', 'परिणाम सबसे ताकतवर जवाब होता है।'],
    'Big victories are quietly forged before sunrise when nobody is clapping. Keep climbing steadily until the peak becomes your view.',
  ],
  [
    'Success', 26, 'habit-stairs',
    'One Percent Better — Compounding Success',
    '1% Compounding',
    'रोज़ 1% सुधार · जीत का असली गणित',
    ['Start Small Today', 'Stack Every Step', 'Momentum Multiplies', 'Unstoppable You'],
    'Small honest wins stacked daily build extraordinary results.',
    ['रोज़ सिर्फ 30 मिनट अतिरिक्त अभ्यास करें।', 'बीते कल से थोड़ा बेहतर बनना ही असली लक्ष्य है।', 'चेन कभी टूटने न दें।'],
    'Students who aim for perfection often freeze, while students who improve by 1% every day quietly surpass everyone.',
  ],
  [
    'Success', 34, 'constellation',
    'Connect Your Dots — Future Rank Blueprint',
    'Rank Blueprint',
    'हर मेहनत जुड़ती है · अपना भविष्य बनाओ',
    ['Every Concept Counts', 'Connect The Dots', 'Patterns Turn Clear', 'Success Aligns'],
    'Nothing you learn today is wasted—every dot connects.',
    ['हर कठिन टॉपिक को छोटे नोट्स में बदलें।', 'रिवीज़न आपके ज्ञान की कड़ियों को मजबूत करता है।', 'भविष्य की तस्वीर आज की मेहनत से बनती है।'],
    'Every late-night revision and practice question adds another star to your constellation until the full path glows clearly.',
  ],
  [
    'Success', 28, 'orbit-mastery',
    'Mastery Orbit — Turn Average Into Top',
    'Mastery Orbit',
    'औसत से टॉपर · निरंतरता की उड़ान',
    ['Find Your Orbit', 'Refine Every Cycle', 'Stay On Track', 'Reach Top Orbit'],
    'Mastery belongs to the student who keeps circling back.',
    ['कमजोर विषय को हर हफ्ते कम से कम दो बार दोहराएं।', 'मॉक टेस्ट को डर नहीं, सुधार का मौका समझें।', 'लक्ष्य से नज़र न हटाएं।'],
    'Top performers do not read magic books—they simply orbit the fundamentals more consistently than anyone else.',
  ],
  [
    'Success', 32, 'domino-chain',
    'First Domino — Start The Winning Chain',
    'Winning Chain',
    'एक सही कदम · पूरी किस्मत बदल देता है',
    ['Push First Domino', 'Build Early Speed', 'Watch Limits Fall', 'Victory Cascades'],
    'One focused hour today triggers a hundred future wins.',
    ['सबसे कठिन काम सुबह पहले निपटाएं।', 'एक लक्ष्य पूरा होते ही आत्मविश्वास दोगुना होता है।', 'गति बनाए रखें।'],
    'Success rarely happens all at once. Knock down the single most important chapter today and momentum carries the rest.',
  ],
  [
    'Success', 24, 'compass-path',
    'Choose Your North — Goal Clarity',
    'True North',
    'सही दिशा · आधी जीत वहीं तय है',
    ['Set True North', 'Cut Wrong Turns', 'Walk With Purpose', 'Claim Your Goal'],
    'Speed means nothing without a clear direction.',
    ['अपना मुख्य लक्ष्य एक पन्ने पर साफ लिखकर रखें।', 'हर दिन उस लक्ष्य की ओर एक ठोस काम करें।', 'भटकाव से दूरी बनाएं।'],
    'When you know exactly why you are studying, saying no to distractions becomes effortless.',
  ],
  [
    'Success', 36, 'ember-forge',
    'Gold Is Forged — Pressure Creates Leaders',
    'Forged In Fire',
    'तपकर ही सोना चमकता है · चमकने का वक्त है',
    ['Embrace The Heat', 'Shape Your Craft', 'Endure The Spark', 'Shine Like Gold'],
    'Pressure never breaks a determined mind—it polishes it.',
    ['परीक्षा के दबाव को ऊर्जा में बदलें।', 'गलतियों से घबराएं नहीं, उन्हें सुधार की भट्टी बनाएं।', 'धैर्य ही चमक लाता है।'],
    'Just like raw iron becomes a sharp blade in the forge, disciplined effort under exam pressure transforms ordinary students into leaders.',
  ],
  [
    'Success', 28, 'wave-momentum',
    'Ride The Winning Wave — Peak Exam Flow',
    'Winning Wave',
    'लगातार मेहनत · सफलता की ऊँची लहर',
    ['Catch The Rhythm', 'Build Strong Crest', 'Flow Past Noise', 'Land On Top'],
    'Momentum turns hard days into effortless victories.',
    ['रोज़ तय समय पर पढ़ने से लय बनती है।', 'लगातार 21 दिन बिना रुके अभ्यास करें।', 'अपनी ऊर्जा सकारात्मक रखें।'],
    'Once your daily routine clicks into rhythm, studying stops feeling like a battle and becomes an unstoppable wave.',
  ],
  [
    'Success', 38, 'lightning-break',
    'Break The Ceiling — Shatter Your Own Limit',
    'Break Limits',
    'अपनी सीमाएं तोड़ो · नाम इतिहास में लिखो',
    ['Feel The Tension', 'Trust Your Prep', 'Strike Right Now', 'New Peak Unlocked'],
    'The only wall between you and greatness is yesterday’s doubt.',
    ['कभी यह न सोचें कि आप किसी से कम हैं।', 'हर टेस्ट में अपने पिछले स्कोर को हराने की कोशिश करें।', 'साहस से शुरुआत करें।'],
    'Every topper once wondered if they were good enough. The difference was deciding to strike forward anyway.',
  ],
  [
    'Success', 40, 'rain-to-sun',
    'After Every Storm — Your Brightest Result',
    'Brightest Dawn',
    'हर रात के बाद सुबह · आपकी जीत पक्की है',
    ['Stand Through Rain', 'Clouds Start Thinning', 'First Golden Ray', 'Celebrate Your Rise'],
    'Hold on a little longer—your sunrise is already on its way.',
    ['असफलताओं को अस्थायी मौसम की तरह देखें।', 'हर मुश्किल दिन आपको अंदर से मजबूत बनाता है।', 'भरोसा रखें और चलते रहें।'],
    'The hardest exams produce the proudest smiles. Stay calm through the storm and step boldly into your golden morning.',
  ],

  // ==================== DISCIPLINE (10) ====================
  [
    'Discipline', 28, 'focus-loop',
    'Daily Discipline Loop — Zero Excuses',
    'Discipline Loop',
    'अनुशासन की ताकत · रोज़ एक ही संकल्प',
    ['Same Hour Daily', 'Deep 45m Block', 'Recall And Review', 'Repeat Tomorrow'],
    'Motivation starts the race; Discipline finishes it.',
    ['मूड का इंतज़ार न करें, तय समय पर किताब खोलें।', 'हर 45 मिनट बाद 5 मिनट का छोटा ब्रेक लें।', 'रात में 5 मिनट का रिवीज़न अनिवार्य रखें।'],
    'Elite students rely on systems, not feelings. Build a repeatable daily loop and success becomes automatic.',
  ],
  [
    'Discipline', 24, 'hourglass-flow',
    'Respect Every Minute — Exam Clock Truth',
    'Time Is Gold',
    'हर मिनट कीमती है · वक्त दोबारा नहीं आता',
    ['Sand Never Stops', 'Guard Golden Hours', 'Act Right Now', 'Own Your Day'],
    'Protect your morning hours like your most precious treasure.',
    ['सुबह के पहले 2 घंटे फोन से दूर रखें।', 'टाइम-टेबल में हर विषय का स्पष्ट समय लिखें।', 'व्यर्थ की बातचीत से बचें।'],
    'Everyone gets the same 24 hours. The ones who win treat every quiet morning minute as irreplaceable.',
  ],
  [
    'Discipline', 32, 'habit-stairs',
    'Build The Routine — Never Miss Twice',
    'Never Miss Twice',
    'दो बार मत चूकना · आदत कभी न टूटने दो',
    ['One Step At A Time', 'Missed? Reset Fast', 'Keep Stairs Lit', 'Iron Discipline'],
    'Missing one day is human; returning the next day is power.',
    ['अगर एक दिन पढ़ाई छूटे तो अगले दिन तुरंत लौट आएं।', 'कम ऊर्जा होने पर भी कम से कम 20 मिनट पढ़ें।', 'निरंतरता ही पहचान है।'],
    'Champions do not quit when they stumble. Their golden rule is simple: never miss two days in a row.',
  ],
  [
    'Discipline', 26, 'distraction-shield',
    'No Phone Rule — Guard Your Study Fortress',
    'No Phone Shield',
    'मोबाइल से दूरी · भविष्य की मजबूती',
    ['Silent Every Ping', 'Raise Your Shield', 'Stay Unbroken', 'Pure Self Control'],
    'Every ignored notification builds stronger willpower.',
    ['पढ़ाई के दौरान फोन दूसरे कमरे में रखें।', 'अनावश्यक ऐप्स की नोटिफिकेशन तुरंत बंद करें।', 'अपने नियंत्रण पर गर्व करें।'],
    'Every buzz steals twenty minutes of focus. Raise your shield during study blocks and watch your speed double.',
  ],
  [
    'Discipline', 30, 'compass-path',
    'Follow The Schedule — Promise To Yourself',
    'Keep Promises',
    'खुद से किया वादा · सबसे बड़ी जिम्मेदारी',
    ['Write Your Plan', 'Lock Your Start', 'Honor Each Hour', 'Self Trust Grows'],
    'Self-respect is built every time you keep a promise to yourself.',
    ['रात को सोने से पहले अगले दिन के 3 लक्ष्य तय करें।', 'छोटे वादे पूरे करने से बड़ा आत्मविश्वास जागता है।', 'ईमानदारी सबसे जरूरी है।'],
    'When you consistently follow your own timetable, your mind learns to trust your word.',
  ],
  [
    'Discipline', 35, 'domino-chain',
    '5-Second Launch — Beat Lazy Mornings',
    '5-Second Rule',
    '5-4-3-2-1 और शुरू · आलस का सबसे सरल इलाज',
    ['Count 5 To 1', 'Stand Up Fast', 'Open Page One', 'Flow Takes Over'],
    'Action beats overthinking in less than five seconds.',
    ['आलस आने पर उल्टी गिनती 5-4-3-2-1 करें।', 'बिस्तर से तुरंत उठकर चेहरे पर पानी मारें।', 'पहला प्रश्न हल करते ही आलस भाग जाएगा।'],
    'The hardest part of any study session is starting. Use the five-second countdown to defeat hesitation immediately.',
  ],
  [
    'Discipline', 29, 'orbit-mastery',
    'Morning Ritual — Win Before 8 AM',
    'Win Before 8 AM',
    'सुबह की जीत · पूरा दिन शानदार बनाती है',
    ['Wake On First Ring', 'Water & Sunlight', 'First Study Win', 'Day Is Yours'],
    'Win your first two hours and the entire day follows.',
    ['अलार्म के पहले ही मिनट में उठने की आदत डालें।', 'सुबह का समय कठिन विषयों को दें।', 'शुरुआती जीत पूरे दिन ऊर्जा देती है।'],
    'Calm early mornings offer zero noise and maximum brain clarity. Claim your day before the world wakes up.',
  ],
  [
    'Discipline', 36, 'ember-forge',
    'Hard Choice First — Easy Life Later',
    'Hard Choice First',
    'कठिन रास्ता चुनो · भविष्य आसान होगा',
    ['Choose Hard Now', 'Build Inner Steel', 'Skip Cheap Comfort', 'Earn Real Freedom'],
    'Easy choices build a hard life; hard choices build a proud one.',
    ['मनोरंजन को पढ़ाई का इनाम बनाएं, शुरुआत नहीं।', 'मुश्किल सवाल पहले हल करने की हिम्मत रखें।', 'आज का त्याग कल का सुख है।'],
    'Every time you choose the textbook over instant scrolling, you invest directly in your future freedom.',
  ],
  [
    'Discipline', 22, 'tunnel-vision',
    'Zero Excuse Mode — Just Open The Book',
    'Zero Excuses',
    'कोई बहाना नहीं · सिर्फ काम पर ध्यान',
    ['Drop All Excuses', 'Lock The Desk', 'Solve Next Ten', 'Progress Locked'],
    'Excuses protect comfort; effort builds character.',
    ['थकान, मौसम या मूड को बहाना न बनने दें।', 'केवल आज के टारगेट पर फोकस रखें।', 'छोटी शुरुआत हमेशा बेहतर है।'],
    'Results never ask about your excuses. Close the noise, pick up your pen, and solve the next question.',
  ],
  [
    'Discipline', 40, 'summit-dawn',
    '100 Honest Days — Transform Your Life',
    '100 Honest Days',
    'सौ ईमानदार दिन · पूरी कहानी बदल सकते हैं',
    ['Day One Starts', 'Middle Tests Will', 'Habit Turns Solid', 'New You Arrives'],
    'One hundred disciplined days can rewrite your entire destiny.',
    ['कैलेंडर पर हर ईमानदार दिन पर टिक लगाएं।', 'महीने के अंत में अपनी प्रगति खुद देखें।', 'अपने सफर के प्रति वफादार रहें।'],
    'You do not need ten years to change your future—just one hundred honest, distraction-free days stacked back to back.',
  ],

  // ==================== MOTIVATION (10) ====================
  [
    'Motivation', 30, 'ember-forge',
    'Light The Fire Inside — Never Wait For Cheers',
    'Fire Within',
    'अंदर की आग जगाओ · किसी के सहारे मत रुको',
    ['Spark Your Why', 'Feed The Flame', 'Burn Every Fear', 'Stand Unstoppable'],
    'Be your own spark on days when nobody claps for you.',
    ['अपने माता-पिता के चेहरे की मुस्कान याद रखें।', 'बाहरी तारीफ से ज़्यादा अपनी अंदरूनी इच्छाशक्ति जगाएं।', 'कभी हार न मानें।'],
    'External cheers fade fast. Ignite the quiet fire inside your heart and nothing can stop your climb.',
  ],
  [
    'Motivation', 26, 'lightning-break',
    'Wake Up & Attack Your Goals',
    'Attack The Goal',
    'उठो और लक्ष्य पर वार करो · आज ही का दिन है',
    ['Rise With Energy', 'Target The Goal', 'Strike With Focus', 'Own The Moment'],
    'Today is the day your future self will thank you for.',
    ['कल पर कोई भी महत्वपूर्ण टॉपिक न टालें।', 'पूरी ऊर्जा और जोश के साथ पढ़ाई में जुट जाएं।', 'खुद पर पूरा भरोसा रखें।'],
    'Waiting for a perfect Monday wastes months. Wake up with courage and make today count.',
  ],
  [
    'Motivation', 34, 'summit-dawn',
    'Make Your Parents Proud — Ultimate Why',
    'Make Them Proud',
    'माता-पिता का सपना · आपकी सबसे बड़ी ताकत',
    ['Remember Their Hope', 'Carry Their Sacrifice', 'Climb Every Hill', 'Make Them Smile'],
    'Let your parents’ quiet sacrifices become your loudest engine.',
    ['जब भी मन भटके, अपने परिवार की मेहनत याद करें।', 'अपनी सफलता से उनके जीवन में खुशियाँ लाएं।', 'ईमानदारी ही सबसे बड़ा सम्मान है।'],
    'No lecture on earth is stronger than remembering the quiet sacrifices behind your books.',
  ],
  [
    'Motivation', 28, 'wave-momentum',
    'Believe Before Proof — Self Confidence Rise',
    'Believe First',
    'नतीजे से पहले विश्वास · यही विजेता की सोच है',
    ['Trust Your Spark', 'Speak With Courage', 'Build Real Proof', 'Stand Tall Today'],
    'You must believe you belong at the top before the world sees it.',
    ['अपने मन से "मुझसे नहीं होगा" शब्द हटा दें।', 'खुद से सकारात्मक बात करना शुरू करें।', 'हर छोटी जीत का सम्मान करें।'],
    'Confidence grows when action meets belief. Step onto the field knowing you have the capacity to master it.',
  ],
  [
    'Motivation', 32, 'constellation',
    'Dream Big, Study Smart — Limitless Sky',
    'Limitless Sky',
    'बड़े सपने देखो · ऊँची उड़ान भरो',
    ['Aim For Stars', 'Map Every Step', 'Stay Brave Daily', 'Touch Your Sky'],
    'Never shrink your dreams to fit your present fears.',
    ['बड़े लक्ष्य के लिए छोटी रोज़ाना योजना बनाएं।', 'डर को आगे बढ़ने के संकेत की तरह लें।', 'नया सीखने की भूख बनाए रखें।'],
    'Your current marks do not limit your future height. Keep dreaming boldly and backing it up with smart effort.',
  ],
  [
    'Motivation', 24, 'domino-chain',
    'Start Before Ready — Courage Beats Doubt',
    'Start Now',
    'तैयारी पूरी होने का इंतज़ार मत करो · अभी शुरू करो',
    ['Doubt Holds Back', 'Take Step One', 'Fear Shrinks Fast', 'Momentum Wins'],
    'Start messy, stay consistent, and grow unstoppable.',
    ['संपूर्ण योजना के बजाय अभी पहला कदम उठाएं।', 'काम शुरू होते ही डर अपने आप कम होता है।', 'आगे बढ़ते रहें।'],
    'No one feels 100% ready at the start line. Courage simply means taking the first step anyway.',
  ],
  [
    'Motivation', 36, 'rain-to-sun',
    'Your Comeback Story Starts Tonight',
    'Comeback Story',
    'आपकी वापसी · सबसे शानदार होगी',
    ['Leave Past Behind', 'Stand Back Up', 'Rise Even Stronger', 'Inspire Everyone'],
    'A setback is only the setup for an unforgettable comeback.',
    ['पिछली असफलताओं को सीख में बदलें, बोझ में नहीं।', 'आज रात से नई ऊर्जा के साथ शुरुआत करें।', 'अपनी कहानी खुद लिखें।'],
    'Everyone loves a comeback story. Wipe the slate clean, lock your focus, and show what you are truly made of.',
  ],
  [
    'Motivation', 30, 'focus-loop',
    'Stay Hungry For Knowledge — Never Settle',
    'Stay Hungry',
    'सीखने की भूख · आपको सबसे अलग बनाएगी',
    ['Ask Better Questions', 'Practice One More', 'Keep Fuel High', 'Outgrow Yesterday'],
    'Hunger for growth turns ordinary hours into mastery.',
    ['रटने के बजाय विषय को गहराई से समझें।', 'हर दिन कम से कम एक नया कॉन्सेप्ट सीखें।', 'कभी संतुष्ट होकर न रुकें।'],
    'The student who stays genuinely curious always outpaces the student who studies just to finish a chapter.',
  ],
  [
    'Motivation', 38, 'orbit-mastery',
    'You Were Built For Hard Things',
    'Built For More',
    'आप कठिन चुनौतियों के लिए बने हैं · आगे बढ़ो',
    ['Feel Your Strength', 'Face The Big Exam', 'Push Past Tired', 'Claim Your Crown'],
    'Tough chapters exist to prove how strong you really are.',
    ['चुनौती से डरें नहीं, उसका डटकर सामना करें।', 'मुश्किल समय ही आपको असली ताकत देता है।', 'आखिरी मिनट तक लड़ें।'],
    'Do not wish for easier papers—build a sharper, braver, better-prepared mind.',
  ],
  [
    'Motivation', 40, 'habit-stairs',
    'Every Champion Was Once A Beginner',
    'Once A Beginner',
    'हर विजेता कभी शुरुआत में कमजोर था · लगे रहो',
    ['Zero To One', 'Keep Climbing Up', 'Earn Every Level', 'Become A Legend'],
    'Do not compare your chapter 1 with someone else’s chapter 20.',
    ['दूसरों की रफ्तार से अपनी तुलना बंद करें।', 'केवल अपनी कल की तैयारी से बेहतर करें।', 'हर कदम मायने रखता है।'],
    'The toppers you admire once stumbled over the exact same formulas you are practicing today. Keep climbing.',
  ],

  // ==================== STRUGGLE (10) ====================
  [
    'Struggle', 32, 'rain-to-sun',
    'Heavy Rain Never Lasts Forever',
    'Storm Passes',
    'कठिन दिन हमेशा नहीं रहते · सब्र रखो',
    ['Rain Falls Hard', 'Hold Your Ground', 'Light Breaks Through', 'Peace Returns'],
    'Even the longest storm eventually runs out of rain.',
    ['तनाव होने पर गहरी सांस लें और शांत रहें।', 'समस्या को एक पन्ने पर लिखकर छोटा करें।', 'हर मुश्किल वक्त गुजर जाता है।'],
    'When pressure feels heavy, remind yourself that rough phases are temporary seasons—not your permanent home.',
  ],
  [
    'Struggle', 28, 'ember-forge',
    'Pain Today, Pride Tomorrow',
    'Pain To Pride',
    'आज का संघर्ष · कल का गर्व बनेगा',
    ['Silent Late Nights', 'Heavy Tired Eyes', 'Steel Will Forged', 'Proud Tomorrow'],
    'Temporary struggle buys lifelong confidence.',
    ['आज की कठिन पढ़ाई कल का आसान भविष्य है।', 'हर बार हार न मानने पर आप और मजबूत होते हैं।', 'मुस्कान के साथ डटे रहें।'],
    'The late nights that ache today become the proud stories you tell with a calm smile tomorrow.',
  ],
  [
    'Struggle', 34, 'lightning-break',
    'Failed Test? Rise Stronger Than Before',
    'Rise After Fail',
    'कम नंबर अंत नहीं · नई शुरुआत है',
    ['Accept The Score', 'Find Exact Gaps', 'Fix One By One', 'Score Jumps High'],
    'A low mock score is a map, never a verdict.',
    ['गलत सवालों के लिए अलग मिस्टेक नोटबुक बनाएं।', 'कम नंबर पर निराश न होकर कारण पहचानें।', 'अगले टेस्ट में सुधार साफ दिखेगा।'],
    'One disappointing paper hurts, yet it teaches ten times more than an easy test if you review it honestly.',
  ],
  [
    'Struggle', 30, 'summit-dawn',
    'Walk Alone When Needed — Lone Climber',
    'Walk Strong',
    'अकेले चलना सीखो · भीड़ शिखर पर नहीं मिलती',
    ['Quiet Empty Path', 'No Crowd Around', 'Stronger Every Step', 'Reach Alone First'],
    'The climb to the top is often quiet, and always worth it.',
    ['दोस्तों की भीड़ के बजाय सही लक्ष्य को चुनें।', 'अकेले पढ़ाई करने की ताकत विकसित करें।', 'आप खुद के लिए पर्याप्त हैं।'],
    'Do not fear walking alone during exam prep. Quiet solitude sharpens focus faster than noisy company.',
  ],
  [
    'Struggle', 26, 'lotus-calm',
    'Bloom In Mud — Stay Calm Under Pressure',
    'Bloom In Mud',
    'कीचड़ में कमल · मुश्किलों में खिलना सीखो',
    ['Steady Your Breath', 'Ignore The Mud', 'Open One Petal', 'Rise Pure & Strong'],
    'Your surroundings do not decide how brightly you bloom.',
    ['सुबह 5 मिनट शांत बैठकर मन स्थिर करें।', 'घर या बाहर के शोर को पढ़ाई पर हावी न होने दें।', 'अपनी शांति की रक्षा करें।'],
    'Just as the lotus rises spotless above muddy water, a calm student rises strong above tough circumstances.',
  ],
  [
    'Struggle', 36, 'hourglass-flow',
    'Patience In Dark Months — Roots Grow Deep',
    'Grow Deep Roots',
    'अंधेरे महीनों में धैर्य · जड़ें गहरी होती हैं',
    ['Slow Quiet Days', 'Zero Fast Proof', 'Roots Anchor Deep', 'Stand Unshaken'],
    'Results look sudden only because growth happens underground.',
    ['तुरंत फल की चिंता छोड़कर मेहनत पर ध्यान दें।', 'लंबे समय की तैयारी में धैर्य सबसे बड़ा हथियार है।', 'खुद को समय दें।'],
    'Seeds stay hidden in dark soil long before the first leaf appears. Trust the unseen progress inside your mind.',
  ],
  [
    'Struggle', 29, 'compass-path',
    'Lost & Confused? Reset Just One Step',
    'Reset One Step',
    'उलझन में हो? सिर्फ अगला एक कदम देखो',
    ['Pause The Panic', 'Pick One Chapter', 'Finish It Clean', 'Clarity Returns'],
    'You never need to climb the whole mountain in one breath.',
    ['जब सिलेबस बड़ा लगे तो बस एक टॉपिक चुनें।', 'पूरी रात की चिंता छोड़कर अगले 30 मिनट देखें।', 'कदम-दर-कदम सब हल हो जाता है।'],
    'Overwhelm fades the moment you shrink your view from the whole syllabus to one single manageable page.',
  ],
  [
    'Struggle', 38, 'wave-momentum',
    'Fight Self-Doubt — Silence Inner Critic',
    'Beat Self-Doubt',
    'खुद पर शक छोड़ो · अपनी ताकत पहचानो',
    ['Doubt Waves Hit', 'Stay Anchored Deep', 'Wave Passes By', 'You Still Stand'],
    'Your doubts are just noise passing across a much stronger mind.',
    ['डर के विचारों को तथ्य न मानें।', 'अपनी पुरानी सफलताओं को कागज़ पर लिखकर पढ़ें।', 'अभ्यास से डर खुद मिटता है।'],
    'Every student hears whispers of doubt before a big exam. Let them pass like waves while you keep working.',
  ],
  [
    'Struggle', 24, 'domino-chain',
    'Carry On Tired Days — Keep One Brick',
    'Keep One Brick',
    'थके दिनों में भी रुको मत · एक ईंट तो रखो',
    ['Energy Is Low', 'Do Ten Questions', 'Chain Stays Alive', 'Full Speed Returns'],
    'Even ten honest minutes keep your struggle turning into victory.',
    ['बुरी तबीयत या थकान में हल्का रिवीज़न करें।', 'शून्य दिन से बेहतर है छोटा ईमानदार प्रयास।', 'चेन कभी टूटने न दें।'],
    'Tough days test character more than easy days. Place just one small brick today and keep moving forward.',
  ],
  [
    'Struggle', 40, 'constellation',
    'Scars Turn Into Stars — Own Your Story',
    'Scars To Stars',
    'हर चोट एक तारा बनती है · संघर्ष पर गर्व करो',
    ['Remember Each Test', 'Connect The Lessons', 'Glow From Within', 'Brightest Story'],
    'Every battle you survive becomes a light for your future.',
    ['अपनी कठिनाइयों से शर्माएं नहीं, उनसे सीखें।', 'संघर्ष से पाई जीत हमेशा सबसे मधुर होती है।', 'आगे बढ़ते रहें।'],
    'One day you will look back at these sleepless nights with deep pride and realize they shaped your strongest self.',
  ],

  // ==================== FOCUS (10) ====================
  [
    'Focus', 24, 'tunnel-vision',
    'Tunnel Vision — Lock On One Single Goal',
    'Tunnel Vision',
    'एक लक्ष्य एक दृष्टि · बाकी सब धुंधला करो',
    ['Narrow Your Sight', 'Block Side Noise', 'Lock The Center', 'Hit Bullseye'],
    'Deep focus turns four hours of study into one sharp hour.',
    ['एक बार में केवल एक विषय और एक किताब रखें।', 'बार-बार विषय बदलने की आदत बंद करें।', 'लक्ष्य केंद्र में रखें।'],
    'Multitasking fractures memory. Enter tunnel vision on a single chapter until it clicks completely.',
  ],
  [
    'Focus', 28, 'distraction-shield',
    'Distraction Shield — Zero Tab Switching',
    'Shield Mode',
    'भटकाव का कवच · अपनी एकाग्रता बचाओ',
    ['Close Extra Tabs', 'Seal The Bubble', 'Deflect The Noise', 'Pure Deep Work'],
    'Guard your attention—it is your highest superpower.',
    ['ऑनलाइन क्लास के समय केवल वही विंडो खुली रखें।', 'पढ़ाई के दौरान चैट या शॉर्ट्स बिल्कुल न खोलें।', 'मन भटके तो धीरे से वापस लाएं।'],
    'Every time you switch tabs, your brain loses minutes rebuilding concentration. Keep your shield locked tight.',
  ],
  [
    'Focus', 20, 'lotus-calm',
    '60-Second Calm Reset — Clear Your Mind',
    'Calm Mind Reset',
    'मन शांत करो · एकाग्रता तुरंत लौटेगी',
    ['Breathe In Slow', 'Hold With Peace', 'Let Noise Fade', 'Sharp Mind Ready'],
    'A calm mind absorbs twice as fast as a rushed mind.',
    ['पढ़ाई से पहले 5 बार लंबी गहरी सांस लें।', 'कंधे ढीले छोड़ें और आँखें हल्के से बंद करें।', 'शांत मन से शुरुआत करें।'],
    'Before diving into tough equations, spend one quiet minute resetting your breath and clearing mental clutter.',
  ],
  [
    'Focus', 30, 'focus-loop',
    'Pomodoro Flow — 45 Minutes Unbroken',
    '45m Deep Loop',
    '45 मिनट गहरा ध्यान · फिर छोटा आराम',
    ['Set Clear Timer', 'Zero Breaks Inside', 'Active Recall End', 'Recharge 5 Mins'],
    'Short intense focus blocks beat long distracted hours.',
    ['टाइमर लगाकर बिना उठे 45 मिनट पढ़ें।', 'अंत में मुख्य बिंदु बिना देखे लिखकर जांचें।', 'ब्रेक में फोन के बजाय पानी पिएं।'],
    'Giving your brain a clear finish line unlocks sharper speed, stronger recall, and zero burnout.',
  ],
  [
    'Focus', 32, 'hourglass-flow',
    'Golden Hour Study — Protect Peak Brain',
    'Golden Hour',
    'दिमाग का सबसे तेज समय · उसे व्यर्थ न जाने दो',
    ['Find Peak Hour', 'Tackle Hardest Topic', 'Guard Every Second', 'Double Retention'],
    'Give your sharpest hours to your hardest chapters.',
    ['पहचानें कि दिन में आपका दिमाग सबसे शांत कब रहता है।', 'उस समय कठिन गणित या कॉन्सेप्ट पढ़ें।', 'आसान काम शाम के लिए रखें।'],
    'Not every hour has equal energy. Match your sharpest brain window with your toughest exam subject.',
  ],
  [
    'Focus', 26, 'constellation',
    'Active Recall Power — Lock Memory Deep',
    'Active Recall',
    'बार-बार पढ़ने से नहीं · याद करने से पक्का होता है',
    ['Close The Book', 'Pull From Memory', 'Check Weak Links', 'Memory Locked'],
    'Testing yourself once beats rereading the page five times.',
    ['हर पन्ना पढ़कर उसे अपने शब्दों में दोहराएं।', 'खुद से छोटे प्रश्न पूछकर उत्तर लिखें।', 'गलतियाँ तुरंत सुधारें।'],
    'Passive reading feels easy but fades fast. Active recall strengthens the neural stars inside your brain.',
  ],
  [
    'Focus', 34, 'compass-path',
    'Clear Desk, Clear Mind — Study Setup',
    'Clear Desk',
    'साफ मेज़ साफ दिमाग · तुरंत ध्यान लगेगा',
    ['Remove Clutter', 'Keep One Book', 'Bright Calm Light', 'Enter Flow Fast'],
    'A tidy table teaches your brain to think cleanly.',
    ['टेबल पर केवल ज़रूरी किताब और पेन रखें।', 'पढ़ाई के लिए अच्छी रोशनी चुनें।', 'बैकपैक और फोन नज़र से दूर रखें।'],
    'Visual clutter pulls attention silently. Clearing your desk takes two minutes and saves hours of focus.',
  ],
  [
    'Focus', 36, 'orbit-mastery',
    'Single Task Rule — One Goal Per Hour',
    'One Task Rule',
    'एक घंटे में एक काम · सबसे तेज़ तरीका',
    ['Pick Single Task', 'Silence Everything', 'Complete 100%', 'Move To Next'],
    'Finished beats half-done every single time.',
    ['आधा-अधूरा तीन काम करने से बेहतर है एक पूरा करें।', 'पूरा होते ही अगले लक्ष्य पर जाएं।', 'गुणवत्ता पर ध्यान दें।'],
    'Finish one chapter completely before touching the next. Deep completion builds genuine exam confidence.',
  ],
  [
    'Focus', 22, 'wave-momentum',
    'Silent Flow State — Lose Track Of Time',
    'Flow State',
    'गहरी एकाग्रता की लय · पढ़ाई आसान लगेगी',
    ['Start Smoothly', 'Drop The Clock', 'Merge With Task', 'Effortless Speed'],
    'When you dive deep enough, studying feels quiet and natural.',
    ['शुरुआती 10 मिनट बिना रुके ध्यान लगाए रखें।', 'उसके बाद मन खुद गहराई में डूब जाता है।', 'शांति का आनंद लें।'],
    'Flow state arrives right after you survive the first ten restless minutes. Stay seated and let the rhythm carry you.',
  ],
  [
    'Focus', 38, 'lightning-break',
    'Digital Detox — Reclaim Your Brain Power',
    'Brain Detox',
    'डिजिटल शोर बंद · दिमाग की असली शक्ति जगाओ',
    ['Pause Endless Reels', 'Rest Your Dopamine', 'Sharpen Attention', 'Think Crystal Clear'],
    'Protect your mind from cheap noise to unlock brilliant thinking.',
    ['सोने से 1 घंटा पहले स्क्रीन बंद कर दें।', 'सुबह उठते ही सोशल मीडिया न खोलें।', 'किताबों के साथ दोस्ती बढ़ाएं।'],
    'Short-form scrolling trains the brain to expect constant noise. Step back and watch your deep focus bounce back sharply.',
  ],
];

export const ANIMATION_PACK_SPECS: AnimationSpec[] = RAW_SEEDS.map((raw, idx) => {
  const [subCategory, durationSeconds, preset, title, shortTitle, subtitle, scenes, quote, highlights, body] = raw;
  const catCountBefore = RAW_SEEDS.slice(0, idx).filter((r) => r[0] === subCategory).length;
  const palettes = CATEGORY_PALETTES[subCategory];
  const palette = palettes[catCountBefore % palettes.length];
  const clampedDuration = Math.min(40, Math.max(20, Math.round(durationSeconds)));

  return {
    id: `anim-pack-${String(idx + 1).padStart(2, '0')}`,
    order: idx,
    subCategory,
    title,
    shortTitle,
    subtitle,
    durationSeconds: clampedDuration,
    preset,
    palette,
    scenes,
    quote,
    highlights,
    body,
  };
});

const SPEC_BY_ID = new Map<string, AnimationSpec>(
  ANIMATION_PACK_SPECS.map((spec) => [spec.id, spec])
);

export function getAnimationSpecById(id?: string): AnimationSpec | undefined {
  if (!id) return undefined;
  return SPEC_BY_ID.get(id);
}

export function formatAnimationDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${mins}:${String(rem).padStart(2, '0')}`;
}

function escXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildSceneSvgMotif(preset: BharteaAnimationPreset, p: AnimationPalette): string {
  const { primary, secondary, accent } = p;
  switch (preset) {
    case 'summit-dawn':
      return `<circle cx="430" cy="145" r="56" fill="${primary}" fill-opacity="0.22"/><circle cx="430" cy="145" r="32" fill="${primary}" fill-opacity="0.88"/><path d="M180 290 L300 170 L395 250 L470 150 L585 290 Z" fill="${secondary}" fill-opacity="0.34"/><path d="M235 290 L365 155 L495 290 Z" fill="${accent}" fill-opacity="0.16"/><path d="M365 155 L365 126 L388 135 L365 144" stroke="${accent}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
    case 'habit-stairs':
      return `<rect x="240" y="246" width="58" height="40" rx="5" fill="${secondary}" fill-opacity="0.38"/><rect x="304" y="212" width="58" height="74" rx="5" fill="${secondary}" fill-opacity="0.52"/><rect x="368" y="178" width="58" height="108" rx="5" fill="${primary}" fill-opacity="0.72"/><rect x="432" y="142" width="58" height="144" rx="5" fill="${primary}" fill-opacity="0.92"/><circle cx="461" cy="116" r="14" fill="${accent}"/>`;
    case 'hourglass-flow':
      return `<path d="M370 76 H490 L446 176 L490 276 H370 L414 176 Z" fill="${primary}" fill-opacity="0.16" stroke="${primary}" stroke-width="4" stroke-linejoin="round"/><path d="M396 102 H464 L430 162 Z" fill="${primary}" fill-opacity="0.78"/><path d="M396 254 H464 L430 210 Z" fill="${secondary}" fill-opacity="0.82"/><line x1="430" y1="168" x2="430" y2="210" stroke="${accent}" stroke-width="3" stroke-dasharray="4 6"/>`;
    case 'tunnel-vision':
      return `<rect x="260" y="64" width="340" height="232" rx="18" fill="none" stroke="${secondary}" stroke-width="2" stroke-opacity="0.32"/><rect x="300" y="92" width="260" height="176" rx="14" fill="none" stroke="${primary}" stroke-width="2.5" stroke-opacity="0.5"/><rect x="342" y="120" width="176" height="120" rx="10" fill="none" stroke="${primary}" stroke-width="3" stroke-opacity="0.72"/><rect x="384" y="148" width="92" height="64" rx="8" fill="${primary}" fill-opacity="0.22" stroke="${accent}" stroke-width="2.5"/><circle cx="430" cy="180" r="10" fill="${accent}"/>`;
    case 'rain-to-sun':
      return `<circle cx="472" cy="118" r="52" fill="${primary}" fill-opacity="0.24"/><circle cx="472" cy="118" r="28" fill="${primary}" fill-opacity="0.9"/><g stroke="${secondary}" stroke-width="3" stroke-linecap="round" stroke-opacity="0.62"><line x1="290" y1="90" x2="262" y2="148"/><line x1="335" y1="115" x2="307" y2="173"/><line x1="380" y1="95" x2="352" y2="153"/><line x1="320" y1="196" x2="292" y2="254"/><line x1="370" y1="204" x2="342" y2="262"/></g>`;
    case 'constellation':
      return `<g stroke="${primary}" stroke-width="2" stroke-opacity="0.55"><line x1="285" y1="120" x2="370" y2="95"/><line x1="370" y1="95" x2="438" y2="165"/><line x1="438" y1="165" x2="532" y2="112"/><line x1="438" y1="165" x2="486" y2="250"/><line x1="370" y1="95" x2="320" y2="220"/><line x1="320" y1="220" x2="486" y2="250"/></g><g fill="${accent}"><circle cx="285" cy="120" r="6"/><circle cx="370" cy="95" r="8" fill="${primary}"/><circle cx="438" cy="165" r="9"/><circle cx="532" cy="112" r="7" fill="${secondary}"/><circle cx="486" cy="250" r="6"/><circle cx="320" cy="220" r="7" fill="${primary}"/></g>`;
    case 'ember-forge':
      return `<circle cx="430" cy="186" r="86" fill="${secondary}" fill-opacity="0.18"/><path d="M430 92 L486 188 L430 258 L374 188 Z" fill="${primary}" fill-opacity="0.82" stroke="${accent}" stroke-width="2.5"/><path d="M430 124 L462 186 L430 228 L398 186 Z" fill="${accent}" fill-opacity="0.85"/><g fill="${primary}"><circle cx="348" cy="112" r="5"/><circle cx="512" cy="128" r="6"/><circle cx="496" cy="86" r="4"/><circle cx="364" cy="80" r="3.5"/></g>`;
    case 'compass-path':
      return `<circle cx="430" cy="176" r="86" fill="none" stroke="${primary}" stroke-width="3" stroke-opacity="0.58"/><circle cx="430" cy="176" r="64" fill="${primary}" fill-opacity="0.12" stroke="${secondary}" stroke-width="2" stroke-dasharray="8 8"/><path d="M430 98 L452 176 L430 254 L408 176 Z" fill="${primary}" fill-opacity="0.25"/><path d="M430 98 L448 176 L430 184 L412 176 Z" fill="${accent}"/><circle cx="430" cy="176" r="9" fill="${secondary}"/>`;
    case 'lotus-calm':
      return `<circle cx="430" cy="210" r="92" fill="${primary}" fill-opacity="0.14"/><ellipse cx="430" cy="188" rx="28" ry="68" fill="${primary}" fill-opacity="0.82"/><ellipse cx="388" cy="200" rx="24" ry="56" transform="rotate(-28 388 200)" fill="${secondary}" fill-opacity="0.64"/><ellipse cx="472" cy="200" rx="24" ry="56" transform="rotate(28 472 200)" fill="${secondary}" fill-opacity="0.64"/><ellipse cx="352" cy="222" rx="20" ry="44" transform="rotate(-54 352 222)" fill="${accent}" fill-opacity="0.34"/><ellipse cx="508" cy="222" rx="20" ry="44" transform="rotate(54 508 222)" fill="${accent}" fill-opacity="0.34"/>`;
    case 'wave-momentum':
      return `<path d="M160 220 C250 120 350 265 445 160 C505 95 555 150 640 120" fill="none" stroke="${primary}" stroke-width="6" stroke-linecap="round"/><path d="M160 252 C255 165 360 288 455 190 C520 128 570 185 640 160" fill="none" stroke="${secondary}" stroke-width="4" stroke-linecap="round" stroke-opacity="0.72"/><circle cx="445" cy="160" r="10" fill="${accent}"/>`;
    case 'lightning-break':
      return `<circle cx="430" cy="176" r="88" fill="${primary}" fill-opacity="0.18"/><path d="M454 68 L374 188 H426 L402 288 L494 156 H440 Z" fill="${primary}" stroke="${accent}" stroke-width="2.5" stroke-linejoin="round"/>`;
    case 'orbit-mastery':
      return `<circle cx="430" cy="176" r="96" fill="none" stroke="${primary}" stroke-width="3" stroke-opacity="0.45"/><circle cx="430" cy="176" r="66" fill="none" stroke="${secondary}" stroke-width="3" stroke-dasharray="10 10" stroke-opacity="0.7"/><circle cx="430" cy="176" r="24" fill="${primary}" fill-opacity="0.88"/><circle cx="516" cy="134" r="11" fill="${accent}"/><circle cx="372" cy="212" r="8" fill="${secondary}"/>`;
    case 'domino-chain':
      return `<rect x="266" y="182" width="24" height="96" rx="4" transform="rotate(14 278 230)" fill="${secondary}" fill-opacity="0.42"/><rect x="322" y="168" width="26" height="106" rx="4" transform="rotate(10 335 221)" fill="${secondary}" fill-opacity="0.62"/><rect x="380" y="148" width="28" height="122" rx="4" transform="rotate(6 394 209)" fill="${primary}" fill-opacity="0.78"/><rect x="442" y="122" width="32" height="146" rx="5" fill="${primary}" fill-opacity="0.95"/><rect x="504" y="102" width="34" height="166" rx="5" fill="${accent}" fill-opacity="0.9"/>`;
    case 'distraction-shield':
      return `<circle cx="430" cy="176" r="98" fill="none" stroke="${primary}" stroke-width="2.5" stroke-opacity="0.32"/><circle cx="430" cy="176" r="74" fill="none" stroke="${secondary}" stroke-width="3" stroke-opacity="0.58"/><polygon points="430,104 494,140 494,212 430,248 366,212 366,140" fill="${primary}" fill-opacity="0.22" stroke="${accent}" stroke-width="3.5"/><circle cx="430" cy="176" r="14" fill="${accent}"/>`;
    case 'focus-loop':
    default:
      return `<circle cx="430" cy="176" r="96" fill="none" stroke="${primary}" stroke-width="2.5" stroke-opacity="0.3"/><path d="M430 80 A96 96 0 1 1 344 218" fill="none" stroke="${primary}" stroke-width="8" stroke-linecap="round"/><circle cx="430" cy="176" r="64" fill="none" stroke="${secondary}" stroke-width="3" stroke-dasharray="10 12" stroke-opacity="0.68"/><circle cx="430" cy="176" r="24" fill="${accent}" fill-opacity="0.92"/>`;
  }
}

export function buildAnimationThumbDataUrl(spec: AnimationSpec): string {
  const { palette: p } = spec;
  const motif = buildSceneSvgMotif(spec.preset, p);
  const badge = escXml(spec.subCategory.toUpperCase());
  const shortTitle = escXml(spec.shortTitle);
  const dur = formatAnimationDuration(spec.durationSeconds);

  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360" width="640" height="360">` +
    `<defs>` +
    `<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">` +
    `<stop offset="0%" stop-color="${p.bgTop}"/>` +
    `<stop offset="100%" stop-color="${p.bgBottom}"/>` +
    `</linearGradient>` +
    `<radialGradient id="glow" cx="68%" cy="48%" r="55%">` +
    `<stop offset="0%" stop-color="${p.primary}" stop-opacity="0.32"/>` +
    `<stop offset="100%" stop-color="${p.primary}" stop-opacity="0"/>` +
    `</radialGradient>` +
    `<linearGradient id="shade" x1="0" y1="0" x2="0" y2="1">` +
    `<stop offset="0%" stop-color="#000" stop-opacity="0.06"/>` +
    `<stop offset="65%" stop-color="#000" stop-opacity="0.18"/>` +
    `<stop offset="100%" stop-color="#000" stop-opacity="0.72"/>` +
    `</linearGradient>` +
    `</defs>` +
    `<rect width="640" height="360" fill="url(#bg)"/>` +
    `<rect width="640" height="360" fill="url(#glow)"/>` +
    motif +
    `<rect width="640" height="360" fill="url(#shade)"/>` +
    `<rect x="24" y="22" width="${Math.max(88, badge.length * 10.5 + 24)}" height="32" rx="16" fill="#000" fill-opacity="0.52" stroke="${p.primary}" stroke-opacity="0.65" stroke-width="1.5"/>` +
    `<text x="38" y="43" fill="${p.accent}" font-family="system-ui,-apple-system,sans-serif" font-size="13" font-weight="800" letter-spacing="1.4">${badge}</text>` +
    `<text x="24" y="324" fill="#ffffff" font-family="system-ui,-apple-system,sans-serif" font-size="30" font-weight="800" letter-spacing="-0.4">${shortTitle}</text>` +
    `<rect x="536" y="298" width="80" height="36" rx="10" fill="#000" fill-opacity="0.68" stroke="#ffffff" stroke-opacity="0.22" stroke-width="1.2"/>` +
    `<text x="576" y="322" text-anchor="middle" fill="#ffffff" font-family="system-ui,-apple-system,sans-serif" font-size="17" font-weight="800">${dur}</text>` +
    `</svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function createAnimationPackItems(): BharteaItem[] {
  const baseTs = 1766600000000;
  return ANIMATION_PACK_SPECS.map((spec) => ({
    id: spec.id,
    category: 'animation',
    subCategory: spec.subCategory,
    kind: 'article',
    sourceType: 'url',
    title: spec.title,
    subtitle: spec.subtitle,
    body: spec.body,
    highlights: [...spec.highlights],
    quote: spec.quote,
    animationPreset: spec.preset,
    durationSeconds: spec.durationSeconds,
    thumbnailUrl: buildAnimationThumbDataUrl(spec),
    hidden: false,
    createdAt: baseTs + spec.order * 1000,
    order: spec.order,
    hasBlob: false,
  }));
}

export interface AnimationStudyPage {
  pageNumber: 1 | 2 | 3;
  badge: string;
  heading: string;
  images: [{ url: string; caption: string }, { url: string; caption: string }];
  leadText: string;
  points: string[];
  callout: string;
}

function buildAnimGuideSvg(
  p: AnimationPalette,
  badge: string,
  title: string,
  sub: string,
  art: string
): string {
  const safeBadge = escXml(badge);
  const safeTitle = escXml(title);
  const safeSub = escXml(sub);
  const pillW = Math.max(88, safeBadge.length * 9.5 + 26);

  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360" width="640" height="360">` +
    `<defs>` +
    `<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${p.bgTop}"/><stop offset="100%" stop-color="${p.bgBottom}"/></linearGradient>` +
    `<radialGradient id="gl" cx="65%" cy="44%" r="54%"><stop offset="0%" stop-color="${p.primary}" stop-opacity="0.3"/><stop offset="100%" stop-color="${p.primary}" stop-opacity="0"/></radialGradient>` +
    `<linearGradient id="sc" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#000" stop-opacity="0.06"/><stop offset="68%" stop-color="#000" stop-opacity="0.22"/><stop offset="100%" stop-color="#000" stop-opacity="0.8"/></linearGradient>` +
    `</defs>` +
    `<rect width="640" height="360" fill="url(#bg)"/>` +
    `<rect width="640" height="360" fill="url(#gl)"/>` +
    art +
    `<rect width="640" height="360" fill="url(#sc)"/>` +
    `<rect x="22" y="20" width="${pillW}" height="30" rx="15" fill="#000" fill-opacity="0.54" stroke="${p.primary}" stroke-opacity="0.7" stroke-width="1.4"/>` +
    `<text x="36" y="40" fill="${p.accent}" font-family="system-ui,-apple-system,sans-serif" font-size="13" font-weight="800">${safeBadge}</text>` +
    `<text x="22" y="302" fill="#ffffff" font-family="system-ui,-apple-system,sans-serif" font-size="27" font-weight="800">${safeTitle}</text>` +
    `<text x="22" y="330" fill="${p.accent}" fill-opacity="0.9" font-family="system-ui,-apple-system,sans-serif" font-size="14" font-weight="600">${safeSub}</text>` +
    `</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const CAT_HINDI_LABEL: Record<AnimationPackCategory, string> = {
  Success: 'सफलता',
  Discipline: 'अनुशासन',
  Motivation: 'प्रेरणा',
  Struggle: 'संघर्ष',
  Focus: 'एकाग्रता',
};

export function buildAnimationStudyPages(spec: AnimationSpec): AnimationStudyPage[] {
  const p = spec.palette;
  const hiCat = CAT_HINDI_LABEL[spec.subCategory];

  const heroArt = buildSceneSvgMotif(spec.preset, p);
  const lifeArt =
    `<circle cx="465" cy="148" r="76" fill="${p.primary}" fill-opacity="0.18"/>` +
    `<path d="M365 245 Q440 165 510 190 T600 105" fill="none" stroke="${p.accent}" stroke-width="5" stroke-linecap="round"/>` +
    `<circle cx="365" cy="245" r="9" fill="${p.secondary}"/>` +
    `<circle cx="465" cy="186" r="11" fill="${p.primary}"/>` +
    `<circle cx="590" cy="114" r="14" fill="${p.accent}"/>` +
    `<path d="M465 92 L473 116 L498 116 L478 131 L485 155 L465 140 L445 155 L452 131 L432 116 L457 116 Z" fill="${p.primary}" fill-opacity="0.88"/>`;

  const stepsArt =
    `<line x1="120" y1="168" x2="520" y2="168" stroke="${p.primary}" stroke-width="4" stroke-dasharray="10 8" stroke-opacity="0.65"/>` +
    `<circle cx="150" cy="168" r="36" fill="${p.secondary}" fill-opacity="0.3" stroke="${p.secondary}" stroke-width="3"/>` +
    `<text x="150" y="178" text-anchor="middle" fill="${p.accent}" font-size="26" font-weight="800" font-family="system-ui,sans-serif">1</text>` +
    `<circle cx="320" cy="140" r="42" fill="${p.primary}" fill-opacity="0.34" stroke="${p.primary}" stroke-width="3.5"/>` +
    `<text x="320" y="150" text-anchor="middle" fill="${p.accent}" font-size="28" font-weight="800" font-family="system-ui,sans-serif">2</text>` +
    `<circle cx="490" cy="112" r="46" fill="${p.accent}" fill-opacity="0.24" stroke="${p.accent}" stroke-width="3.5"/>` +
    `<text x="490" y="122" text-anchor="middle" fill="${p.accent}" font-size="29" font-weight="800" font-family="system-ui,sans-serif">3</text>`;

  const barsArt =
    `<rect x="190" y="218" width="52" height="58" rx="8" fill="${p.secondary}" fill-opacity="0.45"/>` +
    `<rect x="266" y="180" width="52" height="96" rx="8" fill="${p.secondary}" fill-opacity="0.65"/>` +
    `<rect x="342" y="138" width="52" height="138" rx="8" fill="${p.primary}" fill-opacity="0.82"/>` +
    `<rect x="418" y="92" width="52" height="184" rx="8" fill="${p.accent}" fill-opacity="0.92"/>` +
    `<path d="M216 202 L292 162 L368 122 L444 74" fill="none" stroke="${p.accent}" stroke-width="4" stroke-linecap="round"/>` +
    `<circle cx="444" cy="74" r="9" fill="${p.primary}"/>`;

  const climbArt =
    `<circle cx="485" cy="108" r="54" fill="${p.primary}" fill-opacity="0.26"/>` +
    `<circle cx="485" cy="108" r="28" fill="${p.accent}" fill-opacity="0.92"/>` +
    `<path d="M0 280 Q130 220 250 245 T485 112 L640 278 Z" fill="${p.secondary}" fill-opacity="0.34"/>` +
    `<path d="M0 308 Q160 252 320 232 T560 155 L640 296 L640 360 L0 360 Z" fill="${p.primary}" fill-opacity="0.25"/>`;

  const pledgeArt =
    `<circle cx="320" cy="158" r="96" fill="${p.primary}" fill-opacity="0.16"/>` +
    `<circle cx="320" cy="158" r="68" fill="none" stroke="${p.primary}" stroke-width="3" stroke-dasharray="9 9" stroke-opacity="0.72"/>` +
    `<polygon points="320,86 376,116 368,190 320,232 272,190 264,116" fill="${p.primary}" fill-opacity="0.28" stroke="${p.accent}" stroke-width="3.5"/>` +
    `<path d="M294 160 L312 178 L348 138" fill="none" stroke="${p.accent}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`;

  return [
    {
      pageNumber: 1,
      badge: 'पृष्ठ 1 / 3 · वीडियो सार और जीवन सीख',
      heading: `${spec.shortTitle} — जीवन का असली सबक`,
      images: [
        {
          url: buildAnimGuideSvg(p, hiCat, spec.shortTitle, spec.subtitle, heroArt),
          caption: 'चित्र 1: इस एनीमेशन का मुख्य दृश्य',
        },
        {
          url: buildAnimGuideSvg(p, 'जीवन सीख', 'सच्ची मेहनत की चमक', 'आज की सोच ही कल का भविष्य है', lifeArt),
          caption: 'चित्र 2: छात्र जीवन में आगे बढ़ने की दिशा',
        },
      ],
      leadText: `${spec.body} यह सिर्फ एक एनीमेशन वीडियो नहीं, बल्कि आपके छात्र जीवन और भविष्य दोनों को मजबूत बनाने का सीधा संदेश है।`,
      points: [
        ...spec.highlights,
      ],
      callout: spec.quote,
    },
    {
      pageNumber: 2,
      badge: 'पृष्ठ 2 / 3 · परीक्षा में बेहतर प्रदर्शन',
      heading: 'पढ़ाई और परीक्षा में अंक बढ़ाने का तरीका',
      images: [
        {
          url: buildAnimGuideSvg(p, 'परीक्षा योजना', '3 कदम स्मार्ट तैयारी', 'समझो · अभ्यास करो · दोहराओ', stepsArt),
          caption: 'चित्र 3: परीक्षा तैयारी के 3 ठोस चरण',
        },
        {
          url: buildAnimGuideSvg(p, 'दैनिक प्रगति', 'रोज़ थोड़ा और बेहतर', 'हर दिन का सुधार परिणाम बदलता है', barsArt),
          caption: 'चित्र 4: लगातार मेहनत से बढ़ता प्रदर्शन ग्राफ',
        },
      ],
      leadText: 'सिर्फ वीडियो देखकर जोश आना काफी नहीं है — उस ऊर्जा को आज की कॉपी, रिवीज़न और अभ्यास में बदलना ही परीक्षा में बड़ी जीत दिलाता है।',
      points: [
        'हर विषय में पहले मूल कॉन्सेप्ट समझें, फिर बिना देखे मुख्य बिंदु लिखकर जांचें।',
        'मॉक टेस्ट की हर गलती को अलग मिस्टेक कॉपी में लिखकर अगली बार वही गलती न दोहराएं।',
        'रोज़ कम से कम 45 मिनट बिना मोबाइल के एक ही कठिन अध्याय पर गहरा ध्यान लगाएं।',
        'हर हफ्ते पिछले 6 दिनों में पढ़े गए नोट्स का हल्का रिवीज़न ज़रूर करें।',
      ],
      callout: 'परीक्षा के दिन वही छात्र शांत और सफल रहता है, जिसने रोज़ ईमानदारी से छोटा अभ्यास किया हो।',
    },
    {
      pageNumber: 3,
      badge: 'पृष्ठ 3 / 3 · आत्म-सुधार और संकल्प',
      heading: 'मेहनत से खुद को हर दिन बेहतर बनाओ',
      images: [
        {
          url: buildAnimGuideSvg(p, 'संघर्ष से जीत', 'हर चढ़ाई का शिखर है', 'थक कर रुको नहीं · चलते रहो', climbArt),
          caption: 'चित्र 5: कठिन दिनों से सफलता के शिखर तक का सफर',
        },
        {
          url: buildAnimGuideSvg(p, 'आज का संकल्प', 'खुद से एक ईमानदार वादा', 'मेहनत · अनुशासन · आत्मविश्वास', pledgeArt),
          caption: 'चित्र 6: छात्र का दैनिक आत्म-सुधार संकल्प',
        },
      ],
      leadText: 'जीवन में सबसे बड़ी जीत दूसरों को हराना नहीं, बल्कि कल के अपने आलस और डर को हराकर आज बेहतर इंसान बनना है।',
      points: [
        'कठिन दिन आने पर भी पढ़ाई की चेन न तोड़ें — कम से कम 20 मिनट रिवीज़न ज़रूर करें।',
        'अपने माता-पिता के त्याग और अपने लक्ष्य को हमेशा मन में ताज़ा रखें।',
        'बहाने छोड़ें, अपनी गलतियों की जिम्मेदारी खुद लें और समाधान पर काम करें।',
        'नींद, पानी और सकारात्मक सोच का ध्यान रखकर अपनी मानसिक ऊर्जा बचाए रखें।',
      ],
      callout: 'आज की ईमानदार मेहनत और धैर्य कल आपके जीवन में सबसे बड़ी खुशी और आत्मसम्मान लेकर आएगा।',
    },
  ];
}

