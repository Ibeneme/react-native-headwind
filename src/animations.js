const { takeParts } = require('./resolve');
// Every animation class as plain data. No Reanimated import, so Node, Babel and tests can load it.
// Keyframes of one animation must list the same transform functions in the same order.
const LAND = [0.16, 1, 0.3, 1];       // quick start, soft landing
const STANDARD = [0.4, 0, 0.2, 1];

const once = (animationName, animationDuration = 500, animationTimingFunction = 'ease-out') =>
  ({ animationName, animationDuration, animationTimingFunction, animationIterationCount: 1, animationFillMode: 'both' });
const loop = (animationName, animationDuration, animationTimingFunction = 'ease-in-out') =>
  ({ animationName, animationDuration, animationTimingFunction, animationIterationCount: 'infinite' });
const move = (transitionProperty, transitionDuration, transitionTimingFunction = LAND) =>
  ({ transitionProperty, transitionDuration, transitionTimingFunction });

// frames(['translateX'], { '0%': [0], '50%': [-10] })
const frames = (names, steps) => Object.fromEntries(Object.entries(steps).map(([at, values]) =>
  [at, { transform: names.map((name, i) => ({ [name]: values[i] })) }]));
// Fades in while the transform settles at rest.
const enter = (from, to) => ({ '0%': { opacity: 0, transform: from }, '100%': { opacity: 1, transform: to } });

const PRESETS = {
  // Main set
  enter: once(enter([{ translateY: 12 }, { scale: 0.97 }], [{ translateY: 0 }, { scale: 1 }]), 450, LAND),
  'sheet-up': once(frames(['translateY'], { '0%': ['100%'], '100%': ['0%'] }), 420, LAND),
  'modal-in': once(enter([{ scale: 0.94 }], [{ scale: 1 }]), 280, LAND),
  'toast-in': once(enter([{ translateY: -20 }, { scale: 0.95 }], [{ translateY: 0 }, { scale: 1 }]), 350, LAND),
  // The strip inside the element moves, not the element.
  shimmer: { __effect: 'shimmer', overflow: 'hidden', ...loop(frames(['translateX'], { '0%': ['-75%'], '100%': ['75%'] }), 1400) },

  // Modern set
  'card-cascade': once(enter([{ translateY: 32 }, { scale: 0.94 }], [{ translateY: 0 }, { scale: 1 }]), 550, LAND),
  'like-burst': { __effect: 'like-burst', ...once(frames(['scale'], { '0%': [0], '45%': [1.35], '70%': [0.9], '100%': [1] }), 480) },
  'save-pop': once(frames(['scaleX', 'scaleY'],
    { '0%': [1, 1], '25%': [1.18, 0.78], '55%': [0.92, 1.12], '78%': [1.04, 0.97], '100%': [1, 1] }), 420),
  'tab-pill': move(['transform', 'left', 'width'], 320),
  'dot-stretch': move(['width', 'backgroundColor', 'opacity'], 260),
  'fab-item': once(enter([{ translateY: 24 }, { scale: 0.8 }], [{ translateY: 0 }, { scale: 1 }]), 320, LAND),
  glow: { __effect: 'glow', ...loop(glow('#3b82f6'), 2400) },

  // Entrances
  'fade-in': once({ '0%': { opacity: 0 }, '100%': { opacity: 1 } }),
  'fade-up': once(enter([{ translateY: 24 }], [{ translateY: 0 }])),
  'fade-down': once(enter([{ translateY: -24 }], [{ translateY: 0 }])),
  'slide-in-left': once(enter([{ translateX: -48 }], [{ translateX: 0 }])),
  'slide-in-right': once(enter([{ translateX: 48 }], [{ translateX: 0 }])),
  'zoom-in': once(enter([{ scale: 0.8 }], [{ scale: 1 }])),
  pop: once(frames(['scale'], { '0%': [0.6], '70%': [1.08], '100%': [1] })),
  'flip-in': once(enter([{ perspective: 800 }, { rotateX: '90deg' }], [{ perspective: 800 }, { rotateX: '0deg' }])),
  'blur-rise': once(enter([{ translateY: 16 }, { scale: 0.98 }], [{ translateY: 0 }, { scale: 1 }])),

  // Attention
  shake: once(frames(['translateX'], { '0%': [0], '20%': [-10], '40%': [10], '60%': [-6], '80%': [6], '100%': [0] })),
  wiggle: once(frames(['rotate'],
    { '0%': ['0deg'], '20%': ['-8deg'], '40%': ['8deg'], '60%': ['-4deg'], '80%': ['4deg'], '100%': ['0deg'] })),
  tada: once(frames(['scale', 'rotate'],
    { '0%': [1, '0deg'], '20%': [0.9, '-3deg'], '50%': [1.1, '3deg'], '80%': [1.1, '-3deg'], '100%': [1, '0deg'] }), 800),
  jelly: once(frames(['scaleX', 'scaleY'], { '0%': [1, 1], '30%': [1.25, 0.75], '60%': [0.85, 1.15], '100%': [1, 1] }), 600),

  // Loops
  spin: loop(frames(['rotate'], { '0%': ['0deg'], '100%': ['360deg'] }), 1000, 'linear'),
  pulse: loop({ '0%': { opacity: 1 }, '50%': { opacity: 0.4 }, '100%': { opacity: 1 } }, 2000),
  bounce: loop(frames(['translateY'], { '0%': [0], '50%': [-16], '100%': [0] }), 1000),
  float: loop(frames(['translateY'], { '0%': [0], '50%': [-8], '100%': [0] }), 3000),
  heartbeat: loop(frames(['scale'], { '0%': [1], '15%': [1.15], '30%': [1], '45%': [1.15], '60%': [1], '100%': [1] }), 1500),
  ping: loop({ '0%': { opacity: 1, transform: [{ scale: 1 }] }, '100%': { opacity: 0, transform: [{ scale: 2 }] } }, 1000, 'ease-out'),
};

function glow(color) {
  const shadow = (spread, alpha) => ({ boxShadow: `0px 0px ${spread}px 0px ${color}${alpha}` });
  return { '0%': shadow(4, '40'), '50%': shadow(24, 'b3'), '100%': shadow(4, '40') };
}

// The ring that grows behind animate-like-burst.
const RING = {
  '0%': { opacity: 0, transform: [{ scale: 0.4 }] },
  '30%': { opacity: 0.8, transform: [{ scale: 0.9 }] },
  '100%': { opacity: 0, transform: [{ scale: 1.9 }] },
};

const COLORS = ['backgroundColor', 'borderColor', 'color'];
const TRANSITIONS = {
  transition: [...COLORS, 'opacity', 'boxShadow', 'transform'],
  'transition-all': 'all',
  'transition-none': 'none',
  'transition-colors': COLORS,
  'transition-opacity': ['opacity'],
  'transition-shadow': ['boxShadow'],
  'transition-transform': ['transform'],
};
// A spring as a list of points from 0 to 1. Less damping means more bounce.
const spring = (damping) => {
  const speed = 7 / damping, wave = speed * Math.sqrt(1 - damping ** 2);
  const at = (x) => 1 - Math.exp(-7 * x) * (Math.cos(wave * x) + (7 / wave) * Math.sin(wave * x));
  return { points: Array.from({ length: 31 }, (_, i) => (i === 30 ? 1 : Math.round(at(i / 30) * 1000) / 1000)) };
};
// Reanimated builder and default time, for elements that are removed from the screen.
const EXITS = {
  fade: ['FadeOut', 200], 'fade-up': ['FadeOutUp', 240], 'fade-down': ['FadeOutDown', 240], zoom: ['ZoomOut', 200],
  'slide-left': ['SlideOutLeft', 280], 'slide-right': ['SlideOutRight', 280], 'sheet-down': ['SlideOutDown', 300],
};
const EASES = {
  'ease-spring': spring(0.6), 'ease-spring-bouncy': spring(0.35), 'ease-spring-snappy': spring(0.8),
  'ease-linear': 'linear', 'ease-in': 'ease-in', 'ease-out': 'ease-out', 'ease-in-out': 'ease-in-out' };

// down/up are the times for pressing and letting go.
const PRESSES = {
  press: { held: { __scaleX: 0.96, __scaleY: 0.96, opacity: 0.9 }, props: ['transform', 'opacity'], down: 120, up: 200 },
  'press-lift': { held: { __translateY: -2, boxShadow: '0px 12px 24px -4px rgba(0, 0, 0, 0.28)' }, props: ['transform', 'boxShadow'], down: 140, up: 240 },
  'press-zoom': { held: { __scaleX: 0.97, __scaleY: 0.97 }, props: ['transform'], down: 120, up: 340 },
};

const TIME = /^(duration|delay)-(?:(\d+)|\[(\d*\.?\d+)(ms|s)\])$/;

// Class name -> style, or undefined when it is not an animation class.
function animationStyle(name, env) {
  if (name === 'animate-none') return { animationName: 'none', __effect: undefined };
  if (name.startsWith('animate-')) return PRESETS[name.slice(8)];
  if (name.startsWith('exit-')) return EXITS[name.slice(5)] && { __exit: EXITS[name.slice(5)] };
  if (TRANSITIONS[name]) return move(TRANSITIONS[name], 150, STANDARD);
  if (EASES[name]) return { __ease: EASES[name] };
  const press = PRESSES[name];
  if (press) {
    const held = { ...press.held };
    if (env.reduced) for (const key in held) if (key.startsWith('__')) delete held[key]; // no movement
    return { ...(env.pressed ? held : null), __press: { props: press.props, ms: env.pressed ? press.down : press.up } };
  }
  const repeat = name.match(/^repeat-(\d+|infinite)$/);
  if (repeat) return { __repeat: repeat[1] === 'infinite' ? 'infinite' : Number(repeat[1]) };
  const time = name.match(TIME);
  if (time) return { [`__${time[1]}`]: time[2] ? Number(time[2]) : Number(time[3]) * (time[4] === 's' ? 1000 : 1) };
}

// Applies duration-*, delay-*, ease-* and repeat-* last, so their order in className never matters.
// Returns { style, motion, effect, exit, parts }; motion is set only when an effect plays it on an inner view.
function finishMotion(merged, env, bezier, linear) {
  const { __effect, __press, __duration, __delay, __ease, __repeat, __exit, ...style } = merged;
  const parts = takeParts(style);
  if (__press && style.transitionProperty !== 'all') {
    const others = Array.isArray(style.transitionProperty) ? style.transitionProperty : [];
    Object.assign(style, move([...new Set([...others, ...__press.props])], __press.ms));
  }
  const animated = style.animationName && style.animationName !== 'none';
  const transitions = style.transitionProperty && style.transitionProperty !== 'none';
  if (!animated || env.reduced) for (const key in style) if (key.startsWith('animation')) delete style[key];
  if (env.reduced) {
    for (const key in style) if (key.startsWith('transition')) delete style[key];
    return { style: Object.freeze(style), parts };
  }
  for (const kind of [animated && 'animation', transitions && 'transition']) {
    if (!kind) continue;
    if (__duration !== undefined) style[`${kind}Duration`] = __duration;
    if (__delay !== undefined) style[`${kind}Delay`] = __delay;
    if (__ease) style[`${kind}TimingFunction`] = __ease;
    const ease = style[`${kind}TimingFunction`];
    if (Array.isArray(ease)) style[`${kind}TimingFunction`] = bezier(...ease);
    else if (ease?.points) style[`${kind}TimingFunction`] = linear(...ease.points);
  }
  if (animated && __repeat !== undefined) style.animationIterationCount = __repeat;
  // 'both' would keep holding transform after an entrance and hide press effects. Entrances end at rest,
  // so letting go looks the same.
  if (animated && transitions && style.animationFillMode === 'both') style.animationFillMode = 'backwards';
  let motion;
  if (animated && (__effect === 'shimmer' || __effect === 'like-burst')) {
    motion = {};
    for (const key in style) if (key.startsWith('animation')) { motion[key] = style[key]; delete style[key]; }
  }
  const exit = __exit && [__exit[0], __duration ?? __exit[1]];
  return { style: Object.freeze(style), motion, effect: animated ? __effect : undefined, exit, parts };
}

module.exports = { PRESETS, EXITS, EASES, RING, glow, animationStyle, finishMotion };
