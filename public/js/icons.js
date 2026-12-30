// Ikon garis buatan sendiri, kisi 24x24.
const P = {
  home: '<path d="M4 11.2 12 4.5l8 6.7V19a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19z"/><path d="M9.8 20.5v-5.2h4.4v5.2"/>',
  log: '<path d="M7 5.5v13"/><circle cx="7" cy="7" r="1.8"/><circle cx="7" cy="16.5" r="1.8"/><path d="M12 7h7M12 11h4.5M12 16.5h7"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  health: '<path d="M12 20s-7.5-4.4-7.5-10A4.2 4.2 0 0 1 12 7.4 4.2 4.2 0 0 1 19.5 10c0 5.6-7.5 10-7.5 10z"/>',
  more: '<circle cx="5.5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="18.5" cy="12" r="1.3"/>',
  breast: '<circle cx="12" cy="8.6" r="5.6"/><path d="M12 8.6h.01" stroke-width="3.6"/><path d="M12 16.6c1.2 1.4 1.9 2.4 1.9 3.200a1.9 1.9 0 0 1-3.8 0c0-.8.7-1.8 1.9-3.200z"/>',
  bottle: '<path d="M10 3.5h4M10.4 3.5v2.3h3.2V3.5M8.7 8.3c0-1.5.8-2.5 1.9-2.5h2.8c1.1 0 1.9 1 1.9 2.5M8 8.3h8v10.2a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2z"/><path d="M13 12h3M13 15.5h3"/>',
  pump: '<path d="M5.5 3.500h13l-4.3 5.300v2.700H9.800V8.800z"/><path d="M7.8 11.500h8.400v7.200a1.8 1.8 0 0 1-1.8 1.800H9.600a1.8 1.8 0 0 1-1.8-1.800z"/><path d="M13.2 15h3M13.2 17.700h3"/>',
  diaper: '<path d="M3.8 7h16.4v3.3c-4 .4-6 3.2-6.2 7.2h-4c-.2-4-2.2-6.8-6.2-7.2z"/><path d="M3.8 9.2h3M17.2 9.2h3"/>',
  sleep: '<path d="M19.5 14.3A8 8 0 0 1 9.7 4.5a8 8 0 1 0 9.8 9.8z"/><path d="M15 5.5h4l-4 4.5h4"/>',
  med: '<rect x="2.9" y="8.2" width="18.2" height="7.6" rx="3.8" transform="rotate(-40 12 12)"/><path d="m9.6 9.1 4.9 5.8"/>',
  temp: '<path d="M14 13.6V5.8a2 2 0 0 0-4 0v7.8a4 4 0 1 0 4 0z"/><path d="M12 9v7"/>',
  cry: '<path d="M12 4c2.7 3.6 4.4 6 4.4 8.6a4.4 4.4 0 0 1-8.8 0C7.6 10 9.3 7.6 12 4z"/><path d="M4 15.5c.8 2 2 3.4 3.6 4.4M20 15.5c-.8 2-2 3.4-3.6 4.4"/>',
  tummy: '<path d="M3.5 17.5h17"/><path d="M6 17.5c0-4 2.6-6.6 6-6.6s6 2.6 6 6.6"/><path d="M12 7.5V4.8M7.4 8.7 5.8 6.6M16.6 8.7l1.6-2.1"/>',
  photo: '<path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2.3l1.4-2h5.6l1.4 2h2.3A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z"/><circle cx="12" cy="12.8" r="3.3"/>',
  note: '<path d="M6 4h8.5L19 8.5V20H6z"/><path d="M14 4v5h5M9 13h7M9 16.5h4.5"/>',
  shield: '<path d="M12 3.500 5 6.200V11c0 4.600 2.900 7.900 7 9.500 4.100-1.600 7-4.900 7-9.500V6.200z"/><path d="M12 8.800v6M9 11.800h6"/>',
  up: '<path d="m6 14.500 6-6 6 6"/>',
  down: '<path d="m6 9.500 6 6 6-6"/>',
  tune: '<path d="M4 7.500h8.500M18 7.500h2M4 16.500h2M11.500 16.500H20"/><circle cx="15.300" cy="7.500" r="2.700"/><circle cx="8.700" cy="16.500" r="2.700"/>',
  left: '<path d="m14.5 6-6 6 6 6"/>',
  right: '<path d="m9.5 6 6 6-6 6"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  trash: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.9 13h9.2l.9-13M10.3 11v5.5M13.7 11v5.5"/>',
  clock: '<circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/>',
  cloud: '<path d="M7.5 18.5a4 4 0 0 1-.4-8 5.3 5.3 0 0 1 10-.6 4.3 4.3 0 0 1-.6 8.6"/><path d="M12 20.5v-7M9.3 15.8l2.7-2.7 2.7 2.7"/>',
  offline: '<path d="M3 3l18 18M8.6 15.4a5 5 0 0 1 6.8 0M5.5 12a9.4 9.4 0 0 1 4-2.3M18.5 12a9.5 9.5 0 0 0-5-2.6M12 19h.01"/>',
  alert: '<path d="M12 4 2.8 19.5h18.4z"/><path d="M12 10v4.5M12 17h.01"/>',
  chat: '<path d="M4 6.5A1.5 1.5 0 0 1 5.5 5h13A1.5 1.5 0 0 1 20 6.5v8a1.5 1.5 0 0 1-1.5 1.5H11l-4.5 3.7V16h-1A1.5 1.5 0 0 1 4 14.5z"/>',
  user: '<circle cx="12" cy="8.3" r="3.8"/><path d="M4.8 20c.7-3.8 3.6-5.8 7.2-5.8s6.5 2 7.2 5.8"/>',
  phone: '<rect x="6.5" y="3" width="11" height="18" rx="2.5"/><path d="M10.8 18h2.4"/>',
  moon: '<path d="M19.5 14.3A8 8 0 0 1 9.7 4.5a8 8 0 1 0 9.8 9.8z"/>',
  file: '<path d="M12 4v10.5M7.8 10.5l4.2 4.2 4.2-4.2M4.5 19.5h15"/>',
  pause: '<path d="M8.5 6v12M15.5 6v12"/>',
  play: '<path d="M8 5.5v13l10.5-6.5z"/>',
  swap: '<path d="M4.5 9h14l-3.5-3.5M19.5 15h-14L9 18.5"/>',
  edit: '<path d="M4.500 19.500l1-4L16 5a2.100 2.100 0 0 1 3 3L8.500 18.500z"/><path d="M14 7l3 3"/>',
  key: '<circle cx="8" cy="15.500" r="4"/><path d="m11 12.500 8.500-8.500M16 7.500l3 3"/>',
  "bell-off": '<path d="M3.5 3.5l17 17M8 6.300A5.500 5.500 0 0 1 17.500 10v3.500M6.500 9.500V14L5 17h11.500M10.300 20h3.400"/>',
  calendar: '<rect x="4" y="5.5" width="16" height="14.5" rx="2"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>',
  close: '<path d="M7 7l10 10M17 7 7 17"/>',
  send: '<path d="M12 19V6M6 11.500l6-6 6 6"/>',
  mic: '<rect x="9" y="3.5" width="6" height="11" rx="3"/><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v2.500"/>',
  expand: '<path d="M9 4.500H4.500V9M15 4.500h4.500V9M9 19.500H4.500V15M15 19.500h4.500V15"/>',
  bolt: '<path d="M13 3.500 5.500 13.500H12l-1 7 7.500-10H12z"/>',
  ruler: '<path d="M4 16.2 16.2 4 20 7.8 7.8 20z"/><path d="m7.5 12.7 2 2M10.3 9.9l1.4 1.4M13 7.2l2 2"/>',
};
export const icon = (name, cls = "") =>
  `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${P[name] || P.note}</svg>`;

/** Jendela kamar: langit mengikuti waktu. Botol dan pot di ambang; tidak ada tokoh. */
export function windowScene(part) {
  const night = part === "malam";
  const sky = night
    ? `<circle class="moon" cx="96" cy="37" r="15"/><circle class="sky-${part}" cx="103" cy="32" r="13"/>
       <g class="star"><path d="M42 26v7M38.5 29.5h7M62 47v5M59.5 49.5h5M118 62v5M115.5 64.5h5"/></g>`
    : `<circle class="sun sun-${part}" cx="${part === "siang" ? 84 : part === "pagi" ? 52 : 108}" cy="${part === "siang" ? 32 : 52}" r="13"/>
       <path class="cloud" d="M88 56h27a6.5 6.5 0 0 0-1-13 9.5 9.5 0 0 0-18-1.500A7.5 7.5 0 0 0 88 56z"/>`;
  return `<svg class="scene" viewBox="0 0 168 138" aria-hidden="true" focusable="false">
    <defs><clipPath id="pane"><path d="M26 104V58a56 46 0 0 1 112 0v46z"/></clipPath></defs>
    <g clip-path="url(#pane)">
      <rect class="sky-${part}" x="20" y="6" width="128" height="104"/>
      ${sky}
      <path class="hill-far" d="M14 96c22-24 46-22 66-7s42 9 74-9v32H14z"/>
      <path class="hill-near" d="M14 108c30-16 60-14 84-5s40 3 56-3v14H14z"/>
    </g>
    <path class="frame" d="M26 104V58a56 46 0 0 1 112 0v46zM82 12v92M26 66h112"/>
    <path class="curtain" d="M12 13h20c7 26 4 58-6 91H12zM156 13h-20c-7 26-4 58 6 91h14z"/>
    <path class="rod" d="M8 12h152"/>
    <rect class="sill" x="12" y="104" width="144" height="9" rx="4.5"/>
    <g class="bottle"><path class="glass" d="M106 80h17v20a4.5 4.5 0 0 1-4.5 4.500h-8a4.5 4.5 0 0 1-4.5-4.500z"/>
      <path class="milk" d="M106 89h17v11a4.5 4.5 0 0 1-4.5 4.500h-8a4.5 4.5 0 0 1-4.5-4.500z"/>
      <rect class="cap" x="105" y="75" width="19" height="6" rx="2"/><path class="teat" d="M110 75c0-5 2-5 2.5-8h4c.5 3 2.5 3 2.5 8z"/>
      <path class="tick" d="M118 85h4M118 90h4M118 95h4"/></g>
    <g><path class="leaf" d="M52 88c-9-1-12-7-12-13 7 0 12 4 12 13zM53 88c0-11 5-16 13-17 1 9-4 16-13 17zM52 90c-2-7 0-15 1-19 3 5 3 13 1 19z"/>
      <path class="pot" d="M44 88h18l-2.5 16h-13z"/></g>
  </svg>`;
}
