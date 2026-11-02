const root = document.documentElement;
if (localStorage.getItem('cashatk-language') === 'ar') {
  root.lang = 'ar';
  root.dir = 'rtl';
}
root.classList.toggle('no-motion', localStorage.getItem('cashatk-still') === 'true');
