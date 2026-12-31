import disciplineFocusImg from '../assets/images/discipline_focus_loop_1798090898855.webp';
import disciplineDeepStudyImg from '../assets/images/discipline_deep_study_1798090899115.webp';
import postHardworkImg from '../assets/images/post_hardwork_summit_1798090899181.webp';
import postConsistencyImg from '../assets/images/post_consistency_spark_1798090897666.webp';
import { getYouTubeThumbUrls, type BharteaItem } from './bharteaStore';

const BUILT_IN_THUMBS: Record<string, string> = {
  'default-anim-discipline-loop': disciplineFocusImg,
  'default-anim-distraction-shield': disciplineDeepStudyImg,
  'default-post-silent-hardwork': postHardworkImg,
  'default-post-consistency-beats-talent': postConsistencyImg,
};

export function getBuiltInDefaultThumb(id: string): string | undefined {
  return BUILT_IN_THUMBS[id];
}

export function getDefaultCategoryThumb(category: BharteaItem['category']): string | undefined {
  if (category === 'post') return postHardworkImg;
  if (category === 'animation') return disciplineFocusImg;
  return undefined;
}

export function createDefaultBharteaItems(): BharteaItem[] {
  const now = 1766500000000;
  const pw1 = 'lBPOXjunKoE';
  const pw2 = 'fX5G5jVB0lw';

  return [
    // 2 Discipline Animations (100% offline rich animated study guides)
    {
      id: 'default-anim-discipline-loop',
      category: 'animation',
      kind: 'article',
      sourceType: 'url',
      title: 'Daily Discipline Loop — 1% Better Every Day',
      subtitle: 'अनुशासन की ताकत · Small daily habits build unshakable exam focus',
      thumbnailUrl: disciplineFocusImg,
      animationPreset: 'focus-loop',
      quote: 'Motivation gets you started for one day, but Discipline carries you all the way to selection.',
      body:
        'Top users do not wait for the "right mood" to open their books. They follow a simple 4-step Daily Discipline Loop at the exact same time every morning and evening.\n\n' +
        '1. Fixed Start Time: Sit at your study table at the exact same hour daily so your brain switches into focus mode automatically.\n' +
        '2. 45-Minute Deep Block: Keep only one textbook and one notebook on the desk. Put your phone in another room.\n' +
        '3. 5-Minute Active Recall: Before closing the book, write down 3 key formulas or concepts from memory.\n' +
        '4. Sleep & Repeat: Protect your sleep schedule so tomorrow starts with full mental energy.',
      highlights: [
        'रोज़ एक ही समय पर पढ़ाई शुरू करने की आदत डालें।',
        'शुरुआत छोटे 45 मिनट के फोकस ब्लॉक से करें, मोबाइल दूर रखें।',
        'हर सेशन के अंत में 5 मिनट बिना देखे मुख्य बिंदु दोहराएं।',
        'मूड का इंतज़ार न करें — बस पहला पेज खोलकर शुरू हो जाएं।',
      ],
      hidden: false,
      createdAt: now + 1,
      order: 0,
      hasBlob: false,
    },
    {
      id: 'default-anim-distraction-shield',
      category: 'animation',
      kind: 'article',
      sourceType: 'url',
      title: 'Zero Distraction Shield — Beat Procrastination',
      subtitle: 'एकाग्रता का कवच · Block noise and protect your golden study hours',
      thumbnailUrl: disciplineDeepStudyImg,
      animationPreset: 'distraction-shield',
      quote: 'Every time you ignore a distraction for 10 minutes, your willpower grows twice as strong.',
      body:
        'Procrastination happens when your mind chases instant comfort instead of long-term goals. Building a Zero Distraction Shield protects your attention before scrolling steals your entire evening.\n\n' +
        'Use the 5-Second Rule whenever you feel lazy: count 5-4-3-2-1, sit upright, open your practice sheet, and solve just the first question. Momentum immediately takes over once friction disappears.',
      highlights: [
        'पढ़ाई के समय सभी नोटिफिकेशन और सोशल मीडिया साइलेंट रखें।',
        '5-4-3-2-1 नियम अपनाएं और तुरंत पहला सवाल हल करना शुरू करें।',
        'टेबल पर केवल उसी विषय की किताब रखें जिसे अभी पढ़ना है।',
        'रात को सोने से पहले अगले दिन के 3 मुख्य लक्ष्य लिखकर रखें।',
      ],
      hidden: false,
      createdAt: now + 2,
      order: 1,
      hasBlob: false,
    },

    // 2 Success & Hard Work Posts (100% offline reading pages)
    {
      id: 'default-post-silent-hardwork',
      category: 'post',
      kind: 'article',
      sourceType: 'url',
      title: 'Silent Hard Work — Let Your Result Make All The Noise',
      subtitle: 'सफलता और कड़ी मेहनत · Why quiet daily effort outperforms loud promises',
      thumbnailUrl: postHardworkImg,
      quote: 'Work hard in silence; let your marksheet, confidence, and calm smile make the noise.',
      body:
        'Every big success you admire was built quietly during early mornings and late evenings when nobody was watching. Sharing goals everywhere gives false satisfaction—keeping your head down and finishing chapters builds real power.\n\n' +
        '• Focus on Input, Not Applause: Track hours of genuine problem-solving instead of telling friends how busy you are.\n' +
        '• Respect Weak Chapters: The topic you avoid today becomes the easiest rank booster once you practice 30 questions on it.\n' +
        '• Stay Patient in Silent Months: Seeds grow underground long before anyone sees the tree.',
      highlights: [
        'अपनी तैयारी का शोर मचाने के बजाय चुपचाप रोज़ मेहनत करें।',
        'कठिन विषयों से भागने के बजाय उन्हें छोटे-छोटे हिस्सों में तोड़कर हल करें।',
        'हर हफ्ते पिछले 6 दिनों के पढ़े हुए नोट्स का रिवीज़न ज़रूर करें।',
      ],
      hidden: false,
      createdAt: now + 3,
      order: 0,
      hasBlob: false,
    },
    {
      id: 'default-post-consistency-beats-talent',
      category: 'post',
      kind: 'article',
      sourceType: 'url',
      title: 'Consistency Beats Talent — Never Quit Before Breakthrough',
      subtitle: 'निरंतर मेहनत ही जीत है · How steady daily effort turns average into extraordinary',
      thumbnailUrl: postConsistencyImg,
      quote: 'Success is not built in one 14-hour marathon day—it is built in 100 honest days stacked together.',
      body:
        'Many talented users stop midway because one mock test goes poorly. True winners treat low scores as feedback, fix weak areas calmly, and return to their desk the very next morning.\n\n' +
        'Even on tough days when you feel tired or stressed, never break the chain completely. Solving 10 questions or revising 5 pages keeps the fire alive until full speed returns.',
      highlights: [
        'एक दिन में 15 घंटे पढ़ने से बेहतर है रोज़ ईमानदारी से 6–8 घंटे पढ़ना।',
        'खराब टेस्ट नंबर से घबराएं नहीं — हर गलती को अलग कॉपी में सुधारें।',
        'मुश्किल दिनों में भी पढ़ाई की चेन न तोड़ें, कम से कम रिवीज़न ज़रूर करें।',
      ],
      hidden: false,
      createdAt: now + 4,
      order: 1,
      hasBlob: false,
    },

    // 2 PW (Physics Wallah) Motivational Videos (YouTube 16:9 thumbnails + dedicated watch page)
    {
      id: 'default-video-pw-1',
      category: 'video',
      kind: 'youtube',
      sourceType: 'url',
      title: '18 घंटे गायब होकर पागलों जैसे पढ़ो | PW Study Motivation',
      subtitle: 'Physics Wallah (Alakh Pandey) · Deep Focus & Underground Study Mindset',
      url: `https://www.youtube.com/watch?v=${pw1}`,
      youtubeId: pw1,
      thumbnailUrl: getYouTubeThumbUrls(pw1).primary,
      body:
        'Physics Wallah motivational session reminding users to cut out distractions, leave social media noise behind, and commit to intense, focused self-study for their dream rank and family pride.',
      highlights: [
        'Cut off unnecessary phone scrolling during peak exam months.',
        'Build an unbreakable self-study routine with clear daily chapter targets.',
      ],
      hidden: false,
      createdAt: now + 5,
      order: 0,
      hasBlob: false,
    },
    {
      id: 'default-video-pw-2',
      category: 'video',
      kind: 'youtube',
      sourceType: 'url',
      title: 'बुरे समय में भी 12 घंटे ऐसे पढ़ लेना | PW Study Motivation',
      subtitle: 'Physics Wallah (Alakh Pandey) · Overcoming Hard Times With Discipline',
      url: `https://www.youtube.com/watch?v=${pw2}`,
      youtubeId: pw2,
      thumbnailUrl: getYouTubeThumbUrls(pw2).primary,
      body:
        'Powerful Physics Wallah motivation on staying resilient during tough times, fighting self-doubt, and showing up consistently for 12-hour study goals until success becomes inevitable.',
      highlights: [
        'Turn difficult circumstances into fuel for sharper focus.',
        'Stay steady every single day regardless of external pressure.',
      ],
      hidden: false,
      createdAt: now + 6,
      order: 1,
      hasBlob: false,
    },
  ];
}
