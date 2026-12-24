// Original two-tone silhouettes, with a shared bevel and base.
const bodies = {
  p: '<path d="M15 36Q20 31 20 24Q14 22 14 16A10 10 0 1 1 30 24Q30 31 35 36Z"/>',
  r: '<path d="M12 37L15 22L10 17V7H16V13H22V7H28V13H34V7H40V17L35 22L38 37Z"/><path d="M15 22H35M13 17H37"/>',
  n: '<path d="M11 38Q12 32 22 27L25 21L15 26L10 26L7 20L16 9L16 4L23 7Q43 8 40 38Z"/><path d="M22 8L25 4L27 10M10 22L13 21M28 12Q36 18 35 31" fill="none"/><circle cx="19" cy="14" r="1.8" fill="var(--ink)" stroke="none"/>',
  b: '<path d="M21 10Q8 22 18 29L12 37H38L32 29Q42 22 29 10L25 7Z"/><circle cx="25" cy="6" r="3"/><path d="M19 29H31M31 13L24 22M15 34H35"/>',
  q: '<path d="M13 37L6 14L16 24L15 10L22 22L25 7L28 22L35 10L34 24L44 14L37 37Z"/><path d="M12 32Q25 29 38 32"/>' +
    [[6,14],[15,10],[25,7],[35,10],[44,14]].map(([x,y]) => '<circle cx="'+x+'" cy="'+y+'" r="2.6"/>').join(''),
  k: '<path d="M25 3V13M20 7H30" stroke-width="3"/><path d="M25 12C20 12 18 17 20 21C9 12 3 23 14 33L13 37H37L36 33C47 23 41 12 30 21C32 17 30 12 25 12Z"/><path d="M25 29V23M14 33Q25 30 36 33"/>'
}
export function figure(type, color) {
  return '<svg aria-hidden="true" viewBox="0 0 50 50" class="piece '+color+'"><g fill="var(--body)" stroke="var(--ink)" stroke-width="2.15" stroke-linejoin="round" stroke-linecap="round">' +
    bodies[type] + '<path d="M12 37H38L42 43Q43 45 40 45H10Q7 45 8 43Z"/></g></svg>'
}

export const fox = `<svg aria-hidden="true" viewBox="0 0 64 64">
  <circle cx="32" cy="32" r="32" fill="#ffe2c4"/>
  <path d="M11 37L9 10Q10 7 26 18Q32 16 38 18Q54 7 55 10L53 37Z" fill="#d76532"/>
  <path d="M15 26L13 15L23 23M49 26L51 15L41 23" fill="#503d38"/>
  <path d="M5 40Q14 18 32 18T59 40Q55 48 32 56Q9 48 5 40Z" fill="#f58440"/>
  <path d="M5 40Q22 38 32 47Q42 38 59 40Q50 51 32 56Q14 51 5 40Z" fill="#fff9e8"/>
  <g fill="#322c28"><ellipse cx="22" cy="35" rx="2.2" ry="3"/><ellipse cx="42" cy="35" rx="2.2" ry="3"/><path d="M28 44Q32 42 36 44Q35 49 32 49T28 44"/></g>
</svg>`

export const sticker = `<svg aria-hidden="true" class="sticker" viewBox="0 0 185 118">
 <g stroke="#422e29" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round">
 <path d="M73 108Q54 74 65 60L115 65L128 108Z" fill="#f48b47"/>
 <path d="M34 58L28 15Q29 9 57 26Q77 18 94 25Q120 4 122 13L119 52L132 64L124 65L129 72Q83 109 28 76L33 72L22 70Z" fill="#ff934c"/>
 <path d="M38 39L35 22L51 32M101 31L114 20L113 38" fill="#674138" stroke="none"/>
 <path d="M29 69Q55 60 75 75Q91 58 123 66L121 68L125 72Q81 105 32 76L36 71Z" fill="#fff6df" stroke="none"/>
 <path d="M49 57Q54 49 60 56M90 54Q94 47 100 53M68 65Q73 64 78 65Q75 71 73 71Z" fill="#422e29"/>
 <path d="M73 70Q66 80 61 72M73 70Q81 79 86 70" fill="none"/>
 <path d="M38 62L48 61M102 59L112 58" stroke="#ea6435" stroke-width="5"/>
 <path d="M54 108C45 101 49 87 60 88Q73 88 71 108M95 108C90 97 99 86 108 90Q118 93 114 108Z" fill="#fff3d7"/>
 <path d="M131 107L136 95L140 81Q125 68 142 65L151 62L157 70L152 75L144 74Q142 81 154 85L157 98L162 107Z" fill="#fffaf0"/>
 <path d="M134 98H157M151 69H150M19 109H173" fill="none"/>
 <path d="M146 20Q147 31 156 32Q147 35 146 45Q144 34 136 32Q145 30 146 20ZM15 34L17 40L23 42L17 44L15 51L13 44L7 42L13 40Z" fill="#f5bf50" stroke="#db943f" stroke-width="1.7"/>
 </g></svg>`

const icons = {
  undo: '<path d="M9 5L3 11L9 17M3 11H14Q21 11 21 19"/>',
  flip: '<path d="M4 9V4L8 8M20 15V20L16 16M4 9A8.5 8.5 0 0 1 20 9M20 15A8.5 8.5 0 0 1 4 15"/>',
  hint: '<path d="M9 17H15C15 14 19 13 19 9A7 7 0 0 0 5 9C5 13 9 14 9 17ZM10 21H14"/>',
  plus: '<path d="M5 12H19M12 5V19"/>',
  send: '<path d="M12 20V4M5 11L12 4L19 11"/>',
  chat: '<path d="M4 15A8 8 0 0 1 3 11C3 6 7 3 12 3S21 6 21 11S17 19 12 19H9L4 21Z"/><path d="M8 11H8.1M12 11H12.1M16 11H16.1" stroke-width="2.5"/>',
  history: '<path d="M8 6H20M8 12H20M8 18H20M3 6H4M3 12H4M3 18H4"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21V19Q5 14 12 14T20 19V21"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9A2.5 2.5 0 1 1 13 11.5Q12 12 12 13.5M12 17V17.1"/>',
  close: '<path d="M6 6L18 18M6 18L18 6"/>'
}
export function icon(name) {
  return '<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+icons[name]+'</svg>'
}
