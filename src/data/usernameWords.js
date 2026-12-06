// Username word banks, one per style. casing: 'pascal' capitalises lowercase parts, 'lower' keeps everything lowercase.

export const USERNAME_STYLES = ['Gaming', 'Aesthetic', 'Minimalist', 'Tech'];

export const USERNAME_BANKS = {
  Gaming: {
    casing: 'pascal',
    prefixes: ['xX', 'Pro', 'Ultra', 'Mega', 'Dark', 'Neo', 'Iron', 'Turbo', 'Alpha', 'Omega', 'Ghost', 'Cyber', 'Rogue', 'Savage', 'Hyper', 'Epic', 'Frost', 'Storm', 'Blaze', 'Nova', 'Viper', 'Apex', 'Lethal', 'Zero'],
    words: [
      'Shadow', 'Slayer', 'Reaper', 'Phantom', 'Wolf', 'Raven', 'Falcon', 'Dragon', 'Titan', 'Hunter',
      'Striker', 'Sniper', 'Knight', 'Warden', 'Blade', 'Thunder', 'Inferno', 'Cobra', 'Panther', 'Golem',
      'Samurai', 'Ninja', 'Pirate', 'Viking', 'Bandit', 'Wizard', 'Paladin', 'Rampage', 'Havoc', 'Mayhem',
      'Vortex', 'Comet', 'Serpent', 'Specter', 'Berserker', 'Gunner', 'Ranger', 'Assassin', 'Bruiser', 'Champion',
      'Crusher', 'Dagger', 'Eclipse', 'Goblin', 'Griffin', 'Hydra', 'Jaguar', 'Kraken', 'Lynx', 'Mercenary',
      'Nightmare', 'Outlaw', 'Phoenix', 'Quasar', 'Ronin', 'Scorpion', 'Tornado', 'Umbra', 'Venom', 'Warlock',
      'Yeti', 'Zombie', 'Brawler', 'Glacier', 'Magma', 'Nomad', 'Oracle', 'Raider', 'Trickster', 'Juggernaut',
    ],
    suffixes: ['Pro', 'X', 'Xx', 'GG', 'Gamer', 'Main', 'OP', 'Plays', 'TTV', 'YT', 'King', 'Lord', 'Killer', 'Boss', 'Ace', 'MVP', 'Legend', 'Gaming', 'Clutch', 'Frag'],
  },
  Aesthetic: {
    casing: 'lower',
    prefixes: ['velvet', 'moon', 'dreamy', 'soft', 'hazy', 'sleepy', 'lilac', 'honey', 'pastel', 'faded', 'golden', 'milky', 'rosy', 'dusky', 'sunny', 'mellow', 'silky', 'cloud', 'velvety', 'petal'],
    words: [
      'bloom', 'dusk', 'haze', 'rain', 'petal', 'ember', 'tide', 'mist', 'drift', 'sable',
      'opal', 'plum', 'fern', 'ivy', 'lily', 'lotus', 'peach', 'sage', 'willow', 'cherry',
      'coral', 'ripple', 'orbit', 'nectar', 'sugar', 'cocoa', 'candle', 'lace', 'linen', 'ribbon',
      'pearl', 'meadow', 'ocean', 'sunset', 'twilight', 'starlight', 'tulip', 'honeycomb', 'lavender', 'marble',
      'moth', 'echo', 'river', 'feather', 'violet', 'cassette', 'polaroid', 'gardenia', 'seaglass', 'driftwood',
      'vanilla', 'aurora', 'quartz', 'muse', 'reverie', 'halcyon', 'sorbet', 'chamomile', 'dewdrop', 'nightbloom',
      'tangerine', 'pistachio', 'cloudy', 'sunbeam', 'velour', 'bluebell',
    ],
    suffixes: ['moon', 'core', 'girl', 'boy', 'vibes', 'dream', 'days', 'hour', 'club', 'land', 'child', 'garden', 'waves', 'note', 'studio', 'hues', 'salt', 'mood', 'soul', 'grace'],
  },
  Minimalist: {
    casing: 'lower',
    prefixes: ['x', 'o', 'i', 'z', 'no', 'mr', 'ms', 'ex', 'the', 'just'],
    words: [
      'ash', 'bay', 'dew', 'elm', 'fir', 'gem', 'hue', 'ink', 'jet', 'keel',
      'lux', 'mint', 'nil', 'oak', 'pin', 'quill', 'rune', 'sun', 'tan', 'urn',
      'vow', 'wax', 'yew', 'zen', 'arc', 'bolt', 'cove', 'dune', 'edge', 'fjord',
      'glow', 'haze', 'iris', 'jade', 'kiln', 'lake', 'moss', 'nest', 'onyx', 'pier',
      'reed', 'sage', 'tide', 'unit', 'vale', 'wisp', 'apex', 'blue', 'crow', 'dawn',
      'echo', 'flint', 'grit', 'hush', 'isle', 'knot', 'loop', 'mesa', 'null', 'opal',
      'pulse', 'rise', 'silt', 'thorn', 'void', 'wren', 'yarn', 'zeal', 'hex', 'bark',
    ],
    suffixes: ['co', 'io', 'hq', 'lab', 'zen', 'ly', 'ex', 'one', 'ink', 'box'],
  },
  Tech: {
    casing: 'lower',
    prefixes: ['byte', 'bit', 'data', 'cloud', 'cyber', 'net', 'web', 'sys', 'code', 'hex', 'zero', 'quantum', 'pixel', 'crypto', 'open', 'null', 'micro', 'nano', 'logic', 'neural', 'packet', 'binary', 'git', 'root', 'auto', 'hyper'],
    words: [
      'kernel', 'byte', 'bit', 'dev', 'stack', 'node', 'cache', 'socket', 'proxy', 'router',
      'script', 'compile', 'debug', 'syntax', 'pixel', 'thread', 'mutex', 'vector', 'tensor', 'lambda',
      'monad', 'pipe', 'shell', 'daemon', 'array', 'heap', 'query', 'delta', 'fork', 'commit',
      'branch', 'merge', 'patch', 'sprite', 'shader', 'render', 'buffer', 'signal', 'packet', 'sensor',
      'robot', 'drone', 'circuit', 'diode', 'chip', 'core', 'runtime', 'module', 'driver', 'firmware',
      'beacon', 'cipher', 'hash', 'token', 'index', 'schema', 'widget', 'scope', 'binary', 'matrix',
      'bytecode', 'gateway', 'sandbox', 'pointer', 'closure', 'parser', 'linker', 'syscall', 'uplink', 'kilobyte',
    ],
    suffixes: ['dev', 'ops', 'labs', 'bot', 'io', 'hq', 'ai', 'db', 'sys', 'net', 'js', 'py', 'rs', 'tech', 'hub', 'x'],
  },
};
