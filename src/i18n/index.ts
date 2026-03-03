import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './en.json';
import zh from './zh.json';

const STORAGE_KEY = 'zedlo-language';
// 一次性迁移旧 key
const OLD_KEY = 'spaceflow-language';
if (!localStorage.getItem(STORAGE_KEY) && localStorage.getItem(OLD_KEY)) {
  localStorage.setItem(STORAGE_KEY, localStorage.getItem(OLD_KEY)!);
  localStorage.removeItem(OLD_KEY);
}
const savedLng = localStorage.getItem(STORAGE_KEY) ?? 'zh';

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    zh: { translation: zh },
  },
  lng: savedLng,
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
});

// 语言切换时持久化到 localStorage
i18n.on('languageChanged', (lng: string) => {
  localStorage.setItem(STORAGE_KEY, lng);
});

export default i18n;
