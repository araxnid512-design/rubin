'use strict';
// ===== Иконки интерфейса: векторный спрайт в едином стиле вместо эмодзи =====
// Цвет — currentColor (задаётся в CSS), тени и детали — полупрозрачным чёрным/белым.
// icon('medal') → <svg class="gi gi-medal"><use href="#i-medal"/></svg>
const DK = 'rgba(0,0,0,.42)', LT = 'rgba(255,255,255,.22)';
const ST = (w = 2, c = 'currentColor') => `fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`;
const ICONS = {
  medal: `<path d="M6.5 2h4.2l1.3 5.6-3.2 3.1zM17.5 2h-4.2L12 7.6l3.2 3.1z" opacity=".65"/><circle cx="12" cy="15" r="6.8"/><circle cx="12" cy="15" r="5" fill="${LT}"/><path d="M12 10.7l1.3 2.7 2.9.4-2.1 2 .5 2.9-2.6-1.4-2.6 1.4.5-2.9-2.1-2 2.9-.4z" fill="${DK}"/>`,
  lock: `<path d="M7 10.5V7.4a5 5 0 0 1 10 0v3.1h-2.3V7.4a2.7 2.7 0 0 0-5.4 0v3.1z"/><rect x="4.5" y="10" width="15" height="11.5" rx="2.2"/><rect x="4.5" y="10" width="15" height="3" rx="1.5" fill="${LT}"/><path d="M12 14.4a1.6 1.6 0 0 1 .8 3v1.8h-1.6v-1.8a1.6 1.6 0 0 1 .8-3z" fill="${DK}"/>`,
  unlock: `<path d="M7 10.5V7.4a5 5 0 0 1 9.7-1.7l-2.2.8A2.7 2.7 0 0 0 9.3 7.4v3.1z"/><rect x="4.5" y="10" width="15" height="11.5" rx="2.2"/><rect x="4.5" y="10" width="15" height="3" rx="1.5" fill="${LT}"/><path d="M12 14.4a1.6 1.6 0 0 1 .8 3v1.8h-1.6v-1.8a1.6 1.6 0 0 1 .8-3z" fill="${DK}"/>`,
  flask: `<path d="M9.4 2.5h5.2M10.4 2.8v6.4L4.9 18.6a1.9 1.9 0 0 0 1.6 2.9h11a1.9 1.9 0 0 0 1.6-2.9l-5.5-9.4V2.8" ${ST(1.8)}/><path d="M7.4 14.2h9.2l2.6 4.5a1.3 1.3 0 0 1-1.1 1.9H5.9a1.3 1.3 0 0 1-1.1-1.9z"/><circle cx="10.6" cy="11.6" r="1.1"/><circle cx="13" cy="9.4" r=".75"/><path d="M8 15.4h4" stroke="${LT}" stroke-width="1.2" stroke-linecap="round"/>`,
  shield: `<path d="M12 2l8.3 3.1v6.1c0 5.3-3.5 9.6-8.3 10.8-4.8-1.2-8.3-5.5-8.3-10.8V5.1z"/><path d="M12 4.4v15.4c3.4-1.2 6-4.8 6-8.6V6.6z" fill="${LT}"/><path d="M12 7.5l1.2 2.5 2.7.4-2 1.9.5 2.7-2.4-1.3-2.4 1.3.5-2.7-2-1.9 2.7-.4z" fill="${DK}"/>`,
  attack: `<path d="M2.6 2.6h3.2l9.4 9.4-3.2 3.2-9.4-9.4z"/><path d="M21.4 2.6h-3.2L8.8 12l3.2 3.2 9.4-9.4z" opacity=".85"/><path d="M12.2 17.5l5.3-5.3 1.5 1.5-5.3 5.3zM11.8 17.5l-5.3-5.3L5 13.7l5.3 5.3z"/><path d="M16 17.4l1.4-1.4 4 4-1.4 1.4zM8 17.4L6.6 16l-4 4L4 21.4z"/>`,
  hive: `<path d="M12 2C6.4 2 3 6.1 3 10.6c0 4.1 3 7.2 5.6 9.6L12 22.2l3.4-2c2.6-2.4 5.6-5.5 5.6-9.6C21 6.1 17.6 2 12 2z"/><path d="M6.3 10.4c2-.4 3.9.7 4.3 2.8-2 .4-3.9-.7-4.3-2.8zM17.7 10.4c-2-.4-3.9.7-4.3 2.8 2 .4 3.9-.7 4.3-2.8z" fill="${DK}"/><path d="M10.5 17.2h3" stroke="${DK}" stroke-width="1.3" stroke-linecap="round"/><path d="M8 4.6c1.2-.8 2.6-1.1 4-1.1" stroke="${LT}" stroke-width="1.3" fill="none" stroke-linecap="round"/>`,
  air: `<path d="M1.8 7.5h2.6l3 3.2h8.9c2.2 0 4.6.8 5.9 2-1.3 1.2-3.7 2-5.9 2H6.6l-2.7 2.8H1.8l1.9-4.8z"/><path d="M8.6 12.8h5.6l-4.2 4.3H8z" fill="${DK}"/><path d="M16.8 11.6h2.4" stroke="${LT}" stroke-width="1.2" stroke-linecap="round"/><path d="M9.5 19.4h2.6l.9.9-.9.9H9.5zM15 18.2h2.6l.9.9-.9.9H15z"/>`,
  emp: `<circle cx="12" cy="12" r="9.6" ${ST(1.6)} opacity=".55"/><path d="M13.8 2.8L6.2 13.2h4.9l-1.7 8 7.5-10.3h-4.8z"/>`,
  bolt: `<path d="M14 1.8L5.4 13.4h5.4l-1.9 8.8 8.7-11.8h-5.4z"/>`,
  reinf: `<path d="M2.4 10.2a9.6 7.2 0 0 1 19.2 0c-1.6-1-3.2-1-4.8 0-1.6-1-3.2-1-4.8 0-1.6-1-3.2-1-4.8 0-1.6-1-3.2-1-4.8 0z"/><path d="M6 6.4c1.6-1.4 3.6-2.1 6-2.1" stroke="${LT}" stroke-width="1.2" fill="none" stroke-linecap="round"/><path d="M3 10.8l8 6.7M21 10.8l-8 6.7M9.6 10.6l1.8 6.9M14.4 10.6l-1.8 6.9" ${ST(.9)}/><circle cx="12" cy="18.2" r="1.6"/><path d="M10.5 19.6h3l.6 3h-4.2z"/>`,
  missile: `<path d="M21 3c-3.6.2-6.8 1.9-9.1 4.4L8.1 11.3l4.6 4.6 3.9-3.8C19.1 9.8 20.8 6.6 21 3z"/><path d="M8.1 11.3l-3.6.3L2.4 14l4.1-.2zM12.7 15.9l-.3 3.6L10 21.6l.2-4.1z" opacity=".8"/><circle cx="15.8" cy="8.2" r="1.7" fill="${DK}"/><path d="M6.4 15.6l2 2-4.1 3.6-1.5-1.5z" fill="#ff9a40"/>`,
  nuke: `<circle cx="12" cy="12" r="10.6" opacity=".22"/><circle cx="12" cy="12" r="2"/><path d="M10.4 9.23L7.25 3.77A9.5 9.5 0 0 1 16.75 3.77L13.6 9.23A3.2 3.2 0 0 0 10.4 9.23zM15.2 12h6.3a9.5 9.5 0 0 1-4.75 8.23L13.6 14.77A3.2 3.2 0 0 0 15.2 12zM10.4 14.77l-3.15 5.46A9.5 9.5 0 0 1 2.5 12h6.3a3.2 3.2 0 0 0 1.6 2.77z"/>`,
  armor: `<path d="M7.8 2l1.8 3.2h4.8L16.2 2l3.6 2.6-1 5.2.4 11.7H5l.4-11.7-1-5.2z"/><path d="M7.4 12.2h9.2v3.2H7.4zM7.4 16.6h9.2v2.6H7.4z" fill="${DK}"/><path d="M9.6 5.2h4.8l-.4 3h-4z" fill="${LT}"/>`,
  ammo: `<path d="M4.6 9.4h3.4V21H4.6zM10.3 9.4h3.4V21h-3.4zM16 9.4h3.4V21H16z"/><path d="M4.6 9.4c0-2.7.7-4.9 1.7-6.6 1 1.7 1.7 3.9 1.7 6.6zM10.3 9.4c0-2.7.7-4.9 1.7-6.6 1 1.7 1.7 3.9 1.7 6.6zM16 9.4c0-2.7.7-4.9 1.7-6.6 1 1.7 1.7 3.9 1.7 6.6z" opacity=".65"/><path d="M4.6 18.4H8M10.3 18.4h3.4M16 18.4h3.4" stroke="${DK}" stroke-width="1"/>`,
  crate: `<rect x="2.6" y="5.6" width="18.8" height="15.8" rx="1.6"/><path d="M4.6 8l14.8 11.4M19.4 8L4.6 19.4" stroke="${DK}" stroke-width="1.6"/><rect x="2.6" y="5.6" width="18.8" height="15.8" rx="1.6" ${ST(1.4, DK)}/><path d="M4 7h16" stroke="${LT}" stroke-width="1.2"/>`,
  money: `<path d="M9 2.4h6l-1.6 3.6h-2.8z"/><path d="M10 6.6h4c4.1 2.6 6.6 6 6.6 9.5 0 3.6-3.1 5.6-8.6 5.6s-8.6-2-8.6-5.6c0-3.5 2.5-6.9 6.6-9.5z"/><path d="M14.6 11.6a3.6 3.6 0 1 0 0 5.6M8.6 13.6h4.2M8.6 15.4h4.2" ${ST(1.6, DK)}/>`,
  timer: `<rect x="9.6" y="1.6" width="4.8" height="2.6" rx="1"/><circle cx="12" cy="13.6" r="8.3"/><circle cx="12" cy="13.6" r="6.3" fill="${DK}"/><path d="M12 13.6V8.8M12 13.6l3 1.8" ${ST(1.9, '#fff')}/><path d="M18.3 5.4l1.7 1.7" ${ST(2)}/>`,
  plane: `<path d="M21.8 12c0-.8-.9-1.5-2-1.5h-4.6L11 3H8.8l2.6 7.5H6.2L4.4 8H2.6l1.2 4-1.2 4h1.8l1.8-2.5h5.2L8.8 21H11l4.2-7.5h4.6c1.1 0 2-.7 2-1.5z"/><path d="M16 11.2h3.6" stroke="${LT}" stroke-width="1.1" stroke-linecap="round"/>`,
  wall: `<path d="M2 21.5V9h3V6h3v3h2.5V6h3v3H16V6h3v3h3v12.5z"/><path d="M2 14.2h20M2 18h20M7.5 9v5.2M16.5 9v5.2M5 14.2V18M12 14.2V18M19 14.2V18M8.5 18v3.5M15.5 18v3.5" stroke="${DK}" stroke-width="1.1"/>`,
  wrench: `<path d="M20.8 6.6l-3.3 3.3-2.6-.5-.5-2.6 3.3-3.3a5.6 5.6 0 0 0-7.2 7.2l-7.2 7.2a2 2 0 0 0 2.9 2.9l7.2-7.2a5.6 5.6 0 0 0 7.4-7z"/><circle cx="5.2" cy="18.8" r=".9" fill="${DK}"/>`,
  rifle: `<path d="M1.6 12.8l5.2-1.5h8.4l1-1h5.6v1.6h-4.4v1.4h-2l-2.4.9 1.1 4.6h-2.5l-1-4-2 .5-.6 2.6H5.6l.6-3.1-4.6 1.9z"/><path d="M10.2 13.1l1.2 3.3" stroke="${DK}" stroke-width="1"/>`,
  truck: `<path d="M1.8 5.6h11.6v10.6H1.8z"/><path d="M13.4 8.8h4.6l3.8 3.8v3.6h-8.4z"/><path d="M15 10.2h2.6l2.2 2.2H15z" fill="${DK}"/><circle cx="6" cy="17.6" r="2.5"/><circle cx="17.2" cy="17.6" r="2.5"/><circle cx="6" cy="17.6" r="1" fill="${DK}"/><circle cx="17.2" cy="17.6" r="1" fill="${DK}"/><path d="M3 7h9" stroke="${LT}" stroke-width="1.1"/>`,
  helmet: `<path d="M3 15.4a9 8.6 0 0 1 18 0v.6H3z"/><path d="M1.8 15.8h20.4v2.6H1.8z"/><path d="M6.8 9.6c1.6-2.5 4.2-3.6 7.3-3.2" stroke="${LT}" stroke-width="1.5" fill="none" stroke-linecap="round"/><path d="M4 12.8h16" stroke="${DK}" stroke-width="1"/>`,
  tower: `<path d="M4.4 22V10.4H3V4h3v2.6h2.6V4h3v2.6h2.8V4h3v2.6H20V4h1v6.4h-1.4V22h-5.4v-4.8a2.2 2.2 0 0 0-4.4 0V22z"/><path d="M4.4 10.4h15.2" stroke="${DK}" stroke-width="1.1"/><rect x="10.8" y="12.6" width="2.4" height="2.4" fill="${DK}"/>`,
  up: `<path d="M12 2.6l8.2 8h-5.1L12 7.6l-3.1 3H3.8zM12 11.4l8.2 8h-5.1L12 16.4l-3.1 3H3.8z"/>`,
  crane: `<path d="M4.6 22V5.2h2.2V22zM2.6 3.4h19v2.2h-19z"/><path d="M6.8 5.6l3.4 3.4M17.4 5.6v6.2" ${ST(1.3)}/><path d="M15.6 11.8h3.6v2.6a1.8 1.8 0 0 1-3.6 0z"/><path d="M1.6 20.6h9.6v1.8H1.6z"/>`,
  heart: `<path d="M12 21.2s-8.4-5.4-8.4-11.3a4.6 4.6 0 0 1 8.4-2.7 4.6 4.6 0 0 1 8.4 2.7c0 5.9-8.4 11.3-8.4 11.3z"/><path d="M6.4 8.6a2.4 2.4 0 0 1 2.4-1.6" stroke="${LT}" stroke-width="1.3" fill="none" stroke-linecap="round"/>`,
  blast: `<path d="M12 1.6l2.1 6.1 5.9-3-3 5.9 6.1 2.1-6.1 2.1 3 5.9-5.9-3-2.1 6.1-2.1-6.1-5.9 3 3-5.9L1.6 12.7l6.1-2.1-3-5.9 5.9 3z"/><circle cx="12" cy="12" r="3.2" fill="${LT}"/>`,
  target: `<circle cx="12" cy="12" r="7" ${ST(2)}/><path d="M12 1.6v6M12 16.4v6M1.6 12h6M16.4 12h6" ${ST(2)}/><circle cx="12" cy="12" r="1.7"/>`,
  infinity: `<path d="M6.6 7.4C4 7.4 2 9.5 2 12s2 4.6 4.6 4.6c3.6 0 7.2-9.2 10.8-9.2C20 7.4 22 9.5 22 12s-2 4.6-4.6 4.6c-3.6 0-7.2-9.2-10.8-9.2z" ${ST(2.4)}/>`,
  help: `<circle cx="12" cy="12" r="10"/><path d="M9.2 9.4a2.9 2.9 0 1 1 4.3 2.5c-1 .6-1.5 1.2-1.5 2.4v.5" ${ST(2.2, DK)}/><circle cx="12" cy="17.6" r="1.3" fill="${DK}"/>`,
  phone: `<rect x="6" y="1.8" width="12" height="20.4" rx="2.6"/><rect x="7.9" y="4.6" width="8.2" height="13" rx=".8" fill="${DK}"/><circle cx="12" cy="19.7" r="1" fill="${DK}"/><path d="M12 7.2v6.4M9.6 11.2l2.4 2.4 2.4-2.4" ${ST(1.6, '#fff')}/>`,
  rotate: `<rect x="2" y="7" width="20" height="11" rx="2.2"/><rect x="4.8" y="8.8" width="14.4" height="7.4" rx=".8" fill="${DK}"/><path d="M4 4.6A9 9 0 0 1 17.6 3.4" ${ST(1.8)}/><path d="M18.6 1v4.4h-4.4z"/>`,
  dna: `<path d="M7 2c0 5.1 10 4.9 10 10S7 16.9 7 22M17 2c0 5.1-10 4.9-10 10s10 4.9 10 10" ${ST(2)}/><path d="M8.6 5h6.8M9.6 8.6h4.8M9.6 15.4h4.8M8.6 19h6.8" ${ST(1.4)} opacity=".7"/>`,
  sound: `<path d="M2.8 8.8h4.2l5.2-4.6v15.6L7 15.2H2.8z"/><path d="M15.6 8.4a5.1 5.1 0 0 1 0 7.2M18.2 5.8a8.8 8.8 0 0 1 0 12.4" ${ST(2)}/>`,
  mute: `<path d="M2.8 8.8h4.2l5.2-4.6v15.6L7 15.2H2.8z"/><path d="M15.8 9l5.4 6M21.2 9l-5.4 6" ${ST(2.2)}/>`,
  music: `<path d="M9 18.6V5.2l11-2.6v13" ${ST(2)}/><ellipse cx="6.4" cy="18.6" rx="3.1" ry="2.5"/><ellipse cx="17.4" cy="15.6" rx="3.1" ry="2.5"/><path d="M9 8.4l11-2.6" ${ST(2)}/>`,
  musicoff: `<path d="M9 18.6V5.2l11-2.6v13" ${ST(2)} opacity=".5"/><ellipse cx="6.4" cy="18.6" rx="3.1" ry="2.5" opacity=".5"/><ellipse cx="17.4" cy="15.6" rx="3.1" ry="2.5" opacity=".5"/><path d="M3 3l18 18" ${ST(2.4)}/>`,
  sparkle: `<path d="M11 2.2l2.1 7 7 2.4-7 2.4-2.1 7-2.1-7-7-2.4 7-2.4z"/><path d="M19 1.8l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" opacity=".75"/>`,
  exit: `<path d="M3.6 2.8h10.6v4.4h-2.2V5H5.8v14H12v-2.2h2.2v4.4H3.6z"/><path d="M9.6 10.9h8.2l-2.5-2.5 1.6-1.6 5.2 5.2-5.2 5.2-1.6-1.6 2.5-2.5H9.6z"/>`,
  restart: `<path d="M19.6 12.4a7.6 7.6 0 1 1-2.2-5.6" ${ST(2.4)}/><path d="M20.4 2.6v6.6h-6.6z"/>`,
  radar: `<path d="M4.6 5.8a9.6 9.6 0 0 0 13.6 13.6z"/><path d="M11.4 12.6l5.4-5.4" ${ST(1.8)}/><circle cx="17.4" cy="6.6" r="1.7"/><path d="M7.4 21.6h8.8l-2.2-3.2H9.6z"/><path d="M19.8 2.6a5 5 0 0 1 1.6 3.6M17.6 1.2a7.6 7.6 0 0 1 5.2 2.2" ${ST(1.3)}/>`,
  play: `<path d="M6 3.6l14.4 8.4L6 20.4z"/>`,
  gauge: `<path d="M12 4.2A10 10 0 0 0 2 14.2a9.8 9.8 0 0 0 1.4 5.1h3a7 7 0 1 1 11.2 0h3a9.8 9.8 0 0 0 1.4-5.1 10 10 0 0 0-10-10z"/><path d="M12 15.2l5-6.4" ${ST(2.2)}/><circle cx="12" cy="15.2" r="2"/>`,
  star: `<path d="M12 2.2l2.9 6.2 6.8.8-5 4.7 1.3 6.7L12 17.3l-6 3.3 1.3-6.7-5-4.7 6.8-.8z"/>`,
  map: `<path d="M2.4 5.4l6-2.4 7.2 2.6 6-2.4v15.4l-6 2.4-7.2-2.6-6 2.4z"/><path d="M8.4 3v15.6M15.6 5.6v15.6" stroke="${DK}" stroke-width="1.2"/><path d="M10.4 9.4l2.8 2.8M13.2 9.4l-2.8 2.8" ${ST(1.4, '#e04a3a')}/>`,
};
(function injectIcons() {
  const s = document.createElement('div');
  s.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true">${Object.entries(ICONS).map(([k, v]) => `<symbol id="i-${k}" viewBox="0 0 24 24">${v}</symbol>`).join('')}</svg>`;
  document.body.insertBefore(s.firstChild, document.body.firstChild);
})();
const icon = (name, cls = '') => `<svg class="gi gi-${name} ${cls}" aria-hidden="true"><use href="#i-${name}" xlink:href="#i-${name}"/></svg>`;
