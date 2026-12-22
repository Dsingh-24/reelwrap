/**
 * Crisp Canvas-rendered rounded-rect country flags (works identically on Linux, macOS,
 * Windows, iOS, Android, and headless video exports — zero emoji tofu boxes!).
 */

function rrect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.closePath();
}

const FLAG_DRAWS = {
  IN: (ctx, x, y, w, h) => {
    ctx.fillStyle = '#FF9933'; ctx.fillRect(x, y, w, h / 3);
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(x, y + h / 3, w, h / 3);
    ctx.fillStyle = '#138808'; ctx.fillRect(x, y + (h * 2) / 3, w, h / 3);
    ctx.fillStyle = '#000080';
    ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, h * 0.13, 0, Math.PI * 2); ctx.fill();
  },
  TH: (ctx, x, y, w, h) => {
    ctx.fillStyle = '#A51931'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#F4F5F8'; ctx.fillRect(x, y + h * 0.17, w, h * 0.66);
    ctx.fillStyle = '#2D2A4A'; ctx.fillRect(x, y + h * 0.33, w, h * 0.34);
  },
  LA: (ctx, x, y, w, h) => {
    ctx.fillStyle = '#CE1126'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#002868'; ctx.fillRect(x, y + h * 0.25, w, h * 0.5);
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, h * 0.19, 0, Math.PI * 2); ctx.fill();
  },
  VN: (ctx, x, y, w, h) => {
    ctx.fillStyle = '#DA251D'; ctx.fillRect(x, y, w, h);
    drawStar(ctx, x + w / 2, y + h / 2, h * 0.26, '#FFFF00');
  },
  KH: (ctx, x, y, w, h) => {
    ctx.fillStyle = '#032EA1'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#E00025'; ctx.fillRect(x, y + h * 0.25, w, h * 0.5);
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(x + w * 0.36, y + h * 0.42, w * 0.28, h * 0.2);
    ctx.fillRect(x + w * 0.46, y + h * 0.32, w * 0.08, h * 0.12);
  },
  ID: (ctx, x, y, w, h) => {
    ctx.fillStyle = '#CE1126'; ctx.fillRect(x, y, w, h / 2);
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(x, y + h / 2, w, h / 2);
  },
  JP: (ctx, x, y, w, h) => {
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#BC002D';
    ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, h * 0.29, 0, Math.PI * 2); ctx.fill();
  },
  KR: (ctx, x, y, w, h) => {
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#CD2E3A';
    ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, h * 0.24, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#0047A0';
    ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, h * 0.24, 0, Math.PI); ctx.fill();
  },
  SG: (ctx, x, y, w, h) => {
    ctx.fillStyle = '#EF3340'; ctx.fillRect(x, y, w, h / 2);
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(x, y + h / 2, w, h / 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.arc(x + w * 0.24, y + h * 0.25, h * 0.14, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#EF3340';
    ctx.beginPath(); ctx.arc(x + w * 0.29, y + h * 0.25, h * 0.13, 0, Math.PI * 2); ctx.fill();
  },
  MY: (ctx, x, y, w, h) => {
    for (let i = 0; i < 7; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#CC0001' : '#FFFFFF';
      ctx.fillRect(x, y + (h * i) / 7, w, h / 7 + 0.5);
    }
    ctx.fillStyle = '#010066'; ctx.fillRect(x, y, w * 0.48, h * 0.57);
    ctx.fillStyle = '#FFCC00';
    ctx.beginPath(); ctx.arc(x + w * 0.2, y + h * 0.28, h * 0.16, 0, Math.PI * 2); ctx.fill();
  },
  NP: (ctx, x, y, w, h) => {
    ctx.fillStyle = '#003893'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#DC143C';
    ctx.beginPath();
    ctx.moveTo(x + w * 0.18, y + h * 0.08);
    ctx.lineTo(x + w * 0.78, y + h * 0.45);
    ctx.lineTo(x + w * 0.42, y + h * 0.45);
    ctx.lineTo(x + w * 0.84, y + h * 0.92);
    ctx.lineTo(x + w * 0.18, y + h * 0.92);
    ctx.closePath();
    ctx.fill();
  },
  LK: (ctx, x, y, w, h) => {
    ctx.fillStyle = '#FFBE29'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#00534E'; ctx.fillRect(x + w * 0.08, y + h * 0.12, w * 0.14, h * 0.76);
    ctx.fillStyle = '#EB7400'; ctx.fillRect(x + w * 0.22, y + h * 0.12, w * 0.14, h * 0.76);
    ctx.fillStyle = '#8D153A'; ctx.fillRect(x + w * 0.4, y + h * 0.12, w * 0.52, h * 0.76);
  },
  MV: (ctx, x, y, w, h) => {
    ctx.fillStyle = '#D21034'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#007E3A'; ctx.fillRect(x + w * 0.18, y + h * 0.2, w * 0.64, h * 0.6);
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.arc(x + w * 0.52, y + h / 2, h * 0.19, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#007E3A';
    ctx.beginPath(); ctx.arc(x + w * 0.58, y + h / 2, h * 0.17, 0, Math.PI * 2); ctx.fill();
  },
  AE: (ctx, x, y, w, h) => {
    ctx.fillStyle = '#00732F'; ctx.fillRect(x, y, w, h / 3);
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(x, y + h / 3, w, h / 3);
    ctx.fillStyle = '#000000'; ctx.fillRect(x, y + (h * 2) / 3, w, h / 3);
    ctx.fillStyle = '#FF0000'; ctx.fillRect(x, y, w * 0.26, h);
  },
  FR: (ctx, x, y, w, h) => {
    ctx.fillStyle = '#002395'; ctx.fillRect(x, y, w / 3, h);
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(x + w / 3, y, w / 3, h);
    ctx.fillStyle = '#ED2939'; ctx.fillRect(x + (w * 2) / 3, y, w / 3, h);
  },
  IT: (ctx, x, y, w, h) => {
    ctx.fillStyle = '#009246'; ctx.fillRect(x, y, w / 3, h);
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(x + w / 3, y, w / 3, h);
    ctx.fillStyle = '#CE2B37'; ctx.fillRect(x + (w * 2) / 3, y, w / 3, h);
  },
  DE: (ctx, x, y, w, h) => {
    ctx.fillStyle = '#000000'; ctx.fillRect(x, y, w, h / 3);
    ctx.fillStyle = '#DD0000'; ctx.fillRect(x, y + h / 3, w, h / 3);
    ctx.fillStyle = '#FFCE00'; ctx.fillRect(x, y + (h * 2) / 3, w, h / 3);
  },
  ES: (ctx, x, y, w, h) => {
    ctx.fillStyle = '#AA151B'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#F1BF00'; ctx.fillRect(x, y + h * 0.25, w, h * 0.5);
  },
  PT: (ctx, x, y, w, h) => {
    ctx.fillStyle = '#006600'; ctx.fillRect(x, y, w * 0.4, h);
    ctx.fillStyle = '#FF0000'; ctx.fillRect(x + w * 0.4, y, w * 0.6, h);
    ctx.fillStyle = '#FFCC00';
    ctx.beginPath(); ctx.arc(x + w * 0.4, y + h / 2, h * 0.16, 0, Math.PI * 2); ctx.fill();
  },
  NL: (ctx, x, y, w, h) => {
    ctx.fillStyle = '#AE1C28'; ctx.fillRect(x, y, w, h / 3);
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(x, y + h / 3, w, h / 3);
    ctx.fillStyle = '#21468B'; ctx.fillRect(x, y + (h * 2) / 3, w, h / 3);
  },
  CH: (ctx, x, y, w, h) => {
    ctx.fillStyle = '#D52B1E'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(x + w * 0.41, y + h * 0.2, w * 0.18, h * 0.6);
    ctx.fillRect(x + w * 0.28, y + h * 0.39, w * 0.44, h * 0.22);
  },
  AT: (ctx, x, y, w, h) => {
    ctx.fillStyle = '#ED2939'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(x, y + h / 3, w, h / 3);
  },
  GB: (ctx, x, y, w, h) => {
    ctx.fillStyle = '#012169'; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = h * 0.24;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y + h); ctx.moveTo(x + w, y); ctx.lineTo(x, y + h); ctx.stroke();
    ctx.strokeStyle = '#C8102E'; ctx.lineWidth = h * 0.11;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y + h); ctx.moveTo(x + w, y); ctx.lineTo(x, y + h); ctx.stroke();
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(x + w * 0.38, y, w * 0.24, h); ctx.fillRect(x, y + h * 0.34, w, h * 0.32);
    ctx.fillStyle = '#C8102E'; ctx.fillRect(x + w * 0.43, y, w * 0.14, h); ctx.fillRect(x, y + h * 0.41, w, h * 0.18);
  },
  US: (ctx, x, y, w, h) => {
    for (let i = 0; i < 7; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#B22234' : '#FFFFFF';
      ctx.fillRect(x, y + (h * i) / 7, w, h / 7 + 0.5);
    }
    ctx.fillStyle = '#3C3B6E'; ctx.fillRect(x, y, w * 0.46, h * 0.56);
  },
  CA: (ctx, x, y, w, h) => {
    ctx.fillStyle = '#FF0000'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(x + w * 0.25, y, w * 0.5, h);
    ctx.fillStyle = '#FF0000';
    ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, h * 0.16, 0, Math.PI * 2); ctx.fill();
  },
  GR: (ctx, x, y, w, h) => {
    ctx.fillStyle = '#0D5EAF'; ctx.fillRect(x, y, w, h);
    for (let i = 1; i < 9; i += 2) {
      ctx.fillStyle = '#FFFFFF'; ctx.fillRect(x, y + (h * i) / 9, w, h / 9);
    }
    ctx.fillStyle = '#0D5EAF'; ctx.fillRect(x, y, w * 0.42, h * 0.55);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(x + w * 0.16, y, w * 0.1, h * 0.55);
    ctx.fillRect(x, y + h * 0.22, w * 0.42, h * 0.12);
  },
  TR: (ctx, x, y, w, h) => {
    ctx.fillStyle = '#E30A17'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.arc(x + w * 0.42, y + h / 2, h * 0.26, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#E30A17';
    ctx.beginPath(); ctx.arc(x + w * 0.48, y + h / 2, h * 0.21, 0, Math.PI * 2); ctx.fill();
    drawStar(ctx, x + w * 0.67, y + h / 2, h * 0.12, '#FFFFFF');
  },
  AU: (ctx, x, y, w, h) => {
    ctx.fillStyle = '#00008B'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(x + w * 0.18, y, w * 0.09, h * 0.45); ctx.fillRect(x, y + h * 0.18, w * 0.45, h * 0.1);
    ctx.fillStyle = '#FF0000'; ctx.fillRect(x + w * 0.205, y, w * 0.04, h * 0.45); ctx.fillRect(x, y + h * 0.21, w * 0.45, h * 0.05);
    drawStar(ctx, x + w * 0.72, y + h * 0.62, h * 0.09, '#FFFFFF');
    drawStar(ctx, x + w * 0.24, y + h * 0.72, h * 0.12, '#FFFFFF');
  },
  NZ: (ctx, x, y, w, h) => {
    ctx.fillStyle = '#00247D'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(x + w * 0.18, y, w * 0.09, h * 0.45); ctx.fillRect(x, y + h * 0.18, w * 0.45, h * 0.1);
    ctx.fillStyle = '#CC142B'; ctx.fillRect(x + w * 0.205, y, w * 0.04, h * 0.45); ctx.fillRect(x, y + h * 0.21, w * 0.45, h * 0.05);
    drawStar(ctx, x + w * 0.74, y + h * 0.34, h * 0.09, '#CC142B');
    drawStar(ctx, x + w * 0.72, y + h * 0.72, h * 0.09, '#CC142B');
  },
  IS: (ctx, x, y, w, h) => {
    ctx.fillStyle = '#02529C'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(x + w * 0.28, y, w * 0.18, h); ctx.fillRect(x, y + h * 0.37, w, h * 0.26);
    ctx.fillStyle = '#DC1E35'; ctx.fillRect(x + w * 0.32, y, w * 0.1, h); ctx.fillRect(x, y + h * 0.43, w, h * 0.14);
  },
  CN: (ctx, x, y, w, h) => {
    ctx.fillStyle = '#DE2910'; ctx.fillRect(x, y, w, h);
    drawStar(ctx, x + w * 0.24, y + h * 0.3, h * 0.16, '#FFDE00');
  },
  EG: (ctx, x, y, w, h) => {
    ctx.fillStyle = '#CE1126'; ctx.fillRect(x, y, w, h / 3);
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(x, y + h / 3, w, h / 3);
    ctx.fillStyle = '#000000'; ctx.fillRect(x, y + (h * 2) / 3, w, h / 3);
  },
  MA: (ctx, x, y, w, h) => {
    ctx.fillStyle = '#C1272D'; ctx.fillRect(x, y, w, h);
    drawStar(ctx, x + w / 2, y + h / 2, h * 0.22, '#006233');
  },
  ZA: (ctx, x, y, w, h) => {
    ctx.fillStyle = '#DE3831'; ctx.fillRect(x, y, w, h / 2);
    ctx.fillStyle = '#002395'; ctx.fillRect(x, y + h / 2, w, h / 2);
    ctx.fillStyle = '#007A4D'; ctx.fillRect(x, y + h * 0.34, w, h * 0.32);
    ctx.fillStyle = '#000000';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w * 0.38, y + h / 2); ctx.lineTo(x, y + h); ctx.closePath(); ctx.fill();
  },
  PH: (ctx, x, y, w, h) => {
    ctx.fillStyle = '#0038A8'; ctx.fillRect(x, y, w, h / 2);
    ctx.fillStyle = '#CE1126'; ctx.fillRect(x, y + h / 2, w, h / 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w * 0.42, y + h / 2); ctx.lineTo(x, y + h); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#FCD116';
    ctx.beginPath(); ctx.arc(x + w * 0.14, y + h / 2, h * 0.12, 0, Math.PI * 2); ctx.fill();
  },
  PE: (ctx, x, y, w, h) => {
    ctx.fillStyle = '#D91023'; ctx.fillRect(x, y, w / 3, h);
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(x + w / 3, y, w / 3, h);
    ctx.fillStyle = '#D91023'; ctx.fillRect(x + (w * 2) / 3, y, w / 3, h);
  },
  MX: (ctx, x, y, w, h) => {
    ctx.fillStyle = '#006847'; ctx.fillRect(x, y, w / 3, h);
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(x + w / 3, y, w / 3, h);
    ctx.fillStyle = '#CE1126'; ctx.fillRect(x + (w * 2) / 3, y, w / 3, h);
  },
  BR: (ctx, x, y, w, h) => {
    ctx.fillStyle = '#009C3B'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#FFDF00';
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y + h * 0.14);
    ctx.lineTo(x + w * 0.86, y + h / 2);
    ctx.lineTo(x + w / 2, y + h * 0.86);
    ctx.lineTo(x + w * 0.14, y + h / 2);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#002776';
    ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, h * 0.18, 0, Math.PI * 2); ctx.fill();
  },
};

function drawStar(ctx, cx, cy, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const ang = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? r : r * 0.42;
    const px = cx + Math.cos(ang) * rad;
    const py = cy + Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

export function drawFlag(ctx, iso, x, y, w, h) {
  const code = (iso || '').toUpperCase().slice(0, 2);
  ctx.save();
  rrect(ctx, x, y, w, h, Math.min(3, h * 0.16));
  ctx.clip();

  const fn = FLAG_DRAWS[code];
  if (fn) {
    fn(ctx, x, y, w, h);
  } else {
    // Clean fallback ISO badge
    ctx.fillStyle = '#2a3342';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 ${Math.round(h * 0.52)}px "JetBrains Mono", monospace`;
    ctx.fillText(code || '•', x + w / 2, y + h / 2 + 0.5);
  }

  ctx.restore();

  // Subtle hairline frame so white-edged flags (JP, ID, TH) read sharply
  ctx.save();
  rrect(ctx, x, y, w, h, Math.min(3, h * 0.16));
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

// Country name -> ISO-2 lookup for auto-flagging any destination
export const COUNTRY_TO_ISO = {
  India: 'IN', Thailand: 'TH', Laos: 'LA', Vietnam: 'VN', Cambodia: 'KH',
  Indonesia: 'ID', Japan: 'JP', 'South Korea': 'KR', Singapore: 'SG',
  Malaysia: 'MY', Nepal: 'NP', 'Sri Lanka': 'LK', Maldives: 'MV',
  UAE: 'AE', 'United Arab Emirates': 'AE', Qatar: 'QA', France: 'FR',
  Italy: 'IT', Germany: 'DE', Spain: 'ES', Portugal: 'PT',
  Netherlands: 'NL', Switzerland: 'CH', Austria: 'AT',
  'United Kingdom': 'GB', 'United States': 'US', Canada: 'CA',
  Greece: 'GR', Turkey: 'TR', Australia: 'AU', 'New Zealand': 'NZ',
  Iceland: 'IS', China: 'CN', Egypt: 'EG', Morocco: 'MA',
  'South Africa': 'ZA', Philippines: 'PH', Peru: 'PE', Mexico: 'MX',
  Brazil: 'BR', 'Hong Kong': 'CN', Taiwan: 'TW',
};

export function isoFromCountry(country) {
  return COUNTRY_TO_ISO[country] || '';
}
