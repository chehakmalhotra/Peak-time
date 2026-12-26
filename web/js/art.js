// The pictures: turntables, the crowd and the icon for each spot. All drawn as SVG.
const vinyl = (g, x, y, r) =>
  `<g class="disc"><circle cx="${x}" cy="${y}" r="${r}" fill="#1c0510"/><g fill="none" stroke="#5a2440" stroke-width="${r * 0.02}"><circle cx="${x}" cy="${y}" r="${r * 0.88}"/><circle cx="${x}" cy="${y}" r="${r * 0.76}"/><circle cx="${x}" cy="${y}" r="${r * 0.64}"/><circle cx="${x}" cy="${y}" r="${r * 0.52}"/></g><path d="M${x} ${y - r * 0.94}A${r * 0.94} ${r * 0.94} 0 0 1 ${x + r * 0.66} ${y - r * 0.66}L${x} ${y}Z" fill="#fff" opacity=".13"/><circle cx="${x}" cy="${y}" r="${r * 0.38}" fill="var(--g${g})"/><path d="M${x - r * 0.2} ${y - r * 0.14}h${r * 0.4}" stroke="#1c0510" stroke-width="${r * 0.06}"/><circle cx="${x}" cy="${y}" r="${r * 0.05}" fill="#fff1e0"/></g>`;
const deck = (g, x) =>
  `<rect x="${x}" y="96" width="250" height="215" rx="12" fill="#ffeeda"/><rect x="${x}" y="292" width="250" height="19" rx="8" fill="#d9a994"/><circle cx="${x + 108}" cy="192" r="92" fill="#e4bda6"/>${vinyl(g, x + 108, 192, 86)}<path d="M${x + 224} 122v62l-52 44" fill="none" stroke="#2b0a18" stroke-width="7" stroke-linejoin="round"/><circle cx="${x + 224}" cy="122" r="15" fill="#2b0a18"/><rect x="${x + 218}" y="216" width="13" height="66" rx="6" fill="#c98f7d"/><rect x="${x + 213}" y="240" width="23" height="12" rx="3" fill="#2b0a18"/>`;
const knobs = [0, 1, 2]
  .map((r) =>
    [0, 1]
      .map(
        (c) =>
          `<circle cx="${476 + c * 48}" cy="${128 + r * 36}" r="12" fill="var(--g${(r + c) % 4})"/><path d="M${476 + c * 48} ${128 + r * 36}l6-9" stroke="#1c0510" stroke-width="3"/>`,
      )
      .join(''),
  )
  .join('');
const crowd = Array.from({ length: 23 }, (_, i) => {
  const x = -60 + i * 52,
    y = 352 + ((i * 37) % 26),
    a = i % 3;
  return `<g fill="${i % 2 ? '#1c0510' : '#2b0a18'}"><circle cx="${x}" cy="${y}" r="21"/><path d="M${x - 34} 460q0-82 34-82t34 82z"/>${a ? `<path d="M${x + (a > 1 ? 24 : -24)} ${y + 52}L${x + (a > 1 ? 34 : -30)} ${y - 38}" stroke="${i % 2 ? '#1c0510' : '#2b0a18'}" stroke-width="13" stroke-linecap="round"/>` : ''}</g>`;
}).join('');
$('art').innerHTML =
  `<svg viewBox="100 40 800 380" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Two turntables and a mixer in front of a dancing crowd"><path d="M500 -200L-100 420H260Z M500 -200L740 420H1100Z" fill="#ff7a4a"/><path d="M500 -200L380 420H620Z" fill="#ff9a5c"/><rect x="-100" y="300" width="1200" height="140" fill="#8c1c22"/>${deck(0, 180)}<rect x="440" y="84" width="120" height="227" rx="10" fill="#43132a"/>${knobs}<path d="M476 232v52M524 232v52M462 298h76" stroke="#1c0510" stroke-width="6"/><rect x="466" y="246" width="20" height="11" fill="#fff1e0"/><rect x="514" y="262" width="20" height="11" fill="#fff1e0"/>${deck(2, 570)}${crowd}</svg>`;
const IC = {
  shop: '<rect x="4" y="8" width="30" height="32" fill="var(--g2)"/><circle cx="36" cy="24" r="14" fill="#1c0510"/><circle cx="36" cy="24" r="5" fill="var(--g3)"/><rect x="4" y="8" width="26" height="32" fill="var(--g2)"/><circle cx="17" cy="24" r="7" fill="#ffeeda"/>',
  dip: '<path d="M4 18h44l-5 24H9z" fill="#b5673f"/><path d="M10 18l3-14 12 2-1 12z" fill="var(--g1)"/><path d="M24 18V2h12v16z" fill="var(--g0)"/><path d="M34 18l4-12 8 3-3 9z" fill="var(--g2)"/><path d="M4 18h44l-1 6H5z" fill="#d98a57"/>',
  studio:
    '<rect x="3" y="12" width="46" height="28" rx="4" fill="#ffeeda"/><path d="M12 17v18M22 17v18M32 17v18M41 17v18" stroke="#c98f7d" stroke-width="3"/><path d="M8 29h8M18 21h8M28 26h8M37 32h8" stroke="var(--hit)" stroke-width="5"/>',
  gig: '<path d="M26 2L6 42h40z" fill="var(--g3)" opacity=".5"/><rect x="21" y="0" width="10" height="7" fill="#ffeeda"/><circle cx="26" cy="22" r="7" fill="#ffeeda"/><path d="M12 42q0-13 14-13t14 13z" fill="var(--hit)"/><path d="M18 22a8 8 0 0116 0" fill="none" stroke="#1c0510" stroke-width="3"/>',
  wed: '<path d="M4 42V20Q26-8 48 20v22h-9V24Q26 10 13 24v18z" fill="var(--g3)"/><path d="M4 20Q26-8 48 20" fill="none" stroke="var(--hit)" stroke-width="5" stroke-dasharray="5 4"/><circle cx="26" cy="32" r="8" fill="var(--g2)"/>',
  gear: '<rect x="8" y="2" width="36" height="40" rx="4" fill="#ffeeda"/><circle cx="26" cy="28" r="10" fill="#1c0510"/><circle cx="26" cy="28" r="4" fill="var(--g0)"/><circle cx="26" cy="10" r="5" fill="#1c0510"/>',
  usb: '<path d="M6 20L22 4l22 22-16 16z" fill="var(--g1)" transform="rotate(8 26 22)"/><path d="M2 14L14 2l6 6L8 20z" fill="#ffeeda"/><circle cx="29" cy="27" r="5" fill="#1c0510"/>',
  viral:
    '<rect x="14" y="1" width="25" height="42" rx="5" fill="#ffeeda"/><rect x="17" y="6" width="19" height="30" fill="var(--hit)"/><path d="M26.500 28l-7-7q-1-6 4-6 2 0 3 3 1-3 3-3 5 0 4 6z" fill="#ffeeda"/>',
};
