const SVG = {
  profile: '<svg viewBox="0 0 24 24"><path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm0 2c-4.4 0-8 2-8 4.5V20h16v-1.5c0-2.5-3.6-4.5-8-4.5z"/></svg>',
  messages: '<svg viewBox="0 0 24 24"><path d="M4 4h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H8l-4 4V6a2 2 0 0 1 2-2z"/></svg>',
  map: '<svg viewBox="0 0 24 24"><path d="M12 2a7 7 0 0 0-7 7c0 5.25 7 13 7 13s7-7.75 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6a2.5 2.5 0 0 1 0 5.5z"/></svg>',
  library: '<svg viewBox="0 0 24 24"><path d="M6 2h12a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm2 4v2h8V6H8zm0 4v2h8v-2H8z"/></svg>',
  settings: '<svg viewBox="0 0 24 24"><path d="M19.1 12.9c.1-.3.1-.6.1-.9s0-.6-.1-.9l2.1-1.6-2-3.5-2.5 1a7.4 7.4 0 0 0-1.6-.9l-.4-2.6h-4l-.4 2.6a7.4 7.4 0 0 0-1.6.9l-2.5-1-2 3.5 2.1 1.6c-.1.3-.1.6-.1.9s0 .6.1.9l-2.1 1.6 2 3.5 2.5-1c.5.4 1 .7 1.6.9l.4 2.6h4l.4-2.6c.6-.2 1.1-.5 1.6-.9l2.5 1 2-3.5-2.1-1.6zM12 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z"/></svg>',
  sword: '<svg viewBox="0 0 24 24"><path d="M6.9 5L5 6.9 10.6 12.5 7 16.1l-2-2-1.4 1.4 2.1 2.1-2.1 2.1 1.4 1.4 2.1-2.1 2.1 2.1 1.4-1.4-2-2 3.6-3.6L17.1 19 19 17.1 6.9 5z"/></svg>',
  shield: '<svg viewBox="0 0 24 24"><path d="M12 2L4 5v6.1c0 5 3.4 9.7 8 10.9 4.6-1.2 8-5.9 8-10.9V5l-8-3z"/></svg>',
  star: '<svg viewBox="0 0 24 24"><path d="M12 2l2.9 6.3 6.9.6-5.2 4.6 1.6 6.8L12 16.8 5.8 20.3l1.6-6.8-5.2-4.6 6.9-.6z"/></svg>',
  logout: '<svg viewBox="0 0 24 24"><path d="M10 17l5-5-5-5v3H3v4h7v3zm9-14h-7v2h7v14h-7v2h7a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2z"/></svg>',
  back: '<svg viewBox="0 0 24 24"><path d="M18.3 5.7 12 12l6.3 6.3-1.4 1.4L10.6 13.4 4.3 19.7 2.9 18.3 9.2 12 2.9 5.7l1.4-1.4 6.3 6.3 6.3-6.3z"/></svg>'
};

export const MENU_TREE = [
  {
    id: "auth", label: "Account / Auth", icon: SVG.profile,
    desc: "Login, switch player profile, or disconnect.",
    children: [
      { id: "login_kirito", label: "Login: Kirito", icon: SVG.star, desc: "Lv. 78 • Dual Blades", action: "login", payload: "Kirito (Lv. 78)" },
      { id: "login_asuna", label: "Login: Asuna", icon: SVG.shield, desc: "Lv. 76 • Knights of Blood", action: "login", payload: "Asuna (Lv. 76)" },
      { id: "logout_now", label: "Log Out", icon: SVG.logout, desc: "End active session.", action: "logout" }
    ]
  },
  {
    id: "profile", label: "Profile", icon: SVG.profile,
    desc: "Player stats, gear, and sword skills.",
    children: [
      {
        id: "gear", label: "Equipment", icon: SVG.shield, desc: "Equipped weapons & coat.",
        children: [
          { id: "w_elucidator", label: "Elucidator", icon: SVG.sword, desc: "ATK +115 • Floor 50 Drop", action: "toast", payload: "Equipped Elucidator" },
          { id: "a_coat", label: "Midnight Coat", icon: SVG.shield, desc: "DEF +62 • High Mobility", action: "toast", payload: "Equipped Midnight Coat" }
        ]
      },
      {
        id: "skills", label: "Skills", icon: SVG.sword, desc: "Active OSS techniques.",
        children: [
          { id: "s_starburst", label: "Starburst Stream", icon: SVG.star, desc: "16-hit dual-blade combo", action: "toast", payload: "Primed Starburst Stream" },
          { id: "s_vorpal", label: "Vorpal Strike", icon: SVG.sword, desc: "High-pierce thrust", action: "toast", payload: "Primed Vorpal Strike" }
        ]
      }
    ]
  },
  {
    id: "inventory", label: "Inventory", icon: SVG.library,
    desc: "Potions, crystals, and Col wallet.",
    children: [
      { id: "potions", label: "Healing Crystal", icon: SVG.star, desc: "Restores 80% HP.", action: "toast", payload: "Used Healing Crystal" },
      { id: "wallet", label: "Col Wallet", icon: SVG.shield, desc: "124,500 Col available.", action: "toast", payload: "Wallet: 124,500 Col" }
    ]
  },
  {
    id: "map", label: "Map & Gates", icon: SVG.map,
    desc: "Floors, quests, and teleport plazas.",
    children: [
      { id: "floor1", label: "Floor 1 Plaza", icon: SVG.map, desc: "Town of Beginnings", action: "toast", payload: "Warp set: Floor 1" },
      { id: "boss", label: "Boss Corridor", icon: SVG.sword, desc: "Warning: High threat", action: "toast", payload: "Route locked: Boss Room" }
    ]
  },
  {
    id: "social", label: "Messages", icon: SVG.messages,
    desc: "Party invites and guild alerts.",
    children: [
      { id: "party", label: "Party Invite", icon: SVG.profile, desc: "Join Floor 74 raid.", action: "toast", payload: "Party invite accepted" },
      { id: "guild", label: "Guild Board", icon: SVG.messages, desc: "3 new notices.", action: "toast", payload: "Opened Guild Board" }
    ]
  },
  {
    id: "system", label: "System", icon: SVG.settings,
    desc: "Audio, demo AR mode, and exit.",
    children: [
      { id: "sfx", label: "Toggle SFX", icon: SVG.settings, desc: "Mute or unmute chimes.", action: "sfx" },
      { id: "exit", label: "Exit Menu", icon: SVG.back, desc: "Stow Cardinal HUD.", action: "close" }
    ]
  }
];

export const SFX = (() => {
  let ctx = null;
  let enabled = true;

  function unlock() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === "suspended") ctx.resume().catch(() => {});
  }

  function tone(freq, endFreq, dur, type = "sine", gain = 0.11, delay = 0) {
    if (!enabled) return;
    unlock();
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  return {
    unlock,
    toggle() { enabled = !enabled; if (enabled) this.select(); return enabled; },
    open() { tone(520, 1040, 0.11); tone(1040, 1320, 0.12, "triangle", 0.07, 0.06); },
    close() { tone(820, 300, 0.14); },
    hover() { tone(1120, 1240, 0.035, "sine", 0.06); },
    select() { tone(720, 1080, 0.06, "triangle", 0.12); tone(1080, 1560, 0.1, "sine", 0.12, 0.045); },
    logout() { tone(580, 220, 0.22); }
  };
})();