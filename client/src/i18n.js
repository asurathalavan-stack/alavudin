// UI strings: English, Tamil, Arabic (interface labels only — generated content
// language is chosen per project).
export const LANGS = [
  { id: 'en', label: 'English', dir: 'ltr' },
  { id: 'ta', label: 'தமிழ்', dir: 'ltr' },
  { id: 'ar', label: 'العربية', dir: 'rtl' },
];

const DICT = {
  en: {
    home: 'Home', themes: 'Themes', styles: 'Video Styles', whiteboard: 'Whiteboard', chat: 'AI Chat', studio: 'Studio', admin: 'Admin',
    tagline: 'Your Imagination. Our Magic. Infinite Possibilities.',
    createVideo: 'CREATE YOUR VIDEO',
    upTo: 'Create Videos Up to', minutes: 'Minutes',
    f1: 'Video Styles', f2: 'AI Powered Studio', f3: 'Fast Rendering', f4: 'MP4 Download',
    generateScript: 'Generate Script', scenes: 'Scenes', characters: 'Characters', voice: 'Voice & Audio', finalRender: 'Final Render',
    newProject: 'New Project', myProjects: 'My Projects', saveKey: 'Save Key', removeKey: 'Remove Key', testConnection: 'Test Connection',
    fetchModels: 'Fetch Models', activeProvider: 'Active Provider', apiSettings: 'API Settings',
  },
  ta: {
    home: 'முகப்பு', themes: 'தீம்கள்', styles: 'வீடியோ ஸ்டைல்கள்', whiteboard: 'ஒயிட்போர்டு', chat: 'AI அரட்டை', studio: 'ஸ்டுடியோ', admin: 'நிர்வாகம்',
    tagline: 'உங்கள் கற்பனை. எங்கள் மாயம். எல்லையற்ற சாத்தியங்கள்.',
    createVideo: 'உங்கள் வீடியோவை உருவாக்குங்கள்',
    upTo: 'வீடியோக்களை உருவாக்குங்கள்', minutes: 'நிமிடங்கள் வரை',
    f1: 'வீடியோ ஸ்டைல்கள்', f2: 'AI ஸ்டுடியோ', f3: 'விரைவு ரெண்டரிங்', f4: 'MP4 பதிவிறக்கம்',
    generateScript: 'ஸ்கிரிப்ட் உருவாக்கு', scenes: 'காட்சிகள்', characters: 'கதாபாத்திரங்கள்', voice: 'குரல் & ஆடியோ', finalRender: 'இறுதி ரெண்டர்',
    newProject: 'புதிய ப்ராஜெக்ட்', myProjects: 'என் ப்ராஜெக்ட்கள்', saveKey: 'கீ சேமி', removeKey: 'கீ நீக்கு', testConnection: 'இணைப்பு சோதி',
    fetchModels: 'மாடல்கள் பெறு', activeProvider: 'செயலில் உள்ள வழங்குநர்', apiSettings: 'API அமைப்புகள்',
  },
  ar: {
    home: 'الرئيسية', themes: 'السمات', styles: 'أنماط الفيديو', whiteboard: 'السبورة', chat: 'الدردشة الذكية', studio: 'الاستوديو', admin: 'الإدارة',
    tagline: 'خيالك. سحرنا. إمكانيات لا نهائية.',
    createVideo: 'أنشئ الفيديو الخاص بك',
    upTo: 'أنشئ فيديوهات حتى', minutes: 'دقيقة',
    f1: 'أنماط فيديو', f2: 'استوديو بالذكاء الاصطناعي', f3: 'تصيير سريع', f4: 'تنزيل MP4',
    generateScript: 'توليد النص', scenes: 'المشاهد', characters: 'الشخصيات', voice: 'الصوت والصوتيات', finalRender: 'التصيير النهائي',
    newProject: 'مشروع جديد', myProjects: 'مشاريعي', saveKey: 'حفظ المفتاح', removeKey: 'إزالة المفتاح', testConnection: 'اختبار الاتصال',
    fetchModels: 'جلب النماذج', activeProvider: 'المزود النشط', apiSettings: 'إعدادات API',
  },
};

export function makeT(lang) {
  return (key) => DICT[lang]?.[key] || DICT.en[key] || key;
}
