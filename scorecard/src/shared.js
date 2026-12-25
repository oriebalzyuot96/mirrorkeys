import { createRoot } from 'react-dom/client';

// Each page is opened twice: plain, and with ?dir=rtl.
export const dir = new URLSearchParams(location.search).get('dir') === 'rtl' ? 'rtl' : 'ltr';
document.documentElement.setAttribute('dir', dir);
document.documentElement.lang = dir === 'rtl' ? 'ar' : 'en';
// With &forgot, the page is RTL but the library is never told.
export const told = !new URLSearchParams(location.search).has('forgot');
export const libraryDir = told ? dir : undefined;
export const names = ['One', 'Two', 'Three', 'Four'];
export const show = (node) => createRoot(document.getElementById('root')).render(node);
