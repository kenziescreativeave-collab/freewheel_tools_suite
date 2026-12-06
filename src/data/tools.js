// Single source of truth for every tool. `load` lazily imports the tool's default-exported component.
// Each file listed here MUST default-export a React component that takes no props.

export const CATEGORIES = [
  { id: 'all', label: 'All Tools' },
  { id: 'wheels', label: 'Wheels' },
  { id: 'draws', label: 'Draws & Giveaways' },
  { id: 'teams', label: 'Groups & Teams' },
  { id: 'generators', label: 'Generators' },
  { id: 'games', label: 'Games & Dice' },
];

export const TOOLS = [
  // Wheels
  { id: 'random-name-picker', name: 'Random Name Picker', description: 'Spin the wheel to pick a random name.', category: 'wheels', icon: '🎡', keywords: 'name picker random wheel names', load: () => import('../components/wheels/RandomNamePicker.jsx') },
  { id: 'yes-no-wheel', name: 'Yes/No Wheel', description: 'Quick decisions with a simple spin.', category: 'wheels', icon: '✅', keywords: 'yes no maybe decide decision', load: () => import('../components/wheels/YesNoWheel.jsx') },
  { id: 'country-picker', name: 'Country Picker', description: 'Explore the world with a random country picker.', category: 'wheels', icon: '🌍', keywords: 'country countries world continent travel', load: () => import('../components/wheels/CountryPicker.jsx') },
  { id: 'streamer-wheel', name: 'Streamer Wheel', description: 'A wheel built for live streams and chat.', category: 'wheels', icon: '📺', keywords: 'stream streamer twitch neon soundboard', load: () => import('../components/wheels/StreamerWheel.jsx') },

  // Draws & giveaways
  { id: 'giveaway-picker', name: 'Giveaway Picker', description: 'Pick a fair winner from comments or a list, with a certificate.', category: 'draws', icon: '🎁', keywords: 'giveaway winner certificate comments', load: () => import('../components/draws/GiveawayPicker.jsx') },
  { id: 'raffle-generator', name: 'Raffle Generator', description: 'Draw raffle numbers or names prize by prize, with a verifiable log.', category: 'draws', icon: '🎟️', keywords: 'raffle tickets prizes draw log drumroll', load: () => import('../components/draws/RaffleGenerator.jsx') },
  { id: 'secret-santa-generator', name: 'Secret Santa Generator', description: 'One group link, everyone taps their own name, and a wheel reveals each match.', category: 'draws', icon: '🎅', keywords: 'secret santa gift exchange exclusions', load: () => import('../components/draws/SecretSanta.jsx') },
  { id: 'comment-picker', name: 'Comment Picker', description: 'Import YouTube comments by link, or paste from Instagram, TikTok and Facebook. Filter by platform, weight by mentions.', category: 'draws', icon: '💬', keywords: 'comment picker giveaway instagram tiktok youtube facebook mention import link keyword', load: () => import('../components/draws/CommentPicker.jsx') },
  { id: 'random-number-generator', name: 'Random Number Generator', description: 'Draw random numbers from any range, with or without repeats.', category: 'draws', icon: '🔢', keywords: 'random number generator range rng', load: () => import('../components/draws/RandomNumberGenerator.jsx') },

  // Groups & teams
  { id: 'team-generator', name: 'Random Team Generator', description: 'Split people into random, balanced teams.', category: 'teams', icon: '👥', keywords: 'team generator split balance skill', load: () => import('../components/teams/TeamGenerator.jsx') },
  { id: 'classroom-group-generator', name: 'Classroom Group Generator', description: 'Split your class into fair student groups in seconds.', category: 'teams', icon: '🏫', keywords: 'classroom group students keep apart desks', load: () => import('../components/teams/ClassroomGroupGenerator.jsx') },

  // Generators
  { id: 'username-generator', name: 'Username Generator', description: 'Unique usernames for gaming, social media & forums.', category: 'generators', icon: '🧑‍💻', keywords: 'username generator gamer aesthetic minimalist tech', load: () => import('../components/generators/UsernameGenerator.jsx') },
  { id: 'band-name-generator', name: 'Band Name Generator', description: 'Cool band names by genre: K-Pop, Metal, Rock & more.', category: 'generators', icon: '🎸', keywords: 'band name generator music genre kpop metal rock indie pop electronic', load: () => import('../components/generators/BandNameGenerator.jsx') },
  { id: 'dog-name-generator', name: 'Dog Name Generator', description: 'Find the perfect name for your new puppy.', category: 'generators', icon: '🐶', keywords: 'dog name puppy generator', load: () => import('../components/generators/DogNameGenerator.jsx') },
  { id: 'fantasy-name-generator', name: 'Fantasy Name Generator', description: 'Generate elf, orc, dwarf, tiefling & dragon names.', category: 'generators', icon: '🧙', keywords: 'fantasy name elf orc dwarf tiefling dragon human rpg', load: () => import('../components/generators/FantasyNameGenerator.jsx') },
  { id: 'random-pokemon-generator', name: 'Random Pokémon Generator', description: 'Generate a random Pokémon or a team of six.', category: 'generators', icon: '⚡', keywords: 'pokemon pokédex team random generator', load: () => import('../components/generators/PokemonGenerator.jsx') },
  { id: 'minecraft-circle-generator', name: 'Minecraft Circle Generator', description: 'Pixel-perfect circles & ovals for Minecraft builds.', category: 'generators', icon: '⛏️', keywords: 'minecraft circle oval block blueprint build', load: () => import('../components/generators/MinecraftCircleGenerator.jsx') },

  // Games & dice
  { id: 'dnd-dice-roller', name: 'DnD Dice Roller', description: 'Roll d4–d100 with modifiers, advantage, and 4d6 stats.', category: 'games', icon: '🐉', keywords: 'dnd dungeons dragons dice d20 advantage stats', load: () => import('../components/games/DndDiceRoller.jsx') },
  { id: 'dice-roller', name: 'Dice Roller', description: 'Roll 1 to 6 dice and see the total.', category: 'games', icon: '🎲', keywords: 'dice roller pips six sided', load: () => import('../components/games/DiceRoller.jsx') },
  { id: 'coin-flip', name: 'Coin Flip', description: 'Heads or tails in one tap, with a running tally.', category: 'games', icon: '🪙', keywords: 'coin flip heads tails toss', load: () => import('../components/games/CoinFlip.jsx') },
];

export const TOOL_COUNT = TOOLS.length;
export const getTool = (id) => TOOLS.find((t) => t.id === id) || null;
