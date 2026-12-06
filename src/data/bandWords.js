// Original word banks for band name composition. Placeholders in templates ({adj}, {noun}, ...) are filled from the genre's banks.

export const BAND_GENRES = {
  'K-Pop': {
    templates: ['{adj} {noun}', '{noun} {noun}', '{syl}{syl}', '{syl}{syl} {noun}', '{adj} {noun} {tail}', '{syl} {tail}'],
    banks: {
      adj: [
        'Starlit', 'Neon', 'Golden', 'Midnight', 'Velvet', 'Sunny', 'Crystal', 'Electric', 'Lucky', 'Honey',
        'Cosmic', 'Pastel', 'Lunar', 'Silver', 'Bright', 'Dreamy', 'Rosy', 'Mint', 'Candy', 'Glossy',
        'Sparkling', 'Wild', 'Brave', 'Sweet', 'Glow', 'Sugar', 'Blue', 'Pink', 'Aurora', 'Misty',
        'Azure', 'Cherry', 'Hazel', 'Ivory', 'Jade', 'Kind', 'Lilac', 'Mellow', 'Opal', 'Peach',
        'Quiet', 'Ruby', 'Shiny', 'Teal', 'Violet', 'Wavy', 'Zesty', 'Amber', 'Coral', 'Sapphire',
      ],
      noun: [
        'Nova', 'Comet', 'Boys', 'Galaxy', 'Tide', 'Echo', 'Rainbow', 'Planet', 'Bloom', 'Signal',
        'Orbit', 'Pulse', 'Star', 'Wave', 'Prism', 'Halo', 'Cloud', 'Lantern', 'Meteor', 'Muse',
        'Harbor', 'Spark', 'Garden', 'Drift', 'Atlas', 'Ember', 'Kite', 'Melody', 'Piano', 'Riot',
        'Sonic', 'Voyage', 'Zenith', 'Aura', 'Bubble', 'Candle', 'Cherry', 'Lotus', 'Mirror', 'Parade',
        'Velvet', 'River', 'Thunder', 'Ocean', 'Party', 'Season',
      ],
      syl: [
        'ha', 'neul', 'sol', 'bit', 'ru', 'mi', 'ra', 'ya', 'do', 'jin', 'seo', 'ri', 'hae', 'bom', 'yun', 'ju',
        'na', 'eun', 'sae', 'tae', 'bel', 'ka', 'lu', 'ho', 'mo', 'gi', 'byul', 'rin', 'ta', 'ae', 'woo', 'ji',
        'hyun', 'min', 'ah', 'ryu', 'dan', 'ye', 'sia', 'vi', 'lo', 'nu',
      ],
      tail: ['Boys', 'Club', 'Unit', 'Project', 'Crew', 'Seven', 'Five', 'Academy', 'Zone'],
    },
  },

  Metal: {
    templates: ['{latin}', 'The {latin}', '{adj} {latin}', '{latin} {noun}', '{adj} {noun}'],
    banks: {
      latin: [
        'Mortis', 'Nocturna', 'Ferrum', 'Umbra', 'Sanguis', 'Vorago', 'Tenebrae', 'Crucis', 'Lacerta', 'Malum',
        'Infernus', 'Requiem', 'Oblivio', 'Cadaver', 'Ignis', 'Mordax', 'Tyrannus', 'Carnifex', 'Obscura', 'Pestis',
        'Noxia', 'Cruor', 'Saevus', 'Atrox', 'Gelidus', 'Furor', 'Dirus', 'Odium', 'Ossuary', 'Vitriol',
        'Sepulcrum', 'Maledictus', 'Excidium', 'Vespera', 'Lupus', 'Draco', 'Corvus', 'Vulnus', 'Ruina', 'Acies',
        'Aeternus', 'Caligo', 'Ferox', 'Iniquus', 'Morbus', 'Exanimis', 'Nex', 'Pallor', 'Vorax', 'Scelus',
      ],
      adj: [
        'Black', 'Iron', 'Ashen', 'Ruinous', 'Hollow', 'Bleeding', 'Cursed', 'Frozen', 'Feral', 'Burning',
        'Savage', 'Silent', 'Grim', 'Blighted', 'Forsaken', 'Venomous', 'Shattered', 'Rotting', 'Obsidian', 'Wretched',
        'Crimson', 'Infernal', 'Macabre', 'Eternal', 'Brutal', 'Sunless', 'Gilded', 'Haunted', 'Mortal', 'Nightbound',
        'Pale', 'Ravenous', 'Scorched', 'Thorned', 'Unholy', 'Wicked', 'Abyssal', 'Barren', 'Chaos', 'Dread',
        'Ebon', 'Fallen', 'Gore', 'Hateful', 'Iced', 'Jagged', 'Lunar', 'Murky',
      ],
      noun: [
        'Throne', 'Crypt', 'Gallows', 'Altar', 'Abyss', 'Warden', 'Scythe', 'Vulture', 'Plague', 'Reaper',
        'Cathedral', 'Pyre', 'Serpent', 'Maw', 'Covenant', 'Tomb', 'Harvest', 'Legion', 'Chapel', 'Marrow',
        'Requiem', 'Wraith', 'Sepulcher', 'Bastion', 'Anvil', 'Mire', 'Sermon', 'Oracle', 'Tyrant', 'Vigil',
        'Furnace', 'Fang', 'Ossuary', 'Cinder', 'Ruin', 'Hymn', 'Dirge', 'Shroud', 'Thorn', 'Blade',
        'Mantle', 'Forge', 'Chalice', 'Scar', 'Lantern', 'Grave',
      ],
    },
  },

  Rock: {
    templates: ['The {adj} {noun}', '{noun} {noun}', '{adj} {noun}', 'The {noun}s', '{noun} Kings'],
    banks: {
      adj: [
        'Loud', 'Restless', 'Electric', 'Broken', 'Wild', 'Rusty', 'Lonely', 'Gravel', 'Dusty', 'Neon',
        'Crooked', 'Thunder', 'Velvet', 'Highway', 'Midnight', 'Dirty', 'Lost', 'Honest', 'Old', 'Backroom',
        'Blue', 'Burning', 'Cold', 'Copper', 'Dead', 'Fading', 'Golden', 'Hollow', 'Iron', 'Jagged',
        'Kingly', 'Leather', 'Machine', 'Nervous', 'Outlaw', 'Paper', 'Quiet', 'Ragged', 'Rebel', 'Salty',
        'Tired', 'Vintage', 'Wicked', 'Yellow', 'Ashen', 'Brass', 'Concrete', 'Dusk',
      ],
      noun: [
        'Anchor', 'Highway', 'Engine', 'Jukebox', 'Lighthouse', 'Riot', 'Caravan', 'Gravel', 'Hurricane', 'Motel',
        'Saloon', 'Compass', 'Harbor', 'Ticket', 'Cassette', 'Vinyl', 'Rooftop', 'Sailor', 'Drifter', 'Carnival',
        'Diner', 'Mustang', 'Relic', 'Canyon', 'Mirage', 'Pilgrim', 'Parade', 'Rifle', 'Skyline', 'Stranger',
        'Tornado', 'Trailer', 'Union', 'Wagon', 'Wolves', 'Coyote', 'Rattler', 'Thunderbird', 'Orchard', 'Pier',
        'Cabin', 'Prairie', 'Dynamo', 'Rebels', 'Streetlight', 'Overdrive', 'Siren',
      ],
    },
  },

  Indie: {
    templates: ['{adj} {noun}', 'The {noun} {noun}', 'Little {noun}', '{noun} in {noun}', '{adj} {noun} Club'],
    banks: {
      adj: [
        'Little', 'Soft', 'Pale', 'Quiet', 'Sleepy', 'Tender', 'Faint', 'Lazy', 'Gentle', 'Foggy',
        'Hazy', 'Muted', 'Paper', 'Pocket', 'Slow', 'Small', 'Blurry', 'Distant', 'Dreamy', 'Crooked',
        'Mellow', 'Plain', 'Shy', 'Sunday', 'Tiny', 'Warm', 'Winter', 'Yellow', 'Bashful', 'Cardboard',
        'Dusky', 'Easy', 'Fuzzy', 'Glassy', 'Hushed', 'Idle', 'Jumbled', 'Loose', 'Modest', 'Nocturnal',
        'Overcast', 'Patient', 'Quaint', 'Rainy', 'Scarf', 'Thin', 'Unhurried', 'Velour',
      ],
      noun: [
        'Parade', 'Postcard', 'Orchard', 'Bicycle', 'Lighthouse', 'Meadow', 'Notebook', 'Porch', 'Kettle', 'Sweater',
        'Window', 'Garden', 'Moth', 'Cloud', 'Harbor', 'Lantern', 'Fern', 'Picnic', 'Pebble', 'Teacup',
        'Hallway', 'Library', 'Puddle', 'Scarecrow', 'Tangerine', 'Vinyl', 'Walrus', 'Wren', 'Compass', 'Stairwell',
        'Bakery', 'Tide', 'Mailbox', 'Rooftop', 'Sparrow', 'Thimble', 'Bonfire', 'Cassette', 'Lemonade', 'Mixtape',
        'Sunroom', 'Vacancy', 'Coastline', 'Daydream', 'Driftwood', 'Quilt',
      ],
    },
  },

  Pop: {
    templates: ['{prefix} {noun}', '{prefix}{noun}', 'The {prefix} {noun}', '{noun} {noun}', '{prefix} {prefix}'],
    banks: {
      prefix: [
        'Glitter', 'Gold', 'Neon', 'Sugar', 'Candy', 'Pop', 'Diamond', 'Star', 'Bubble', 'Sparkle',
        'Rose', 'Pearl', 'Crush', 'Velvet', 'Sunny', 'Chrome', 'Electric', 'Hyper', 'Lush', 'Glam',
        'Dazzle', 'Rainbow', 'Hollywood', 'Party', 'Halo', 'Pastel', 'Peach', 'Lemon', 'Cherry', 'Honey',
        'Dream', 'Fizz', 'Glow', 'Heart', 'Kiss', 'Lolli', 'Magic', 'Pixie', 'Shine', 'Sweet',
        'Tutti', 'Vivid', 'Wink', 'Zing', 'Lux', 'Muse',
      ],
      noun: [
        'Tigers', 'Hearts', 'Parade', 'Satellites', 'Kittens', 'Queens', 'Riot', 'Dreams', 'Machine', 'Fever',
        'Dancers', 'Lights', 'Diamonds', 'Crush', 'Surge', 'Bloom', 'Spark', 'Dolls', 'Thunder', 'Echoes',
        'Angels', 'Idols', 'Waves', 'Cycle', 'Mirage', 'Pulse', 'Stars', 'Icons', 'Vibes', 'Hype',
        'Rush', 'Savages', 'Sirens', 'Sunset', 'Carousel', 'Cupids', 'Jewels', 'Rockets', 'Showtime', 'Storm',
        'Heat', 'Bubbles', 'Ponies', 'Wonders',
      ],
    },
  },

  Electronic: {
    templates: ['{prefix}{noun}', '{prefix} {noun}', '{noun} {noun}', '{prefix}-{noun}', '{prefix} {noun} Collective'],
    banks: {
      prefix: [
        'Sub', 'Neo', 'Digi', 'Synth', 'Analog', 'Pulse', 'Bass', 'Volt', 'Ion', 'Quantum',
        'Laser', 'Hyper', 'Glitch', 'Static', 'Vector', 'Flux', 'Kilo', 'Mega', 'Nano', 'Retro',
        'Pixel', 'Warp', 'Aero', 'Cyber', 'Drift', 'Echo', 'Fractal', 'Grid', 'Halo', 'Lumen',
        'Mono', 'Nova', 'Omni', 'Photon', 'Quartz', 'Radar', 'Signal', 'Sonic', 'Stereo', 'Tempo',
        'Umbra', 'Wave', 'Xenon', 'Zero', 'Circuit', 'Helix',
      ],
      noun: [
        'Pulse', 'Circuit', 'Drift', 'Cascade', 'Lab', 'Machine', 'Kernel', 'Orbit', 'Relay', 'Engine',
        'Stack', 'Garden', 'Sequence', 'Grid', 'Matrix', 'Loop', 'Tremor', 'Current', 'Reactor', 'Delta',
        'Shift', 'Parallel', 'Resonance', 'Signal', 'Node', 'Voltage', 'Harbor', 'Channel', 'Lattice', 'Motion',
        'Oscillator', 'Phase', 'Rhythm', 'Prism', 'Sphere', 'Tunnel', 'Vessel', 'Zone', 'Atlas', 'Beacon',
        'Chamber', 'Dome', 'Fabric', 'Glider', 'Hive', 'Interval',
      ],
    },
  },
};
