import type { Board, Symbol } from '../db';

// ── Card color rotation palette (copied from prototype COLORS array) ──

const COLORS = [
  '#FF8A65', // coral
  '#64B5F6', // blue
  '#81C784', // green
  '#FFD54F', // yellow
  '#CE93D8', // lavender
  '#80CBC4', // teal
  '#F48FB1', // rose
  '#FFCC80', // orange
  '#AED581', // lime
  '#90CAF9', // light blue
];

export function cardColor(index: number): string {
  return COLORS[index % COLORS.length];
}

// ── Board definition types ──

interface BoardDef {
  id: string;
  name: string;
  emoji: string;
  parentId: string | null;
  items: ItemDef[];
}

interface ItemDef {
  // Permanent catalog identity. Keep released IDs when editing or moving an item.
  id: number | string;
  emoji: string;
  label: string;
  phrase?: string;
  category?: string; // links to another board id
  wordType?: string; // noun, verb, adjective, pronoun, social, descriptor, preposition
  arasaacId?: number; // hardcoded ARASAAC pictogram ID — skips keyword search
}

// ─────────────────────────────────────────────────────────────────────────────
//  DEFAULT BOARD DATA
//
//  Sources:
//  - freevoice-aac.html prototype (11 original categories, 160+ symbols)
//  - TDSnap analysis: QuickFires, Core Words, Repairs categories
//  - Expanded subcategories: Animals, Places, People, Colors & Shapes,
//    Weather, Toys, Clothing, Numbers, Pronouns, Questions, Time Words,
//    Verbs, Descriptors, Breakfast, Dinner, Fruits, Vegetables, Desserts,
//    Outdoor, Indoor, Sports, Music, Travel, Community, Family,
//    Hygiene, Medical, Feelings Intense
//  - Target: 500+ symbols for real-world daily use
// ─────────────────────────────────────────────────────────────────────────────

const BOARD_DEFS: BoardDef[] = [
  // ═══ HOME (root board — copied from prototype) ═══
  {
    id: 'home', name: 'Home', emoji: '🏠', parentId: null,
    items: [
      { emoji: '🍎', label: 'Food', category: 'food', id: 0 },
      { emoji: '😊', label: 'Feelings', category: 'feelings', id: 1 },
      { emoji: '⚽', label: 'Play', category: 'activities', id: 2 },
      { emoji: '💬', label: 'Social', category: 'social', id: 3 },
      { emoji: '🛁', label: 'Body', category: 'body', id: 4 },
      { emoji: '🏫', label: 'School', category: 'school', id: 5 },
      { emoji: '🌙', label: 'Bedtime', category: 'bedtime', id: 6 },
      { emoji: '🐾', label: 'Animals', category: 'animals', id: 7 },
      { emoji: '🌍', label: 'Places', category: 'places', id: 8 },
      { emoji: '👕', label: 'Clothing', category: 'clothing', id: 9 },
      { emoji: '📋', label: 'Routines', category: 'routines', id: 10 },
      { emoji: '🚗', label: 'Transportation', category: 'transportation', id: 11 },
      { emoji: '📱', label: 'Technology', category: 'technology', id: 12 },
      { emoji: '🌿', label: 'Nature', category: 'nature', id: 13 },
      { emoji: '✅', label: 'Yes', phrase: 'Yes', wordType: 'social', id: 14 },
      { emoji: '❌', label: 'No', phrase: 'No', wordType: 'social', id: 15 },
      { emoji: '🤲', label: 'Please', phrase: 'Please', wordType: 'social', id: 16 },
      { emoji: '💛', label: 'Thank You', phrase: 'Thank you', wordType: 'social', id: 17 },
      { emoji: '💔', label: 'Hurts', phrase: 'That hurts', wordType: 'descriptor', id: 18 },
      { emoji: '🆘', label: 'Help', phrase: 'I need help', wordType: 'social', id: 19 },
      { emoji: '🚫', label: 'Stop', phrase: 'Stop', wordType: 'social', id: 20 },
      { emoji: '➕', label: 'More', phrase: 'More please', wordType: 'social', id: 21 },
      { emoji: '🤚', label: 'Hi', phrase: 'Hi!', wordType: 'social', id: 22 },
      { emoji: '✋', label: 'Wait', phrase: 'Wait', wordType: 'social', id: 23 },
      { emoji: '🌈', label: 'Colors & Shapes', category: 'colors', id: 1222 },
    ],
  },

  // ═══ QUICKFIRES (TDSnap analysis — persistent quick phrases) ═══
  {
    id: 'quickfires', name: 'Fast Phrases', emoji: '⚡', parentId: null,
    items: [
      { emoji: '🆘', label: 'Help', phrase: 'I need help', wordType: 'social', id: 24 },
      { emoji: '✋', label: 'Wait', phrase: 'Wait', wordType: 'social', id: 25 },
      { emoji: '👀', label: 'Look', phrase: 'Look at me', wordType: 'social', id: 26 },
      { emoji: '✅', label: 'Done', phrase: "I'm done", wordType: 'social', id: 27 },
      { emoji: '➕', label: 'More', phrase: 'More please', wordType: 'social', id: 28 },
      { emoji: '🚫', label: 'Stop', phrase: 'Stop', wordType: 'social', id: 29 },
      { emoji: '⏸️', label: 'Break', phrase: 'I need a break', wordType: 'social', id: 30 },
      { emoji: '🤲', label: 'Please', phrase: 'Please', wordType: 'social', id: 31 },
      { emoji: '💛', label: 'Thank You', phrase: 'Thank you', wordType: 'social', id: 32 },
      { emoji: '💔', label: 'Hurts', phrase: 'That hurts', wordType: 'social', id: 33 },
      { emoji: '🚻', label: 'Bathroom', phrase: 'I need the bathroom', wordType: 'noun', id: 34 },
      { emoji: '🤗', label: 'Hug', phrase: 'I want a hug', wordType: 'social', id: 35 },
    ],
  },

  // ═══ CORE WORDS (TDSnap analysis — ~50 highest-frequency words) ═══
  {
    id: 'corewords', name: 'Core Words', emoji: '💎', parentId: null,
    items: [
      // Pronouns
      { emoji: '👆', label: 'I', phrase: 'I', wordType: 'pronoun', id: 36 },
      { emoji: '👉', label: 'You', phrase: 'You', wordType: 'pronoun', id: 37 },
      { emoji: '♂️', label: 'He', phrase: 'He', wordType: 'pronoun', id: 38 },
      { emoji: '♀️', label: 'She', phrase: 'She', wordType: 'pronoun', id: 39 },
      { emoji: '👨‍👩‍👧', label: 'We', phrase: 'We', wordType: 'pronoun', id: 40 },
      { emoji: '👥', label: 'They', phrase: 'They', wordType: 'pronoun', id: 41 },
      { emoji: '👆', label: 'My', phrase: 'My', wordType: 'pronoun', id: 42 },
      { emoji: '👉', label: 'That', phrase: 'That', wordType: 'pronoun', id: 43 },
      { emoji: '👇', label: 'This', phrase: 'This', wordType: 'pronoun', id: 44 },
      { emoji: '📍', label: 'It', phrase: 'It', wordType: 'pronoun', id: 45 },
      // Core verbs
      { emoji: '🙋', label: 'Want', phrase: 'Want', wordType: 'verb', id: 46 },
      { emoji: '🚶', label: 'Go', phrase: 'Go', wordType: 'verb', id: 47 },
      { emoji: '🤲', label: 'Get', phrase: 'Get', wordType: 'verb', id: 48 },
      { emoji: '🤲', label: 'Make', phrase: 'Make', wordType: 'verb', id: 49 },
      { emoji: '⬇️', label: 'Put', phrase: 'Put', wordType: 'verb', id: 50 },
      { emoji: '👁️', label: 'See', phrase: 'See', wordType: 'verb', id: 51 },
      { emoji: '❤️', label: 'Like', phrase: 'Like', wordType: 'verb', id: 52 },
      { emoji: '🍽️', label: 'Eat', phrase: 'Eat', wordType: 'verb', id: 53 },
      { emoji: '🥤', label: 'Drink', phrase: 'Drink', wordType: 'verb', id: 54 },
      { emoji: '🎲', label: 'Play', phrase: 'Play', wordType: 'verb', id: 55 },
      { emoji: '📖', label: 'Read', phrase: 'Read', wordType: 'verb', id: 56 },
      { emoji: '💬', label: 'Say', phrase: 'Say', wordType: 'verb', id: 57 },
      { emoji: '👂', label: 'Listen', phrase: 'Listen', wordType: 'verb', id: 58 },
      { emoji: '🏃', label: 'Run', phrase: 'Run', wordType: 'verb', id: 59 },
      { emoji: '↔️', label: 'Share', phrase: 'Share', wordType: 'verb', id: 60 },
      { emoji: '✅', label: 'Can', phrase: 'Can', wordType: 'verb', id: 61 },
      { emoji: '💭', label: 'Think', phrase: 'Think', wordType: 'verb', id: 62 },
      { emoji: '💡', label: 'Know', phrase: 'Know', wordType: 'verb', id: 63 },
      { emoji: '🤚', label: 'Need', phrase: 'Need', wordType: 'verb', id: 64 },
      { emoji: '😊', label: 'Feel', phrase: 'Feel', wordType: 'verb', id: 65 },
      { emoji: '🔃', label: 'Turn', phrase: 'Turn', wordType: 'verb', id: 66 },
      { emoji: '🔓', label: 'Open', phrase: 'Open', wordType: 'verb', id: 67 },
      { emoji: '🔒', label: 'Close', phrase: 'Close', wordType: 'verb', id: 68 },
      { emoji: '📥', label: 'Give', phrase: 'Give', wordType: 'verb', id: 69 },
      { emoji: '📤', label: 'Take', phrase: 'Take', wordType: 'verb', id: 70 },
      // Core descriptors / modifiers
      { emoji: '👍', label: 'Good', phrase: 'Good', wordType: 'descriptor', id: 71 },
      { emoji: '👎', label: 'Bad', phrase: 'Bad', wordType: 'descriptor', id: 72 },
      { emoji: '🐘', label: 'Big', phrase: 'Big', wordType: 'descriptor', id: 73 },
      { emoji: '🐭', label: 'Little', phrase: 'Little', wordType: 'descriptor', id: 74 },
      { emoji: '➕', label: 'More', phrase: 'More', wordType: 'descriptor', id: 75 },
      { emoji: '✋', label: 'Done', phrase: 'Done', wordType: 'descriptor', id: 76 },
      { emoji: '🚫', label: 'Not', phrase: 'Not', wordType: 'descriptor', id: 77 },
      { emoji: '⬆️', label: 'Up', phrase: 'Up', wordType: 'preposition', id: 78 },
      { emoji: '⬇️', label: 'Down', phrase: 'Down', wordType: 'preposition', id: 79 },
      { emoji: '➡️', label: 'In', phrase: 'In', wordType: 'preposition', id: 80 },
      { emoji: '⬅️', label: 'Out', phrase: 'Out', wordType: 'preposition', id: 81 },
      { emoji: '✅', label: 'On', phrase: 'On', wordType: 'preposition', id: 82 },
      { emoji: '⭕', label: 'Off', phrase: 'Off', wordType: 'preposition', id: 83 },
      { emoji: '🔁', label: 'Again', phrase: 'Again', wordType: 'descriptor', id: 84 },
      { emoji: '📍', label: 'Here', phrase: 'Here', wordType: 'descriptor', id: 85 },
      { emoji: '📍', label: 'There', phrase: 'There', wordType: 'descriptor', id: 86 },
    ],
  },

  // ═══ REPAIRS (TDSnap analysis — communication breakdown phrases) ═══
  {
    id: 'repairs', name: 'Repairs', emoji: '🔧', parentId: null,
    items: [
      { emoji: '🔁', label: 'Say Again', phrase: 'Say that again', wordType: 'social', id: 87 },
      { emoji: '❓', label: "Don't Understand", phrase: "I don't understand", wordType: 'social', id: 88 },
      { emoji: '😤', label: 'Frustrated', phrase: 'I am frustrated', wordType: 'social', id: 89 },
      { emoji: '⏸️', label: 'Need Break', phrase: 'I need a break', wordType: 'social', id: 90 },
      { emoji: '🤔', label: 'Thinking', phrase: 'I am thinking', wordType: 'social', id: 91 },
      { emoji: '🐌', label: 'Slow Down', phrase: 'Slow down please', wordType: 'social', id: 92 },
      { emoji: '😶', label: 'Not Ready', phrase: 'I am not ready', wordType: 'social', id: 93 },
      { emoji: '❌', label: 'Wrong', phrase: 'That is wrong', wordType: 'social', id: 94 },
      { emoji: '🔊', label: 'Louder', phrase: 'Can you say that louder', wordType: 'social', id: 95 },
      { emoji: '🤫', label: 'Too Loud', phrase: 'It is too loud', wordType: 'social', id: 96 },
      { emoji: '🔁', label: 'Try Again', phrase: 'Let me try again', wordType: 'social', id: 97 },
      { emoji: '😠', label: 'Upset', phrase: 'I am upset', wordType: 'social', id: 98 },
    ],
  },

  // ═══ FEELINGS — native emoji to match the rest of the app ═══
  {
    id: 'feelings', name: 'Feelings', emoji: '😊', parentId: 'home',
    items: [
      { emoji: '😊', label: 'Happy', phrase: 'I am happy', wordType: 'descriptor', id: 99 },
      { emoji: '😢', label: 'Sad', phrase: 'I am sad', wordType: 'descriptor', id: 100 },
      { emoji: '😠', label: 'Angry', phrase: 'I am angry', wordType: 'descriptor', id: 101 },
      { emoji: '😨', label: 'Scared', phrase: 'I am scared', wordType: 'descriptor', id: 102 },
      { emoji: '😴', label: 'Tired', phrase: 'I am tired', wordType: 'descriptor', id: 103 },
      { emoji: '🤢', label: 'Sick', phrase: 'I feel sick', wordType: 'descriptor', id: 104 },
      { emoji: '😑', label: 'Bored', phrase: 'I am bored', wordType: 'descriptor', id: 105 },
      { emoji: '🥰', label: 'Love', phrase: 'I love you', wordType: 'descriptor', id: 106 },
      { emoji: '😤', label: 'Frustrated', phrase: 'I am frustrated', wordType: 'descriptor', id: 107 },
      { emoji: '👍', label: 'Good', phrase: 'I feel good', wordType: 'descriptor', id: 108 },
      { emoji: '😟', label: 'Worried', phrase: 'I am worried', wordType: 'descriptor', id: 109 },
      { emoji: '🤩', label: 'Excited', phrase: 'I am excited', wordType: 'descriptor', id: 110 },
      { emoji: '😬', label: 'Nervous', phrase: 'I am nervous', wordType: 'descriptor', id: 111 },
      { emoji: '😌', label: 'Calm', phrase: 'I am calm', wordType: 'descriptor', id: 112 },
      { emoji: '😕', label: 'Confused', phrase: 'I am confused', wordType: 'descriptor', id: 113 },
      { emoji: '😲', label: 'Surprised', phrase: 'I am surprised', wordType: 'descriptor', id: 114 },
      { emoji: '😎', label: 'Proud', phrase: 'I am proud', wordType: 'descriptor', id: 115 },
      { emoji: '😔', label: 'Lonely', phrase: 'I feel lonely', wordType: 'descriptor', id: 116 },
      { emoji: '😳', label: 'Embarrassed', phrase: 'I am embarrassed', wordType: 'descriptor', id: 117 },
      { emoji: '🥺', label: 'Hurt Feelings', phrase: 'My feelings are hurt', wordType: 'descriptor', id: 118 },
      { emoji: '🫣', label: 'Shy', phrase: 'I feel shy', wordType: 'descriptor', id: 119 },
      { emoji: '🤪', label: 'Silly', phrase: 'I feel silly', wordType: 'descriptor', id: 120 },
      { emoji: '🙏', label: 'Grateful', phrase: 'I feel grateful', wordType: 'descriptor', id: 121 },
      { emoji: '😞', label: 'Disappointed', phrase: 'I am disappointed', wordType: 'descriptor', id: 122 },
    ],
  },

  // ═══ FOOD (cultural sub-boards + categories) ═══
  {
    id: 'food', name: 'Food', emoji: '🍎', parentId: 'home',
    items: [
      { emoji: '🍔', label: 'American', category: 'food_american', id: 123 },
      { emoji: '🌮', label: 'Mexican & Latin', category: 'food_latin', id: 124 },
      { emoji: '🍗', label: 'Soul Food', category: 'food_soul', id: 125 },
      { emoji: '🍜', label: 'East Asian', category: 'food_eastasian', id: 126 },
      { emoji: '🥖', label: 'South Asian', category: 'food_southasian', id: 127 },
      { emoji: '🧆', label: 'Middle Eastern', category: 'food_middleeast', id: 128 },
      { emoji: '🍚', label: 'African', category: 'food_african', id: 129 },
      { emoji: '🌴', label: 'Caribbean', category: 'food_caribbean', id: 130 },
      { emoji: '🥐', label: 'European', category: 'food_european', id: 131 },
      { emoji: '🥤', label: 'Drinks', category: 'drinks', id: 132 },
      { emoji: '🍪', label: 'Snacks', category: 'snacks', id: 133 },
      { emoji: '🍰', label: 'Desserts', category: 'desserts', id: 134 },
      { emoji: '🍓', label: 'Fruits', category: 'fruits', id: 135 },
      { emoji: '🥦', label: 'Vegetables', category: 'vegetables', id: 136 },
    ],
  },

  // ═══ DRINKS (copied from prototype) ═══
  {
    id: 'drinks', name: 'Drinks', emoji: '🥤', parentId: 'food',
    items: [
      { emoji: '💧', label: 'Water', phrase: 'Drink water please', wordType: 'noun', id: 137 },
      { emoji: '🥛', label: 'Milk', phrase: 'Drink milk please', wordType: 'noun', id: 138 },
      { emoji: '🧃', label: 'Juice', category: 'juice-types', id: 139 },
      { emoji: '🥤', label: 'Soda', category: 'soda-types', id: 140 },
      { emoji: '🥛', label: 'Chocolate Milk', phrase: 'Drink chocolate milk', wordType: 'noun', id: 141 },
      { emoji: '🍋', label: 'Lemonade', phrase: 'Drink lemonade', wordType: 'noun', id: 142 },
      { emoji: '🥤', label: 'Smoothie', phrase: 'Drink smoothie', wordType: 'noun', id: 143 },
      { emoji: '☕', label: 'Hot Chocolate', phrase: 'Drink hot chocolate', wordType: 'noun', id: 144 },
      { emoji: '🍦', label: 'Milkshake', phrase: 'Drink milkshake', wordType: 'noun', id: 145 },
      { emoji: '🍓', label: 'Fruit Punch', phrase: 'Drink fruit punch', wordType: 'noun', id: 146 },
      { emoji: '🧊', label: 'Iced Tea', phrase: 'Drink iced tea', wordType: 'noun', id: 147 },
    ],
  },

  // ═══ JUICE TYPES ═══
  {
    id: 'juice-types', name: 'Juice', emoji: '🧃', parentId: 'drinks',
    items: [
      { emoji: '🍊', label: 'Orange Juice', phrase: 'Drink orange juice please', wordType: 'noun', id: 148 },
      { emoji: '🍎', label: 'Apple Juice', phrase: 'Drink apple juice please', wordType: 'noun', id: 149 },
      { emoji: '🍇', label: 'Grape Juice', phrase: 'Drink grape juice please', wordType: 'noun', id: 150 },
      { emoji: '🍍', label: 'Pineapple Juice', phrase: 'Drink pineapple juice', wordType: 'noun', id: 151 },
      { emoji: '🥭', label: 'Mango Juice', phrase: 'Drink mango juice', wordType: 'noun', id: 152 },
      { emoji: '🍒', label: 'Cranberry Juice', phrase: 'Drink cranberry juice', wordType: 'noun', id: 153 },
      { emoji: '🍓', label: 'Strawberry Juice', phrase: 'Drink strawberry juice', wordType: 'noun', id: 154 },
    ],
  },

  // ═══ SODA TYPES ═══
  {
    id: 'soda-types', name: 'Soda', emoji: '🥤', parentId: 'drinks',
    items: [
      { emoji: '🥤', label: 'Coke', phrase: 'Drink coke please', wordType: 'noun', id: 155 },
      { emoji: '🥤', label: 'Sprite', phrase: 'Drink sprite please', wordType: 'noun', id: 156 },
      { emoji: '🥤', label: 'Fanta', phrase: 'Drink fanta please', wordType: 'noun', id: 157 },
      { emoji: '🥤', label: 'Root Beer', phrase: 'Drink root beer', wordType: 'noun', id: 158 },
      { emoji: '🥤', label: 'Ginger Ale', phrase: 'Drink ginger ale', wordType: 'noun', id: 159 },
      { emoji: '🥤', label: 'Dr Pepper', phrase: 'Drink dr pepper', wordType: 'noun', id: 160 },
    ],
  },

  // ═══ AMERICAN FOOD ═══
  {
    id: 'food_american', name: 'American', emoji: '🍔', parentId: 'food',
    items: [
      { emoji: '🍔', label: 'Hamburger', phrase: 'Eat hamburger', wordType: 'noun', id: 161 },
      { emoji: '🌭', label: 'Hot Dog', phrase: 'Eat hot dog', wordType: 'noun', id: 162 },
      { emoji: '🍕', label: 'Pizza', phrase: 'Eat pizza', wordType: 'noun', id: 163 },
      { emoji: '🍗', label: 'Fried Chicken', phrase: 'Eat fried chicken', wordType: 'noun', id: 164 },
      { emoji: '🥪', label: 'Sandwich', phrase: 'Eat sandwich', wordType: 'noun', id: 165 },
      { emoji: '🧀', label: 'Grilled Cheese', phrase: 'Eat grilled cheese', wordType: 'noun', id: 166 },
      { emoji: '🥓', label: 'Bacon', phrase: 'Eat bacon', wordType: 'noun', id: 167 },
      { emoji: '🥞', label: 'Pancakes', phrase: 'Eat pancakes', wordType: 'noun', id: 168 },
      { emoji: '🧇', label: 'Waffles', phrase: 'Eat waffles', wordType: 'noun', id: 169 },
      { emoji: '🍳', label: 'Eggs', phrase: 'Eat eggs', wordType: 'noun', id: 170 },
      { emoji: '🥣', label: 'Cereal', phrase: 'Eat cereal', wordType: 'noun', id: 171 },
      { emoji: '🥪', label: 'PB&J', phrase: 'Eat peanut butter and jelly', wordType: 'noun', id: 172 },
      { emoji: '🌽', label: 'Corn on the Cob', phrase: 'Eat corn on the cob', wordType: 'noun', id: 173 },
      { emoji: '🥣', label: 'Mashed Potatoes', phrase: 'Eat mashed potatoes', wordType: 'noun', id: 174 },
      { emoji: '🍟', label: 'French Fries', phrase: 'Eat french fries', wordType: 'noun', id: 175 },
      { emoji: '🥗', label: 'Salad', phrase: 'Eat salad', wordType: 'noun', id: 176 },
      { emoji: '🥩', label: 'BBQ Ribs', phrase: 'Eat bbq ribs', wordType: 'noun', id: 177 },
      { emoji: '🥩', label: 'Steak', phrase: 'Eat steak', wordType: 'noun', id: 178 },
      { emoji: '🧀', label: 'Mac and Cheese', phrase: 'Eat mac and cheese', wordType: 'noun', id: 179 },
      { emoji: '🍲', label: 'Chili', phrase: 'Eat chili', wordType: 'noun', id: 180 },
      { emoji: '🥧', label: 'Pot Pie', phrase: 'Eat pot pie', wordType: 'noun', id: 181 },
      { emoji: '🍲', label: 'Soup', phrase: 'Eat soup', wordType: 'noun', id: 182 },
      { emoji: '🍞', label: 'Biscuits', phrase: 'Eat biscuits', wordType: 'noun', id: 183 },
      { emoji: '🍳', label: 'Omelette', phrase: 'Eat omelette', wordType: 'noun', id: 184 },
      { emoji: '🥩', label: 'Meatloaf', phrase: 'Eat meatloaf', wordType: 'noun', id: 185 },
    ],
  },

  // ═══ MEXICAN & LATIN FOOD ═══
  {
    id: 'food_latin', name: 'Mexican & Latin', emoji: '🌮', parentId: 'food',
    items: [
      { emoji: '🌮', label: 'Tacos', phrase: 'Eat tacos', wordType: 'noun', id: 186 },
      { emoji: '🌯', label: 'Burrito', phrase: 'Eat burrito', wordType: 'noun', id: 187 },
      { emoji: '🌽', label: 'Tamales', phrase: 'Eat tamales', wordType: 'noun', id: 188 },
      { emoji: '🥖', label: 'Quesadilla', phrase: 'Eat quesadilla', wordType: 'noun', id: 189 },
      { emoji: '🍚', label: 'Rice and Beans', phrase: 'Eat rice and beans', wordType: 'noun', id: 190 },
      { emoji: '🥑', label: 'Guacamole', phrase: 'Eat guacamole', wordType: 'noun', id: 191 },
      { emoji: '🍅', label: 'Salsa', phrase: 'Eat salsa', wordType: 'noun', id: 192 },
      { emoji: '🌽', label: 'Elote', phrase: 'Eat elote', wordType: 'noun', id: 193 },
      { emoji: '🍛', label: 'Arroz con Pollo', phrase: 'Eat arroz con pollo', wordType: 'noun', id: 194 },
      { emoji: '🌮', label: 'Enchiladas', phrase: 'Eat enchiladas', wordType: 'noun', id: 195 },
      { emoji: '🥖', label: 'Tortilla', phrase: 'Eat tortilla', wordType: 'noun', id: 196 },
      { emoji: '🍲', label: 'Pozole', phrase: 'Eat pozole', wordType: 'noun', id: 197 },
      { emoji: '🥟', label: 'Empanadas', phrase: 'Eat empanadas', wordType: 'noun', id: 198 },
      { emoji: '🌮', label: 'Carnitas', phrase: 'Eat carnitas', wordType: 'noun', id: 199 },
      { emoji: '🥩', label: 'Carne Asada', phrase: 'Eat carne asada', wordType: 'noun', id: 200 },
      { emoji: '🧅', label: 'Pupusas', phrase: 'Eat pupusas', wordType: 'noun', id: 201 },
      { emoji: '🍌', label: 'Plantains', phrase: 'Eat plantains', wordType: 'noun', id: 202 },
      { emoji: '🥘', label: 'Black Beans', phrase: 'Eat black beans', wordType: 'noun', id: 203 },
      { emoji: '🌶️', label: 'Chile Relleno', phrase: 'Eat chile relleno', wordType: 'noun', id: 204 },
      { emoji: '🍲', label: 'Menudo', phrase: 'Eat menudo', wordType: 'noun', id: 205 },
      { emoji: '🥖', label: 'Gorditas', phrase: 'Eat gorditas', wordType: 'noun', id: 206 },
      { emoji: '🥘', label: 'Mole', phrase: 'Eat mole', wordType: 'noun', id: 207 },
      { emoji: '🍳', label: 'Huevos Rancheros', phrase: 'Eat huevos rancheros', wordType: 'noun', id: 208 },
      { emoji: '🥛', label: 'Horchata', phrase: 'Drink horchata', wordType: 'noun', id: 209 },
      { emoji: '🍹', label: 'Agua Fresca', phrase: 'Drink agua fresca', wordType: 'noun', id: 210 },
      { emoji: '🍮', label: 'Flan', phrase: 'Eat flan', wordType: 'noun', id: 211 },
      { emoji: '🍧', label: 'Paleta', phrase: 'Eat paleta', wordType: 'noun', id: 212 },
      { emoji: '🍰', label: 'Tres Leches', phrase: 'Eat tres leches', wordType: 'noun', id: 213 },
      { emoji: '🍩', label: 'Churros', phrase: 'Eat churros', wordType: 'noun', id: 214 },
      { emoji: '🥖', label: 'Sope', phrase: 'Eat sope', wordType: 'noun', id: 215 },
      { emoji: '🍗', label: 'Pollo Asado', phrase: 'Eat pollo asado', wordType: 'noun', id: 216 },
      { emoji: '🌮', label: 'Chilaquiles', phrase: 'Eat chilaquiles', wordType: 'noun', id: 217 },
      { emoji: '🌮', label: 'Tostada', phrase: 'Eat tostada', wordType: 'noun', id: 218 },
    ],
  },

  // ═══ SOUL FOOD / AFRICAN AMERICAN ═══
  {
    id: 'food_soul', name: 'Soul Food', emoji: '🍗', parentId: 'food',
    items: [
      { emoji: '🍗', label: 'Fried Chicken', phrase: 'Eat fried chicken', wordType: 'noun', id: 219 },
      { emoji: '🥬', label: 'Collard Greens', phrase: 'Eat collard greens', wordType: 'noun', id: 220 },
      { emoji: '🌽', label: 'Cornbread', phrase: 'Eat cornbread', wordType: 'noun', id: 221 },
      { emoji: '🍝', label: 'Mac and Cheese', phrase: 'Eat mac and cheese', wordType: 'noun', id: 222 },
      { emoji: '🥘', label: 'Black-Eyed Peas', phrase: 'Eat black-eyed peas', wordType: 'noun', id: 223 },
      { emoji: '🍠', label: 'Sweet Potato', phrase: 'Eat sweet potato', wordType: 'noun', id: 224 },
      { emoji: '🥘', label: 'Gumbo', phrase: 'Eat gumbo', wordType: 'noun', id: 225 },
      { emoji: '🍖', label: 'BBQ', phrase: 'Eat bbq', wordType: 'noun', id: 226 },
      { emoji: '🍚', label: 'Rice', phrase: 'Eat rice', wordType: 'noun', id: 227 },
      { emoji: '🥧', label: 'Sweet Potato Pie', phrase: 'Eat sweet potato pie', wordType: 'noun', id: 228 },
      { emoji: '🐟', label: 'Fried Fish', phrase: 'Eat fried fish', wordType: 'noun', id: 229 },
      { emoji: '🥘', label: 'Jambalaya', phrase: 'Eat jambalaya', wordType: 'noun', id: 230 },
      { emoji: '🥘', label: 'Red Beans & Rice', phrase: 'Eat red beans and rice', wordType: 'noun', id: 231 },
      { emoji: '🧈', label: 'Biscuits & Gravy', phrase: 'Eat biscuits and gravy', wordType: 'noun', id: 232 },
      { emoji: '🥬', label: 'Cabbage', phrase: 'Eat cabbage', wordType: 'noun', id: 233 },
      { emoji: '🌶️', label: 'Hot Sauce', phrase: 'Eat hot sauce', wordType: 'noun', id: 234 },
      { emoji: '🍳', label: 'Grits', phrase: 'Eat grits', wordType: 'noun', id: 235 },
      { emoji: '🥜', label: 'Peanut Soup', phrase: 'Eat peanut soup', wordType: 'noun', id: 236 },
      { emoji: '🍗', label: 'Chicken Wings', phrase: 'Eat chicken wings', wordType: 'noun', id: 237 },
      { emoji: '🧁', label: 'Peach Cobbler', phrase: 'Eat peach cobbler', wordType: 'noun', id: 238 },
      { emoji: '🍰', label: 'Pound Cake', phrase: 'Eat pound cake', wordType: 'noun', id: 239 },
    ],
  },

  // ═══ EAST ASIAN FOOD ═══
  {
    id: 'food_eastasian', name: 'East Asian', emoji: '🍜', parentId: 'food',
    items: [
      { emoji: '🍚', label: 'Rice', phrase: 'Eat rice', wordType: 'noun', id: 240 },
      { emoji: '🍜', label: 'Noodles', phrase: 'Eat noodles', wordType: 'noun', id: 241 },
      { emoji: '🍣', label: 'Sushi', phrase: 'Eat sushi', wordType: 'noun', id: 242 },
      { emoji: '🥟', label: 'Dumplings', phrase: 'Eat dumplings', wordType: 'noun', id: 243 },
      { emoji: '🍲', label: 'Ramen', phrase: 'Eat ramen', wordType: 'noun', id: 244 },
      { emoji: '🥡', label: 'Stir Fry', phrase: 'Eat stir fry', wordType: 'noun', id: 245 },
      { emoji: '🍱', label: 'Bento Box', phrase: 'Eat bento box', wordType: 'noun', id: 246 },
      { emoji: '🍲', label: 'Hot Pot', phrase: 'Eat hot pot', wordType: 'noun', id: 247 },
      { emoji: '🥢', label: 'Chopsticks', phrase: 'Chopsticks, please', wordType: 'noun', id: 248 },
      { emoji: '🍛', label: 'Fried Rice', phrase: 'Eat fried rice', wordType: 'noun', id: 249 },
      { emoji: '🥘', label: 'Curry Rice', phrase: 'Eat curry rice', wordType: 'noun', id: 250 },
      { emoji: '🍖', label: 'Teriyaki', phrase: 'Eat teriyaki', wordType: 'noun', id: 251 },
      { emoji: '🍤', label: 'Tempura', phrase: 'Eat tempura', wordType: 'noun', id: 252 },
      { emoji: '🥬', label: 'Bok Choy', phrase: 'Eat bok choy', wordType: 'noun', id: 253 },
      { emoji: '🧄', label: 'Garlic Noodles', phrase: 'Eat garlic noodles', wordType: 'noun', id: 254 },
      { emoji: '🥟', label: 'Spring Rolls', phrase: 'Eat spring rolls', wordType: 'noun', id: 255 },
      { emoji: '🍜', label: 'Pho', phrase: 'Eat pho', wordType: 'noun', id: 256 },
      { emoji: '🥡', label: 'Lo Mein', phrase: 'Eat lo mein', wordType: 'noun', id: 257 },
      { emoji: '🍗', label: 'Orange Chicken', phrase: 'Eat orange chicken', wordType: 'noun', id: 258 },
      { emoji: '🧆', label: 'Mochi', phrase: 'Eat mochi', wordType: 'noun', id: 259 },
      { emoji: '🥮', label: 'Moon Cake', phrase: 'Eat moon cake', wordType: 'noun', id: 260 },
      { emoji: '🍘', label: 'Rice Cracker', phrase: 'Eat rice cracker', wordType: 'noun', id: 261 },
      { emoji: '🥘', label: 'Edamame', phrase: 'Eat edamame', wordType: 'noun', id: 262 },
      { emoji: '🍵', label: 'Green Tea', phrase: 'Drink green tea', wordType: 'noun', id: 263 },
      { emoji: '🧋', label: 'Bubble Tea', phrase: 'Drink bubble tea', wordType: 'noun', id: 264 },
      { emoji: '🥡', label: 'Chow Mein', phrase: 'Eat chow mein', wordType: 'noun', id: 265 },
      { emoji: '🥘', label: 'Bibimbap', phrase: 'Eat bibimbap', wordType: 'noun', id: 266 },
      { emoji: '🥬', label: 'Kimchi', phrase: 'Eat kimchi', wordType: 'noun', id: 267 },
      { emoji: '🍖', label: 'Korean BBQ', phrase: 'Eat korean bbq', wordType: 'noun', id: 268 },
      { emoji: '🥟', label: 'Wonton', phrase: 'Eat wonton', wordType: 'noun', id: 269 },
      { emoji: '🍲', label: 'Miso Soup', phrase: 'Eat miso soup', wordType: 'noun', id: 270 },
    ],
  },

  // ═══ SOUTH ASIAN FOOD ═══
  {
    id: 'food_southasian', name: 'South Asian', emoji: '🥖', parentId: 'food',
    items: [
      { emoji: '🍛', label: 'Curry', phrase: 'Eat curry', wordType: 'noun', id: 271 },
      { emoji: '🥖', label: 'Naan', phrase: 'Eat naan', wordType: 'noun', id: 272 },
      { emoji: '🍚', label: 'Biryani', phrase: 'Eat biryani', wordType: 'noun', id: 273 },
      { emoji: '🥘', label: 'Dal', phrase: 'Eat dal', wordType: 'noun', id: 274 },
      { emoji: '🥖', label: 'Roti', phrase: 'Eat roti', wordType: 'noun', id: 275 },
      { emoji: '🥟', label: 'Samosa', phrase: 'Eat samosa', wordType: 'noun', id: 276 },
      { emoji: '🍗', label: 'Tandoori Chicken', phrase: 'Eat tandoori chicken', wordType: 'noun', id: 277 },
      { emoji: '🧆', label: 'Pakora', phrase: 'Eat pakora', wordType: 'noun', id: 278 },
      { emoji: '🥖', label: 'Paratha', phrase: 'Eat paratha', wordType: 'noun', id: 279 },
      { emoji: '🥘', label: 'Tikka Masala', phrase: 'Eat tikka masala', wordType: 'noun', id: 280 },
      { emoji: '🍚', label: 'Rice Pilaf', phrase: 'Eat rice pilaf', wordType: 'noun', id: 281 },
      { emoji: '🥬', label: 'Saag', phrase: 'Eat saag', wordType: 'noun', id: 282 },
      { emoji: '🥘', label: 'Chana Masala', phrase: 'Eat chana masala', wordType: 'noun', id: 283 },
      { emoji: '🧅', label: 'Onion Bhaji', phrase: 'Eat onion bhaji', wordType: 'noun', id: 284 },
      { emoji: '🥒', label: 'Raita', phrase: 'Eat raita', wordType: 'noun', id: 285 },
      { emoji: '🥭', label: 'Mango Chutney', phrase: 'Eat mango chutney', wordType: 'noun', id: 286 },
      { emoji: '🍮', label: 'Kheer', phrase: 'Eat kheer', wordType: 'noun', id: 287 },
      { emoji: '🧁', label: 'Gulab Jamun', phrase: 'Eat gulab jamun', wordType: 'noun', id: 288 },
      { emoji: '🍵', label: 'Chai Tea', phrase: 'Drink chai tea', wordType: 'noun', id: 289 },
      { emoji: '🥤', label: 'Lassi', phrase: 'Drink lassi', wordType: 'noun', id: 290 },
      { emoji: '🥖', label: 'Dosa', phrase: 'Eat dosa', wordType: 'noun', id: 291 },
      { emoji: '🥘', label: 'Korma', phrase: 'Eat korma', wordType: 'noun', id: 292 },
      { emoji: '🍛', label: 'Vindaloo', phrase: 'Eat vindaloo', wordType: 'noun', id: 293 },
      { emoji: '🥘', label: 'Rajma', phrase: 'Eat rajma', wordType: 'noun', id: 294 },
      { emoji: '🍚', label: 'Idli', phrase: 'Eat idli', wordType: 'noun', id: 295 },
    ],
  },

  // ═══ MIDDLE EASTERN FOOD ═══
  {
    id: 'food_middleeast', name: 'Middle Eastern', emoji: '🧆', parentId: 'food',
    items: [
      { emoji: '🧆', label: 'Falafel', phrase: 'Eat falafel', wordType: 'noun', id: 296 },
      { emoji: '🥘', label: 'Hummus', phrase: 'Eat hummus', wordType: 'noun', id: 297 },
      { emoji: '🥙', label: 'Pita', phrase: 'Eat pita', wordType: 'noun', id: 298 },
      { emoji: '🍖', label: 'Shawarma', phrase: 'Eat shawarma', wordType: 'noun', id: 299 },
      { emoji: '🥙', label: 'Kebab', phrase: 'Eat kebab', wordType: 'noun', id: 300 },
      { emoji: '🍚', label: 'Couscous', phrase: 'Eat couscous', wordType: 'noun', id: 301 },
      { emoji: '🥬', label: 'Tabbouleh', phrase: 'Eat tabbouleh', wordType: 'noun', id: 302 },
      { emoji: '🍆', label: 'Baba Ganoush', phrase: 'Eat baba ganoush', wordType: 'noun', id: 303 },
      { emoji: '🥖', label: 'Flatbread', phrase: 'Eat flatbread', wordType: 'noun', id: 304 },
      { emoji: '🥘', label: 'Tagine', phrase: 'Eat tagine', wordType: 'noun', id: 305 },
      { emoji: '🧅', label: 'Dolma', phrase: 'Eat dolma', wordType: 'noun', id: 306 },
      { emoji: '🥗', label: 'Fattoush', phrase: 'Eat fattoush', wordType: 'noun', id: 307 },
      { emoji: '🍮', label: 'Baklava', phrase: 'Eat baklava', wordType: 'noun', id: 308 },
      { emoji: '🥖', label: 'Manakish', phrase: 'Eat manakish', wordType: 'noun', id: 309 },
      { emoji: '🍵', label: 'Mint Tea', phrase: 'Drink mint tea', wordType: 'noun', id: 310 },
      { emoji: '🧀', label: 'Halloumi', phrase: 'Eat halloumi', wordType: 'noun', id: 311 },
      { emoji: '🥘', label: 'Shakshuka', phrase: 'Eat shakshuka', wordType: 'noun', id: 312 },
      { emoji: '🍚', label: 'Rice Pilaf', phrase: 'Eat rice pilaf', wordType: 'noun', id: 313 },
    ],
  },

  // ═══ AFRICAN FOOD ═══
  {
    id: 'food_african', name: 'African', emoji: '🍚', parentId: 'food',
    items: [
      { emoji: '🍚', label: 'Jollof Rice', phrase: 'Eat jollof rice', wordType: 'noun', id: 314 },
      { emoji: '🥖', label: 'Injera', phrase: 'Eat injera', wordType: 'noun', id: 315 },
      { emoji: '🥘', label: 'Stew', phrase: 'Eat stew', wordType: 'noun', id: 316 },
      { emoji: '🍠', label: 'Fufu', phrase: 'Eat fufu', wordType: 'noun', id: 317 },
      { emoji: '🥜', label: 'Peanut Soup', phrase: 'Eat peanut soup', wordType: 'noun', id: 318 },
      { emoji: '🌶️', label: 'Suya', phrase: 'Eat suya', wordType: 'noun', id: 319 },
      { emoji: '🍌', label: 'Plantains', phrase: 'Eat plantains', wordType: 'noun', id: 320 },
      { emoji: '🥘', label: 'Lentils', phrase: 'Eat lentils', wordType: 'noun', id: 321 },
      { emoji: '🥬', label: 'Greens', phrase: 'Eat greens', wordType: 'noun', id: 322 },
      { emoji: '🍲', label: 'Egusi Soup', phrase: 'Eat egusi soup', wordType: 'noun', id: 323 },
      { emoji: '🍖', label: 'Grilled Meat', phrase: 'Eat grilled meat', wordType: 'noun', id: 324 },
      { emoji: '🌽', label: 'Ugali', phrase: 'Eat ugali', wordType: 'noun', id: 325 },
      { emoji: '🥘', label: 'Doro Wat', phrase: 'Eat doro wat', wordType: 'noun', id: 326 },
      { emoji: '🥖', label: 'Chapati', phrase: 'Eat chapati', wordType: 'noun', id: 327 },
    ],
  },

  // ═══ CARIBBEAN FOOD ═══
  {
    id: 'food_caribbean', name: 'Caribbean', emoji: '🌴', parentId: 'food',
    items: [
      { emoji: '🍗', label: 'Jerk Chicken', phrase: 'Eat jerk chicken', wordType: 'noun', id: 328 },
      { emoji: '🍚', label: 'Rice and Peas', phrase: 'Eat rice and peas', wordType: 'noun', id: 329 },
      { emoji: '🍌', label: 'Plantains', phrase: 'Eat plantains', wordType: 'noun', id: 330 },
      { emoji: '🥘', label: 'Curry Goat', phrase: 'Eat curry goat', wordType: 'noun', id: 331 },
      { emoji: '🐟', label: 'Fried Fish', phrase: 'Eat fried fish', wordType: 'noun', id: 332 },
      { emoji: '🥖', label: 'Roti', phrase: 'Eat roti', wordType: 'noun', id: 333 },
      { emoji: '🥥', label: 'Coconut', phrase: 'Eat coconut', wordType: 'noun', id: 334 },
      { emoji: '🥭', label: 'Mango', phrase: 'Eat mango', wordType: 'noun', id: 335 },
      { emoji: '🥘', label: 'Callaloo', phrase: 'Eat callaloo', wordType: 'noun', id: 336 },
      { emoji: '🥟', label: 'Patty', phrase: 'Eat patty', wordType: 'noun', id: 337 },
      { emoji: '🍲', label: 'Oxtail', phrase: 'Eat oxtail', wordType: 'noun', id: 338 },
    ],
  },

  // ═══ EUROPEAN FOOD ═══
  {
    id: 'food_european', name: 'European', emoji: '🥐', parentId: 'food',
    items: [
      { emoji: '🍝', label: 'Pasta', phrase: 'Eat pasta', wordType: 'noun', id: 339 },
      { emoji: '🍕', label: 'Margherita Pizza', phrase: 'Eat margherita pizza', wordType: 'noun', id: 340 },
      { emoji: '🥐', label: 'Croissant', phrase: 'Eat croissant', wordType: 'noun', id: 341 },
      { emoji: '🥖', label: 'Baguette', phrase: 'Eat baguette', wordType: 'noun', id: 342 },
      { emoji: '🧀', label: 'Cheese', phrase: 'Eat cheese', wordType: 'noun', id: 343 },
      { emoji: '🥘', label: 'Paella', phrase: 'Eat paella', wordType: 'noun', id: 344 },
      { emoji: '🍲', label: 'Borscht', phrase: 'Eat borscht', wordType: 'noun', id: 345 },
      { emoji: '🥟', label: 'Pierogi', phrase: 'Eat pierogi', wordType: 'noun', id: 346 },
      { emoji: '🌭', label: 'Bratwurst', phrase: 'Eat bratwurst', wordType: 'noun', id: 347 },
      { emoji: '🥨', label: 'Pretzel', phrase: 'Eat pretzel', wordType: 'noun', id: 348 },
      { emoji: '🐟', label: 'Fish and Chips', phrase: 'Eat fish and chips', wordType: 'noun', id: 349 },
      { emoji: '🍰', label: 'Crepe', phrase: 'Eat crepe', wordType: 'noun', id: 350 },
      { emoji: '🥗', label: 'Greek Salad', phrase: 'Eat greek salad', wordType: 'noun', id: 351 },
      { emoji: '🍲', label: 'Fondue', phrase: 'Eat fondue', wordType: 'noun', id: 352 },
      { emoji: '🍖', label: 'Schnitzel', phrase: 'Eat schnitzel', wordType: 'noun', id: 353 },
    ],
  },

  // ═══ SNACKS (copied from prototype + expanded) ═══
  {
    id: 'snacks', name: 'Snacks', emoji: '🍪', parentId: 'food',
    items: [
      { emoji: '🥜', label: 'Peanut Butter', phrase: 'Eat peanut butter', wordType: 'noun', id: 354 },
      { emoji: '🧇', label: 'Waffle', phrase: 'Eat waffle', wordType: 'noun', id: 355 },
      { emoji: '🍿', label: 'Popcorn', phrase: 'Eat popcorn', wordType: 'noun', id: 356 },
      { emoji: '🥨', label: 'Crackers', phrase: 'Eat crackers', wordType: 'noun', id: 357 },
      { emoji: '🍫', label: 'Chocolate', phrase: 'Eat chocolate', wordType: 'noun', id: 358 },
      { emoji: '🍦', label: 'Ice Cream', phrase: 'Eat ice cream', wordType: 'noun', id: 359 },
      { emoji: '🍩', label: 'Donut', phrase: 'Eat donut', wordType: 'noun', id: 360 },
      { emoji: '🧁', label: 'Cupcake', phrase: 'Eat cupcake', wordType: 'noun', id: 361 },
      { emoji: '🥜', label: 'Nuts', phrase: 'Eat nuts', wordType: 'noun', arasaacId: 2674, id: 362 },
      { emoji: '🧀', label: 'Cheese Stick', phrase: 'Eat cheese stick', wordType: 'noun', id: 363 },
      { emoji: '🍘', label: 'Rice Cake', phrase: 'Eat rice cake', wordType: 'noun', id: 364 },
      { emoji: '🥐', label: 'Croissant', phrase: 'Eat croissant', wordType: 'noun', id: 365 },
      { emoji: '🥘', label: 'Trail Mix', phrase: 'Eat trail mix', wordType: 'noun', id: 366 },
      { emoji: '🥖', label: 'Breadstick', phrase: 'Eat breadstick', wordType: 'noun', id: 367 },
    ],
  },

  // ═══ FRUITS (new subcategory) ═══
  {
    id: 'fruits', name: 'Fruits', emoji: '🍓', parentId: 'food',
    items: [
      { emoji: '🍎', label: 'Apple', phrase: 'Eat apple', wordType: 'noun', id: 368 },
      { emoji: '🍌', label: 'Banana', phrase: 'Eat banana', wordType: 'noun', id: 369 },
      { emoji: '🍓', label: 'Strawberry', phrase: 'Eat strawberry', wordType: 'noun', id: 370 },
      { emoji: '🍊', label: 'Orange', phrase: 'Eat orange', wordType: 'noun', id: 371 },
      { emoji: '🍇', label: 'Grapes', phrase: 'Eat grapes', wordType: 'noun', id: 372 },
      { emoji: '🍉', label: 'Watermelon', phrase: 'Eat watermelon', wordType: 'noun', id: 373 },
      { emoji: '🍑', label: 'Apricot', phrase: 'Eat apricot', wordType: 'noun', id: 374 },
      { emoji: '🍒', label: 'Cherry', phrase: 'Eat cherry', wordType: 'noun', id: 375 },
      { emoji: '🍇', label: 'Blueberry', phrase: 'Eat blueberry', wordType: 'noun', id: 376 },
      { emoji: '🥭', label: 'Mango', phrase: 'Eat mango', wordType: 'noun', id: 377 },
      { emoji: '🍍', label: 'Pineapple', phrase: 'Eat pineapple', wordType: 'noun', id: 378 },
      { emoji: '🥝', label: 'Kiwi', phrase: 'Eat kiwi', wordType: 'noun', id: 379 },
      { emoji: '🍐', label: 'Pear', phrase: 'Eat pear', wordType: 'noun', id: 380 },
      { emoji: '🍋', label: 'Lemon', phrase: 'Eat lemon', wordType: 'noun', id: 381 },
    ],
  },

  // ═══ VEGETABLES (new subcategory) ═══
  {
    id: 'vegetables', name: 'Vegetables', emoji: '🥦', parentId: 'food',
    items: [
      { emoji: '🥕', label: 'Carrot', phrase: 'Eat carrot', wordType: 'noun', id: 382 },
      { emoji: '🥦', label: 'Broccoli', phrase: 'Eat broccoli', wordType: 'noun', id: 383 },
      { emoji: '🌽', label: 'Corn', phrase: 'Eat corn', wordType: 'noun', id: 384 },
      { emoji: '🥬', label: 'Lettuce', phrase: 'Eat lettuce', wordType: 'noun', id: 385 },
      { emoji: '🍅', label: 'Tomato', phrase: 'Eat tomato', wordType: 'noun', id: 386 },
      { emoji: '🥒', label: 'Cucumber', phrase: 'Eat cucumber', wordType: 'noun', id: 387 },
      { emoji: '🌶️', label: 'Pepper', phrase: 'Eat pepper', wordType: 'noun', id: 388 },
      { emoji: '🥔', label: 'Potato', phrase: 'Eat potato', wordType: 'noun', id: 389 },
      { emoji: '🧅', label: 'Onion', phrase: 'Eat onion', wordType: 'noun', id: 390 },
      { emoji: '🍄', label: 'Mushroom', phrase: 'Eat mushroom', wordType: 'noun', id: 391 },
      { emoji: '🥗', label: 'Peas', phrase: 'Eat peas', wordType: 'noun', id: 392 },
      { emoji: '🌶️', label: 'Hot Pepper', phrase: 'Eat hot pepper', wordType: 'noun', id: 393 },
    ],
  },

  // ═══ DESSERTS (new subcategory) ═══
  {
    id: 'desserts', name: 'Desserts', emoji: '🍰', parentId: 'food',
    items: [
      { emoji: '🍰', label: 'Cake', phrase: 'Eat cake', wordType: 'noun', id: 394 },
      { emoji: '🍦', label: 'Ice Cream', phrase: 'Eat ice cream', wordType: 'noun', id: 395 },
      { emoji: '🧁', label: 'Cupcake', phrase: 'Eat cupcake', wordType: 'noun', id: 396 },
      { emoji: '🍩', label: 'Donut', phrase: 'Eat donut', wordType: 'noun', id: 397 },
      { emoji: '🍪', label: 'Cookie', phrase: 'Eat cookie', wordType: 'noun', id: 398 },
      { emoji: '🥧', label: 'Pie', phrase: 'Eat pie', wordType: 'noun', id: 399 },
      { emoji: '🍮', label: 'Pudding', phrase: 'Eat pudding', wordType: 'noun', id: 400 },
      { emoji: '🍡', label: 'Candy', phrase: 'Eat candy', wordType: 'noun', id: 401 },
      { emoji: '🍫', label: 'Chocolate Bar', phrase: 'Eat chocolate bar', wordType: 'noun', id: 402 },
      { emoji: '🧊', label: 'Popsicle', phrase: 'Eat popsicle', wordType: 'noun', id: 403 },
      { emoji: '🍬', label: 'Gummy Bears', phrase: 'Eat gummy bears', wordType: 'noun', id: 404 },
      { emoji: '🎂', label: 'Birthday Cake', phrase: 'Eat birthday cake', wordType: 'noun', id: 405 },
    ],
  },

  // ═══ ACTIVITIES / PLAY (copied from prototype + expanded) ═══
  {
    id: 'activities', name: 'Play', emoji: '⚽', parentId: 'home',
    items: [
      { emoji: '🏃', label: 'Sports', category: 'sports', id: 406 },
      { emoji: '🎨', label: 'Creative', category: 'play_creative', id: 407 },
      { emoji: '🎉', label: 'Cultural Events', category: 'play_cultural', id: 408 },
      { emoji: '🎵', label: 'Music', category: 'music', id: 409 },
      { emoji: '🏕️', label: 'Outdoor', category: 'outdoor', id: 410 },
      { emoji: '🎮', label: 'Video Games', phrase: 'Play video games', wordType: 'noun', id: 411 },
      { emoji: '🛝', label: 'Playground', phrase: 'Go to playground', wordType: 'noun', id: 412 },
      { emoji: '🧩', label: 'Puzzle', phrase: 'Do a puzzle', wordType: 'noun', id: 413 },
      { emoji: '🎭', label: 'Pretend Play', phrase: 'Pretend play', wordType: 'noun', id: 414 },
      { emoji: '🏊', label: 'Swim', phrase: 'Go swimming', wordType: 'verb', id: 415 },
      { emoji: '🚲', label: 'Bike', phrase: 'Ride my bike', wordType: 'verb', id: 416 },
      { emoji: '🎲', label: 'Board Game', phrase: 'Play a game', wordType: 'noun', id: 417 },
      { emoji: '📺', label: 'TV', phrase: 'Watch TV', wordType: 'noun', id: 418 },
      { emoji: '😴', label: 'Rest', phrase: 'I want to rest', wordType: 'verb', id: 419 },
      { emoji: '🎬', label: 'Movie', phrase: 'Watch a movie', wordType: 'noun', id: 420 },
      { emoji: '🏗️', label: 'Build', phrase: 'I want to build', wordType: 'verb', id: 421 },
      { emoji: '🧸', label: 'Toys', phrase: 'Play with toys', wordType: 'noun', id: 422 },
    ],
  },

  // ═══ SPORTS (expanded to 30 items) ═══
  {
    id: 'sports', name: 'Sports', emoji: '🏃', parentId: 'activities',
    items: [
      { emoji: '⚽', label: 'Soccer', phrase: 'Play soccer', wordType: 'noun', id: 423 },
      { emoji: '🏀', label: 'Basketball', phrase: 'Play basketball', wordType: 'noun', id: 424 },
      { emoji: '🏈', label: 'Football', phrase: 'Play football', wordType: 'noun', id: 425 },
      { emoji: '⚾', label: 'Baseball', phrase: 'Play baseball', wordType: 'noun', id: 426 },
      { emoji: '🎾', label: 'Tennis', phrase: 'Play tennis', wordType: 'noun', id: 427 },
      { emoji: '🏊', label: 'Swimming', phrase: 'Go swimming', wordType: 'noun', id: 428 },
      { emoji: '🤸', label: 'Gymnastics', phrase: 'Do gymnastics', wordType: 'noun', id: 429 },
      { emoji: '🏃', label: 'Running', phrase: 'Go running', wordType: 'noun', id: 430 },
      { emoji: '🚴', label: 'Cycling', phrase: 'Go cycling', wordType: 'noun', id: 431 },
      { emoji: '⛸️', label: 'Skating', phrase: 'Go skating', wordType: 'noun', id: 432 },
      { emoji: '🥋', label: 'Martial Arts', phrase: 'Do martial arts', wordType: 'noun', id: 433 },
      { emoji: '🏇', label: 'Horse Riding', phrase: 'Go horse riding', wordType: 'noun', id: 434 },
      { emoji: '🏐', label: 'Volleyball', phrase: 'Play volleyball', wordType: 'noun', id: 435 },
      { emoji: '🏸', label: 'Badminton', phrase: 'Play badminton', wordType: 'noun', id: 436 },
      { emoji: '🏒', label: 'Hockey', phrase: 'Play hockey', wordType: 'noun', id: 437 },
      { emoji: '🏓', label: 'Table Tennis', phrase: 'Play table tennis', wordType: 'noun', id: 438 },
      { emoji: '🥊', label: 'Boxing', phrase: 'Do boxing', wordType: 'noun', id: 439 },
      { emoji: '🤼', label: 'Wrestling', phrase: 'Do wrestling', wordType: 'noun', id: 440 },
      { emoji: '🧗', label: 'Rock Climbing', phrase: 'Go rock climbing', wordType: 'noun', id: 441 },
      { emoji: '🏋️', label: 'Weightlifting', phrase: 'Do weightlifting', wordType: 'noun', id: 442 },
      { emoji: '🤾', label: 'Handball', phrase: 'Play handball', wordType: 'noun', id: 443 },
      { emoji: '🏄', label: 'Surfing', phrase: 'Go surfing', wordType: 'noun', id: 444 },
      { emoji: '⛷️', label: 'Skiing', phrase: 'Go skiing', wordType: 'noun', id: 445 },
      { emoji: '🛹', label: 'Skateboarding', phrase: 'Go skateboarding', wordType: 'noun', id: 446 },
      { emoji: '🎯', label: 'Archery', phrase: 'Do archery', wordType: 'noun', id: 447 },
      { emoji: '⛳', label: 'Golf', phrase: 'Play golf', wordType: 'noun', id: 448 },
      { emoji: '🥍', label: 'Lacrosse', phrase: 'Play lacrosse', wordType: 'noun', id: 449 },
      { emoji: '🏑', label: 'Field Hockey', phrase: 'Play field hockey', wordType: 'noun', id: 450 },
      { emoji: '💃', label: 'Dance', phrase: 'Dance class', wordType: 'noun', id: 451 },
      { emoji: '🤺', label: 'Fencing', phrase: 'Do fencing', wordType: 'noun', id: 452 },
      { emoji: '🏏', label: 'Cricket', phrase: 'I want to play cricket', wordType: 'noun', id: 453 },
    ],
  },

  // ═══ MUSIC (new subcategory) ═══
  {
    id: 'music', name: 'Music', emoji: '🎵', parentId: 'activities',
    items: [
      { emoji: '🎵', label: 'Listen', phrase: 'Listen to music', wordType: 'verb', id: 454 },
      { emoji: '🎤', label: 'Sing', phrase: 'I want to sing', wordType: 'verb', id: 455 },
      { emoji: '🥁', label: 'Drums', phrase: 'Play drums', wordType: 'noun', id: 456 },
      { emoji: '🎹', label: 'Piano', phrase: 'Play piano', wordType: 'noun', id: 457 },
      { emoji: '🎸', label: 'Guitar', phrase: 'Play guitar', wordType: 'noun', id: 458 },
      { emoji: '🎺', label: 'Trumpet', phrase: 'Play trumpet', wordType: 'noun', id: 459 },
      { emoji: '🎻', label: 'Violin', phrase: 'Play violin', wordType: 'noun', id: 460 },
      { emoji: '🔇', label: 'Quiet', phrase: 'Turn it down', wordType: 'descriptor', id: 461 },
      { emoji: '🔊', label: 'Louder', phrase: 'Turn it up', wordType: 'descriptor', id: 462 },
      { emoji: '⏭️', label: 'Next Song', phrase: 'Next song please', wordType: 'verb', id: 463 },
      { emoji: '⏹️', label: 'Stop Music', phrase: 'Stop the music', wordType: 'verb', id: 464 },
      { emoji: '▶️', label: 'Play Music', phrase: 'I want to play music', wordType: 'verb', id: 465 },
      { emoji: '⏸️', label: 'Pause Music', phrase: 'Pause the music', wordType: 'verb', id: 466 },
      { emoji: '🎷', label: 'Saxophone', phrase: 'I want to play saxophone', wordType: 'noun', id: 467 },
      { emoji: '🪕', label: 'Banjo', phrase: 'I want to play banjo', wordType: 'noun', id: 468 },
      { emoji: '📻', label: 'Radio', phrase: 'I want to listen to the radio', wordType: 'noun', id: 469 },
      { emoji: '🎤', label: 'Karaoke', phrase: 'I want to do karaoke', wordType: 'noun', id: 470 },
      { emoji: '🎧', label: 'Headphones On', phrase: 'I want my headphones', wordType: 'noun', id: 471 },
      { emoji: '🎼', label: 'Sheet Music', phrase: 'I want to read music', wordType: 'noun', id: 472 },
      { emoji: '🎵', label: 'My Favorite Song', phrase: 'Play my favorite song', wordType: 'noun', id: 473 },
      { emoji: '🔀', label: 'Shuffle', phrase: 'Shuffle the music', wordType: 'verb', id: 474 },
      { emoji: '🔁', label: 'Repeat', phrase: 'Repeat this song', wordType: 'verb', id: 475 },
      { emoji: '⛪', label: 'Gospel', phrase: 'I want to hear gospel music', wordType: 'noun', id: 476 },
      { emoji: '🎤', label: 'Hip Hop', phrase: 'I want to hear hip hop', wordType: 'noun', id: 477 },
      { emoji: '🎻', label: 'Classical', phrase: 'I want to hear classical music', wordType: 'noun', id: 478 },
    ],
  },

  // ═══ OUTDOOR (new subcategory) ═══
  {
    id: 'outdoor', name: 'Outdoor', emoji: '🏕️', parentId: 'activities',
    items: [
      { emoji: '🏕️', label: 'Camping', phrase: 'Go camping', wordType: 'noun', id: 479 },
      { emoji: '🥾', label: 'Hiking', phrase: 'Go hiking', wordType: 'noun', id: 480 },
      { emoji: '🎣', label: 'Fishing', phrase: 'Go fishing', wordType: 'noun', id: 481 },
      { emoji: '🏔️', label: 'Mountain', phrase: 'Go to the mountain', wordType: 'noun', id: 482 },
      { emoji: '🦋', label: 'Nature Walk', phrase: 'Go on a nature walk', wordType: 'noun', id: 483 },
      { emoji: '🧗', label: 'Climbing', phrase: 'Go climbing', wordType: 'noun', id: 484 },
      { emoji: '🌻', label: 'Garden', phrase: 'Go to the garden', wordType: 'noun', id: 485 },
      { emoji: '🚴', label: 'Bike Ride', phrase: 'I want to go for a bike ride', wordType: 'noun', id: 486 },
      { emoji: '🦅', label: 'Bird Watching', phrase: 'I want to go bird watching', wordType: 'noun', id: 487 },
      { emoji: '🧺', label: 'Picnic', phrase: 'I want to have a picnic', wordType: 'noun', id: 488 },
      { emoji: '🌟', label: 'Stargazing', phrase: 'I want to go stargazing', wordType: 'noun', id: 489 },
      { emoji: '🛶', label: 'Kayaking', phrase: 'I want to go kayaking', wordType: 'noun', id: 490 },
    ],
  },

  // ═══ CREATIVE PLAY ═══
  {
    id: 'play_creative', name: 'Creative', emoji: '🎨', parentId: 'activities',
    items: [
      { emoji: '🎨', label: 'Painting', phrase: 'I want to paint', wordType: 'noun', id: 491 },
      { emoji: '✏️', label: 'Drawing', phrase: 'I want to draw', wordType: 'noun', id: 492 },
      { emoji: '🖍️', label: 'Coloring', phrase: 'I want to color', wordType: 'noun', id: 493 },
      { emoji: '✂️', label: 'Cutting', phrase: 'I want to cut', wordType: 'noun', id: 494 },
      { emoji: '🧶', label: 'Knitting', phrase: 'I want to knit', wordType: 'noun', id: 495 },
      { emoji: '🧵', label: 'Sewing', phrase: 'I want to sew', wordType: 'noun', id: 496 },
      { emoji: '🧱', label: 'Building Blocks', phrase: 'Play with blocks', wordType: 'noun', id: 497 },
      { emoji: '🧩', label: 'Puzzles', phrase: 'Do a puzzle', wordType: 'noun', id: 498 },
      { emoji: '🎭', label: 'Drama', phrase: 'Do drama', wordType: 'noun', id: 499 },
      { emoji: '📸', label: 'Photography', phrase: 'Take photos', wordType: 'noun', id: 500 },
      { emoji: '📝', label: 'Writing Stories', phrase: 'Write a story', wordType: 'noun', id: 501 },
      { emoji: '🎪', label: 'Puppet Show', phrase: 'Do a puppet show', wordType: 'noun', id: 502 },
      { emoji: '🧱', label: 'Clay', phrase: 'Play with clay', wordType: 'noun', id: 503 },
      { emoji: '🧵', label: 'Crafts', phrase: 'Do crafts', wordType: 'noun', id: 504 },
    ],
  },

  // ═══ CULTURAL EVENTS ═══
  {
    id: 'play_cultural', name: 'Cultural Events', emoji: '🎉', parentId: 'activities',
    items: [
      { emoji: '🎂', label: 'Birthday Party', phrase: 'Birthday party', wordType: 'noun', id: 505 },
      { emoji: '🎃', label: 'Halloween', phrase: 'Halloween', wordType: 'noun', id: 506 },
      { emoji: '🎄', label: 'Christmas', phrase: 'Christmas', wordType: 'noun', id: 507 },
      { emoji: '🕎', label: 'Hanukkah', phrase: 'Hanukkah', wordType: 'noun', id: 508 },
      { emoji: '🪔', label: 'Diwali', phrase: 'Diwali', wordType: 'noun', id: 509 },
      { emoji: '☪️', label: 'Eid', phrase: 'Eid', wordType: 'noun', id: 510 },
      { emoji: '🧧', label: 'Lunar New Year', phrase: 'Lunar New Year', wordType: 'noun', id: 511 },
      { emoji: '🦃', label: 'Thanksgiving', phrase: 'Thanksgiving', wordType: 'noun', id: 512 },
      { emoji: '🐣', label: 'Easter', phrase: 'Easter', wordType: 'noun', id: 513 },
      { emoji: '🎆', label: 'Fourth of July', phrase: 'Fourth of July', wordType: 'noun', id: 514 },
      { emoji: '🌺', label: 'Kwanzaa', phrase: 'Kwanzaa', wordType: 'noun', id: 515 },
      { emoji: '🎆', label: 'New Year', phrase: 'New Year', wordType: 'noun', id: 516 },
      { emoji: '💚', label: "St. Patrick's Day", phrase: "St. Patrick's Day", wordType: 'noun', id: 517 },
      { emoji: '❤️', label: "Valentine's Day", phrase: "Valentine's Day", wordType: 'noun', id: 518 },
      { emoji: '🎪', label: 'Festival', phrase: 'Festival', wordType: 'noun', id: 519 },
      { emoji: '🎤', label: 'Concert', phrase: 'Concert', wordType: 'noun', id: 520 },
      { emoji: '🎪', label: 'Carnival', phrase: 'Carnival', wordType: 'noun', id: 521 },
      { emoji: '🌙', label: 'Ramadan', phrase: 'Ramadan', wordType: 'noun', id: 522 },
      { emoji: '🍷', label: 'Passover', phrase: 'Passover', wordType: 'noun', id: 523 },
      { emoji: '💀', label: 'Día de los Muertos', phrase: 'Día de los Muertos', wordType: 'noun', id: 524 },
      { emoji: '👑', label: 'Quinceañera', phrase: 'Quinceañera', wordType: 'noun', id: 525 },
      { emoji: '🎨', label: 'Holi', phrase: 'Holi', wordType: 'noun', id: 526 },
      { emoji: '🎓', label: 'Graduation', phrase: 'Graduation', wordType: 'noun', id: 527 },
      { emoji: '💒', label: 'Wedding', phrase: 'Wedding', wordType: 'noun', id: 528 },
      { emoji: '👶', label: 'Baby Shower', phrase: 'Baby shower', wordType: 'noun', id: 529 },
    ],
  },

  // ═══ SOCIAL (expanded with greetings & phrases sub-boards) ═══
  {
    id: 'social', name: 'Social', emoji: '💬', parentId: 'home',
    items: [
      { emoji: '👨‍👩‍👧‍👦', label: 'Family', category: 'family', id: 530 },
      { emoji: '🏘️', label: 'Community', category: 'community', id: 531 },
      { emoji: '❓', label: 'Questions', category: 'questions', id: 532 },
      { emoji: '👋', label: 'Greetings', category: 'social_greetings', id: 533 },
      { emoji: '💬', label: 'Social Phrases', category: 'social_phrases', id: 534 },
      { emoji: '👫', label: 'Friend', phrase: 'Play with me', wordType: 'social', id: 535 },
      { emoji: '👩‍🏫', label: 'Teacher', phrase: 'Teacher', wordType: 'noun', id: 536 },
      { emoji: '💬', label: 'Talk', phrase: 'I want to talk', wordType: 'verb', id: 537 },
      { emoji: '🙅', label: 'Leave Me Alone', phrase: 'Leave me alone please', wordType: 'social', id: 538 },
      { emoji: '🧍', label: 'Come Here', phrase: 'Come here', wordType: 'social', id: 539 },
      { emoji: '🚫', label: 'Go Away', phrase: 'Go away please', wordType: 'social', id: 540 },
      { emoji: '👏', label: 'Good Job', phrase: 'Good job!', wordType: 'social', id: 541 },
      { emoji: '↔️', label: 'Share', phrase: 'Share please', wordType: 'verb', id: 542 },
      { emoji: '🔄', label: 'Take Turns', phrase: "Let's take turns", wordType: 'verb', id: 543 },
      { emoji: '🙌', label: 'High Five', phrase: 'High five!', wordType: 'social', id: 544 },
      { emoji: '👊', label: 'Fist Bump', phrase: 'Fist bump', wordType: 'social', id: 545 },
      { emoji: '😔', label: 'Sorry', phrase: "I'm sorry", wordType: 'social', id: 546 },
      { emoji: '🙋', label: 'Excuse Me', phrase: 'Excuse me', wordType: 'social', id: 547 },
      { emoji: '🙂', label: "You're Welcome", phrase: "You're welcome", wordType: 'social', id: 548 },
      { emoji: '🤷', label: "I Don't Know", phrase: "I don't know", wordType: 'social', id: 549 },
      { emoji: '👀', label: 'Watch Me', phrase: 'Watch me', wordType: 'social', id: 550 },
      { emoji: '👆', label: 'Look At This', phrase: 'Look at this', wordType: 'social', id: 551 },
      { emoji: '😂', label: "That's Funny", phrase: "That's funny", wordType: 'social', id: 552 },
      { emoji: '😤', label: 'Not Fair', phrase: "That's not fair", wordType: 'social', id: 553 },
      { emoji: '💨', label: 'I Need Space', phrase: 'I need space', wordType: 'social', id: 554 },
      { emoji: '⏳', label: 'Wait Your Turn', phrase: 'Wait your turn', wordType: 'social', id: 555 },
    ],
  },

  // ═══ FAMILY (expanded to 31 items) ═══
  {
    id: 'family', name: 'Family', emoji: '👨‍👩‍👧‍👦', parentId: 'social',
    items: [
      { emoji: '👩', label: 'Mom', phrase: 'Mommy', wordType: 'noun', id: 556 },
      { emoji: '👨', label: 'Dad', phrase: 'Daddy', wordType: 'noun', id: 557 },
      { emoji: '👧', label: 'Sister', phrase: 'Sister', wordType: 'noun', id: 558 },
      { emoji: '👦', label: 'Brother', phrase: 'Brother', wordType: 'noun', id: 559 },
      { emoji: '👵', label: 'Grandma', phrase: 'Grandma', wordType: 'noun', id: 560 },
      { emoji: '👴', label: 'Grandpa', phrase: 'Grandpa', wordType: 'noun', id: 561 },
      { emoji: '👶', label: 'Baby', phrase: 'Baby', wordType: 'noun', id: 562 },
      { emoji: '🧑', label: 'Cousin', phrase: 'Cousin', wordType: 'noun', id: 563 },
      { emoji: '👩', label: 'Aunt', phrase: 'Aunt', wordType: 'noun', id: 564 },
      { emoji: '👨', label: 'Uncle', phrase: 'Uncle', wordType: 'noun', id: 565 },
      { emoji: '👩‍🦳', label: 'Great Grandma', phrase: 'Great grandma', wordType: 'noun', id: 566 },
      { emoji: '👨‍🦳', label: 'Great Grandpa', phrase: 'Great grandpa', wordType: 'noun', id: 567 },
      { emoji: '👩', label: 'Stepmom', phrase: 'Stepmom', wordType: 'noun', id: 568 },
      { emoji: '👨', label: 'Stepdad', phrase: 'Stepdad', wordType: 'noun', id: 569 },
      { emoji: '👧', label: 'Stepsister', phrase: 'Stepsister', wordType: 'noun', id: 570 },
      { emoji: '👦', label: 'Stepbrother', phrase: 'Stepbrother', wordType: 'noun', id: 571 },
      { emoji: '👩', label: 'Godmother', phrase: 'Godmother', wordType: 'noun', id: 572 },
      { emoji: '👨', label: 'Godfather', phrase: 'Godfather', wordType: 'noun', id: 573 },
      { emoji: '👯', label: 'Twin', phrase: 'My twin', wordType: 'noun', id: 574 },
      { emoji: '👧', label: 'Niece', phrase: 'Niece', wordType: 'noun', id: 575 },
      { emoji: '👦', label: 'Nephew', phrase: 'Nephew', wordType: 'noun', id: 576 },
      { emoji: '🍼', label: 'Babysitter', phrase: 'My babysitter', wordType: 'noun', id: 577 },
      { emoji: '👪', label: 'Family', phrase: 'My family', wordType: 'noun', id: 578 },
      { emoji: '🏡', label: "Grandma's House", phrase: "Grandma's house", wordType: 'noun', id: 579 },
      { emoji: '👵', label: 'Abuela', phrase: 'Abuela', wordType: 'noun', id: 580 },
      { emoji: '👴', label: 'Abuelo', phrase: 'Abuelo', wordType: 'noun', id: 581 },
      { emoji: '👩', label: 'Mami', phrase: 'Mami', wordType: 'noun', id: 582 },
      { emoji: '👨', label: 'Papi', phrase: 'Papi', wordType: 'noun', id: 583 },
      { emoji: '🏠', label: 'Foster Parent', phrase: 'My foster parent', wordType: 'noun', id: 584 },
      { emoji: '🧑', label: 'Caregiver', phrase: 'My caregiver', wordType: 'noun', id: 585 },
    ],
  },

  // ═══ COMMUNITY (expanded to 20 items) ═══
  {
    id: 'community', name: 'Community', emoji: '🏘️', parentId: 'social',
    items: [
      { emoji: '🧑‍⚕️', label: 'Doctor', phrase: 'Doctor', wordType: 'noun', id: 586 },
      { emoji: '👮', label: 'Police', phrase: 'Police officer', wordType: 'noun', id: 587 },
      { emoji: '🧑‍🚒', label: 'Firefighter', phrase: 'Firefighter', wordType: 'noun', id: 588 },
      { emoji: '🧑‍🏫', label: 'Teacher', phrase: 'Teacher', wordType: 'noun', id: 589 },
      { emoji: '🧑‍🍳', label: 'Chef', phrase: 'Chef', wordType: 'noun', id: 590 },
      { emoji: '📬', label: 'Mail Carrier', phrase: 'Mail carrier', wordType: 'noun', id: 591 },
      { emoji: '🧑‍🔧', label: 'Mechanic', phrase: 'Mechanic', wordType: 'noun', id: 592 },
      { emoji: '🧑‍🌾', label: 'Farmer', phrase: 'Farmer', wordType: 'noun', id: 593 },
      { emoji: '🧑‍⚕️', label: 'Nurse', phrase: 'Nurse', wordType: 'noun', id: 594 },
      { emoji: '🧑‍✈️', label: 'Pilot', phrase: 'Pilot', wordType: 'noun', id: 595 },
      { emoji: '👷', label: 'Builder', phrase: 'Builder', wordType: 'noun', id: 596 },
      { emoji: '🧑‍🎨', label: 'Artist', phrase: 'Artist', wordType: 'noun', id: 597 },
      { emoji: '🧑‍💼', label: 'Principal', phrase: 'Principal', wordType: 'noun', id: 598 },
      { emoji: '🧑‍💼', label: 'Boss', phrase: 'Boss', wordType: 'noun', id: 599 },
      { emoji: '🧑‍🔬', label: 'Scientist', phrase: 'Scientist', wordType: 'noun', id: 600 },
      { emoji: '🧑‍🚀', label: 'Astronaut', phrase: 'Astronaut', wordType: 'noun', id: 601 },
      { emoji: '🧑‍⚖️', label: 'Judge', phrase: 'Judge', wordType: 'noun', id: 602 },
      { emoji: '🧑‍🎤', label: 'Singer', phrase: 'Singer', wordType: 'noun', id: 603 },
      { emoji: '🧑‍🏫', label: 'Coach', phrase: 'Coach', wordType: 'noun', id: 604 },
      { emoji: '🧑‍⚕️', label: 'Therapist', phrase: 'Therapist', wordType: 'noun', id: 605 },
    ],
  },

  // ═══ QUESTIONS (new subcategory) ═══
  {
    id: 'questions', name: 'Questions', emoji: '❓', parentId: 'social',
    items: [
      { emoji: '🤷', label: 'What', phrase: 'What', wordType: 'pronoun', id: 606 },
      { emoji: '🗺️', label: 'Where', phrase: 'Where', wordType: 'pronoun', id: 607 },
      { emoji: '📅', label: 'When', phrase: 'When', wordType: 'pronoun', id: 608 },
      { emoji: '🧑', label: 'Who', phrase: 'Who', wordType: 'pronoun', id: 609 },
      { emoji: '💭', label: 'Why', phrase: 'Why', wordType: 'pronoun', id: 610 },
      { emoji: '⚙️', label: 'How', phrase: 'How', wordType: 'pronoun', id: 611 },
      { emoji: '🔢', label: 'How Many', phrase: 'How many', wordType: 'pronoun', id: 612 },
      { emoji: '🎁', label: 'What Is It', phrase: 'What is it', wordType: 'social', id: 613 },
      { emoji: '🔍', label: 'Where Is It', phrase: 'Where is it', wordType: 'social', id: 614 },
      { emoji: '🕐', label: 'What Time', phrase: 'What time is it', wordType: 'social', id: 615 },
      { emoji: '🙋', label: 'Can I', phrase: 'Can I', wordType: 'social', id: 616 },
      { emoji: '⚖️', label: 'Is It', phrase: 'Is it', wordType: 'social', id: 617 },
    ],
  },

  // ═══ GREETINGS ═══
  {
    id: 'social_greetings', name: 'Greetings', emoji: '👋', parentId: 'social',
    items: [
      { emoji: '🤗', label: 'Hello', phrase: 'Hello!', wordType: 'social', id: 618 },
      { emoji: '✋', label: 'Hi', phrase: 'Hi!', wordType: 'social', id: 619 },
      { emoji: '🌅', label: 'Good Morning', phrase: 'Good morning', wordType: 'social', id: 620 },
      { emoji: '🌤️', label: 'Good Afternoon', phrase: 'Good afternoon', wordType: 'social', id: 621 },
      { emoji: '🌃', label: 'Good Night', phrase: 'Good night', wordType: 'social', id: 622 },
      { emoji: '🚪', label: 'Goodbye', phrase: 'Goodbye', wordType: 'social', id: 623 },
      { emoji: '👀', label: 'See You Later', phrase: 'See you later', wordType: 'social', id: 624 },
      { emoji: '🤗', label: 'Nice To Meet You', phrase: 'Nice to meet you', wordType: 'social', id: 625 },
      { emoji: '😊', label: 'How Are You', phrase: 'How are you?', wordType: 'social', id: 626 },
      { emoji: '😊', label: 'I Am Good', phrase: 'I am good', wordType: 'social', id: 627 },
      { emoji: '🤧', label: 'Bless You', phrase: 'Bless you', wordType: 'social', id: 628 },
      { emoji: '👋', label: 'Hola', phrase: 'Hola', wordType: 'social', id: 629 },
      { emoji: '🤲', label: 'Salaam', phrase: 'Salaam', wordType: 'social', id: 630 },
      { emoji: '🙏', label: 'Namaste', phrase: 'Namaste', wordType: 'social', id: 631 },
      { emoji: '✡️', label: 'Shalom', phrase: 'Shalom', wordType: 'social', id: 632 },
      { emoji: '🏠', label: 'Welcome', phrase: 'Welcome', wordType: 'social', id: 633 },
    ],
  },

  // ═══ SOCIAL PHRASES ═══
  {
    id: 'social_phrases', name: 'Social Phrases', emoji: '💬', parentId: 'social',
    items: [
      { emoji: '🤲', label: 'Please', phrase: 'Please', wordType: 'social', id: 634 },
      { emoji: '💛', label: 'Thank You', phrase: 'Thank you', wordType: 'social', id: 635 },
      { emoji: '😔', label: 'Sorry', phrase: 'I am sorry', wordType: 'social', id: 636 },
      { emoji: '👍', label: 'OK', phrase: 'OK', wordType: 'social', id: 637 },
      { emoji: '✅', label: 'Yes Please', phrase: 'Yes please', wordType: 'social', id: 638 },
      { emoji: '❌', label: 'No Thank You', phrase: 'No thank you', wordType: 'social', id: 639 },
      { emoji: '🤝', label: 'Can I Play', phrase: 'Can I play?', wordType: 'social', id: 640 },
      { emoji: '💬', label: 'My Turn', phrase: 'It is my turn', wordType: 'social', id: 641 },
      { emoji: '🔄', label: 'Your Turn', phrase: 'It is your turn', wordType: 'social', id: 642 },
      { emoji: '🤝', label: 'Want To Share', phrase: 'Do you want to share?', wordType: 'social', id: 643 },
      { emoji: '🤗', label: 'I Like You', phrase: 'I like you', wordType: 'social', id: 644 },
      { emoji: '🙅', label: 'Leave Me Alone', phrase: 'Leave me alone please', wordType: 'social', id: 645 },
      { emoji: '🧍', label: 'Come Here', phrase: 'Come here', wordType: 'social', id: 646 },
      { emoji: '↗️', label: 'Go Away', phrase: 'Go away please', wordType: 'social', id: 647 },
      { emoji: '👏', label: 'Good Job', phrase: 'Good job!', wordType: 'social', id: 648 },
      { emoji: '❓', label: 'What Happened', phrase: 'What happened?', wordType: 'social', id: 649 },
      { emoji: '🤷', label: 'I Dont Know', phrase: 'I do not know', wordType: 'social', id: 650 },
      { emoji: '💡', label: 'I Have Idea', phrase: 'I have an idea', wordType: 'social', id: 651 },
      { emoji: '😤', label: 'Thats Not Fair', phrase: 'That is not fair', wordType: 'social', id: 652 },
      { emoji: '😊', label: 'Thats Funny', phrase: 'That is funny', wordType: 'social', id: 653 },
      { emoji: '😶', label: 'Im Embarrassed', phrase: 'I am embarrassed', wordType: 'social', id: 654 },
      { emoji: '🤫', label: 'Its A Secret', phrase: 'It is a secret', wordType: 'social', id: 655 },
      { emoji: '😢', label: 'I Miss You', phrase: 'I miss you', wordType: 'social', id: 656 },
      { emoji: '❤️', label: 'I Love You', phrase: 'I love you', wordType: 'social', id: 657 },
      { emoji: '🤞', label: 'I Promise', phrase: 'I promise', wordType: 'social', id: 658 },
      { emoji: '👀', label: 'Look At This', phrase: 'Look at this', wordType: 'social', id: 659 },
      { emoji: '🙋', label: 'I Want', phrase: 'I want', wordType: 'social', id: 660 },
      { emoji: '🤚', label: 'I Need', phrase: 'I need', wordType: 'social', id: 661 },
      { emoji: '🙋', label: 'Can I Have', phrase: 'Can I have', wordType: 'social', id: 662 },
      { emoji: '💬', label: 'Tell Me', phrase: 'Tell me', wordType: 'social', id: 663 },
      { emoji: '📖', label: 'Read To Me', phrase: 'Read to me', wordType: 'social', id: 664 },
      { emoji: '🎵', label: 'Sing To Me', phrase: 'Sing to me', wordType: 'social', id: 665 },
      { emoji: '🤝', label: 'Help Me', phrase: 'Help me please', wordType: 'social', id: 666 },
      { emoji: '😊', label: 'I Am Happy', phrase: 'I am happy', wordType: 'social', id: 667 },
      { emoji: '😢', label: 'I Am Sad', phrase: 'I am sad', wordType: 'social', id: 668 },
      { emoji: '😠', label: 'I Am Mad', phrase: 'I am mad', wordType: 'social', id: 669 },
      { emoji: '😨', label: 'I Am Scared', phrase: 'I am scared', wordType: 'social', id: 670 },
    ],
  },

  // ═══ BODY (expanded with body parts & health sub-boards) ═══
  {
    id: 'body', name: 'Body', emoji: '🛁', parentId: 'home',
    items: [
      { emoji: '🧼', label: 'Hygiene', category: 'hygiene', id: 671 },
      { emoji: '🏥', label: 'Medical', category: 'medical', id: 672 },
      { emoji: '🦴', label: 'Body Parts', category: 'body_parts', id: 673 },
      { emoji: '🏥', label: 'Health', category: 'body_health', id: 674 },
      { emoji: '🚻', label: 'Bathroom', phrase: 'I need the bathroom', wordType: 'noun', id: 675 },
      { emoji: '🤒', label: 'Sick', phrase: 'I feel sick', wordType: 'descriptor', id: 676 },
      { emoji: '🤕', label: 'Hurt', phrase: 'I am hurt', wordType: 'descriptor', id: 677 },
      { emoji: '😪', label: 'Sleepy', phrase: 'I am sleepy', wordType: 'descriptor', id: 678 },
      { emoji: '🌡️', label: 'Hot', phrase: 'I am hot', wordType: 'descriptor', id: 679 },
      { emoji: '🥶', label: 'Cold', phrase: 'I am cold', wordType: 'descriptor', id: 680 },
      { emoji: '🧼', label: 'Wash Hands', phrase: 'Wash my hands', wordType: 'verb', arasaacId: 8975, id: 681 },
      { emoji: '😁', label: 'Brush Teeth', phrase: 'Brush teeth', wordType: 'verb', arasaacId: 2694, id: 682 },
      { emoji: '👔', label: 'Change Clothes', phrase: 'Change my clothes', wordType: 'verb', id: 683 },
      { emoji: '🍽️', label: 'Hungry', phrase: "I'm hungry", wordType: 'descriptor', id: 684 },
      { emoji: '💧', label: 'Thirsty', phrase: "I'm thirsty", wordType: 'descriptor', id: 685 },
    ],
  },

  // ═══ HYGIENE (new subcategory) ═══
  {
    id: 'hygiene', name: 'Hygiene', emoji: '🧼', parentId: 'body',
    items: [
      { emoji: '🧼', label: 'Wash Hands', phrase: 'Wash my hands', wordType: 'verb', arasaacId: 8975, id: 686 },
      { emoji: '😁', label: 'Brush Teeth', phrase: 'Brush my teeth', wordType: 'verb', arasaacId: 2694, id: 687 },
      { emoji: '🛁', label: 'Bath', phrase: 'Take a bath', wordType: 'noun', arasaacId: 2272, id: 688 },
      { emoji: '🚿', label: 'Shower', phrase: 'Take a shower', wordType: 'noun', id: 689 },
      { emoji: '🧴', label: 'Lotion', phrase: 'Put on lotion', wordType: 'noun', id: 690 },
      { emoji: '🧽', label: 'Wash Face', phrase: 'Wash my face', wordType: 'verb', arasaacId: 8975, id: 691 },
      { emoji: '💇', label: 'Hair', phrase: 'Brush my hair', wordType: 'verb', arasaacId: 2695, id: 692 },
      { emoji: '🧻', label: 'Tissue', phrase: 'I need a tissue', wordType: 'noun', id: 693 },
      { emoji: '👔', label: 'Change Clothes', phrase: 'Change my clothes', wordType: 'verb', id: 694 },
      { emoji: '🩹', label: 'Band-Aid', phrase: 'I need a band-aid', wordType: 'noun', id: 695 },
      { emoji: '💅', label: 'Nails', phrase: 'Cut my nails', wordType: 'noun', arasaacId: 2783, id: 696 },
      { emoji: '🤧', label: 'Blow Nose', phrase: 'Blow my nose', wordType: 'verb', id: 697 },
    ],
  },

  // ═══ MEDICAL (new subcategory) ═══
  {
    id: 'medical', name: 'Medical', emoji: '🏥', parentId: 'body',
    items: [
      { emoji: '🩺', label: 'Doctor', phrase: 'I need the doctor', wordType: 'noun', id: 698 },
      { emoji: '💊', label: 'Medicine', phrase: 'I need my medicine', wordType: 'noun', id: 699 },
      { emoji: '🤒', label: 'Fever', phrase: 'I have a fever', wordType: 'noun', id: 700 },
      { emoji: '🩹', label: 'Band-Aid', phrase: 'I need a band-aid', wordType: 'noun', id: 701 },
      { emoji: '🤒', label: 'Cold', phrase: 'I have a cold', wordType: 'noun', id: 702 },
      { emoji: '🤮', label: 'Throw Up', phrase: 'I think I will throw up', wordType: 'verb', id: 703 },
      { emoji: '😵‍💫', label: 'Dizzy', phrase: 'I feel dizzy', wordType: 'descriptor', id: 704 },
      { emoji: '💢', label: 'Bone Hurts', phrase: 'My bone hurts', wordType: 'noun', id: 705 },
      { emoji: '🩺', label: 'Check Up', phrase: 'I have a check up', wordType: 'noun', id: 706 },
      { emoji: '💉', label: 'Shot', phrase: 'I am scared of the shot', wordType: 'noun', id: 707 },
      { emoji: '😣', label: 'Hard To Breathe', phrase: 'It is hard to breathe', wordType: 'descriptor', id: 708 },
      { emoji: '🤧', label: 'Allergic', phrase: 'Allergic reaction', wordType: 'noun', id: 709 },
      { emoji: '⚡', label: 'Seizure', phrase: "I'm having a seizure", wordType: 'noun', id: 710 },
      { emoji: '💨', label: 'Inhaler', phrase: 'I need my inhaler', wordType: 'noun', id: 711 },
      { emoji: '♿', label: 'Wheelchair', phrase: 'My wheelchair', wordType: 'noun', id: 712 },
      { emoji: '👓', label: 'Glasses', phrase: 'My glasses', wordType: 'noun', id: 713 },
      { emoji: '👂', label: 'Hearing Aid', phrase: 'My hearing aid', wordType: 'noun', id: 714 },
      { emoji: '🩺', label: 'Feeding Tube', phrase: 'My feeding tube', wordType: 'noun', id: 715 },
      { emoji: '💨', label: 'Oxygen', phrase: 'I need oxygen', wordType: 'noun', id: 716 },
    ],
  },

  // ═══ BODY PARTS (26 items) ═══
  {
    id: 'body_parts', name: 'Body Parts', emoji: '🦴', parentId: 'body',
    items: [
      { emoji: '😶', label: 'Head', phrase: 'Head', wordType: 'noun', id: 717 },
      { emoji: '👀', label: 'Eyes', phrase: 'Eyes', wordType: 'noun', id: 718 },
      { emoji: '👂', label: 'Ears', phrase: 'Ears', wordType: 'noun', id: 719 },
      { emoji: '👃', label: 'Nose', phrase: 'Nose', wordType: 'noun', id: 720 },
      { emoji: '👄', label: 'Mouth', phrase: 'Mouth', wordType: 'noun', id: 721 },
      { emoji: '🦷', label: 'Teeth', phrase: 'Teeth', wordType: 'noun', id: 722 },
      { emoji: '👅', label: 'Tongue', phrase: 'Tongue', wordType: 'noun', id: 723 },
      { emoji: '❤️', label: 'Chest', phrase: 'Chest', wordType: 'noun', id: 724 },
      { emoji: '🤢', label: 'Tummy', phrase: 'Tummy', wordType: 'noun', id: 725 },
      { emoji: '💪', label: 'Arm', phrase: 'Arm', wordType: 'noun', id: 726 },
      { emoji: '✋', label: 'Hand', phrase: 'Hand', wordType: 'noun', id: 727 },
      { emoji: '🖐️', label: 'Fingers', phrase: 'Fingers', wordType: 'noun', id: 728 },
      { emoji: '🦵', label: 'Leg', phrase: 'Leg', wordType: 'noun', id: 729 },
      { emoji: '🦶', label: 'Foot', phrase: 'Foot', wordType: 'noun', id: 730 },
      { emoji: '👣', label: 'Toes', phrase: 'Toes', wordType: 'noun', id: 731 },
      { emoji: '👤', label: 'Back', phrase: 'Back', wordType: 'noun', id: 732 },
      { emoji: '❤️', label: 'Heart', phrase: 'Heart', wordType: 'noun', id: 733 },
      { emoji: '🧠', label: 'Brain', phrase: 'Brain', wordType: 'noun', id: 734 },
      { emoji: '💨', label: 'Lungs', phrase: 'Lungs', wordType: 'noun', id: 735 },
      { emoji: '💈', label: 'Hair', phrase: 'Hair', wordType: 'noun', id: 736 },
      { emoji: '🦴', label: 'Bones', phrase: 'Bones', wordType: 'noun', id: 737 },
      { emoji: '🩸', label: 'Blood', phrase: 'Blood', wordType: 'noun', id: 738 },
      { emoji: '😶', label: 'Chin', phrase: 'Chin', wordType: 'noun', id: 739 },
      { emoji: '🧑', label: 'Neck', phrase: 'Neck', wordType: 'noun', id: 740 },
      { emoji: '💪', label: 'Elbow', phrase: 'Elbow', wordType: 'noun', id: 741 },
      { emoji: '🦵', label: 'Knee', phrase: 'Knee', wordType: 'noun', id: 742 },
      { emoji: '🩳', label: 'Penis', phrase: 'Penis', wordType: 'noun', id: 743 },
      { emoji: '🩳', label: 'Vagina', phrase: 'Vagina', wordType: 'noun', id: 744 },
      { emoji: '💧', label: 'bottom', phrase: 'bottom', wordType: 'noun', arasaacId: -1, id: 745 },
      { emoji: '💔', label: 'Bottom Hurts', phrase: 'My bottom hurts', wordType: 'descriptor', id: 746 },
      { emoji: '🔒', label: 'Private Parts', phrase: 'Private parts', wordType: 'noun', id: 747 },
      { emoji: '😫', label: 'My Private Parts Hurt', phrase: 'My private parts hurt', wordType: 'descriptor', id: 748 },
    ],
  },

  // ═══ HEALTH (27 items) ═══
  {
    id: 'body_health', name: 'Health', emoji: '🏥', parentId: 'body',
    items: [
      { emoji: '🤒', label: 'Fever', phrase: 'I have a fever', wordType: 'noun', id: 749 },
      { emoji: '🤒', label: 'Cold', phrase: 'I have a cold', wordType: 'noun', id: 750 },
      { emoji: '🤮', label: 'Throw Up', phrase: 'I think I will throw up', wordType: 'verb', id: 751 },
      { emoji: '🤕', label: 'Headache', phrase: 'I have a headache', wordType: 'noun', id: 752 },
      { emoji: '🤢', label: 'Stomach Ache', phrase: 'My stomach hurts', wordType: 'noun', id: 753 },
      { emoji: '😵‍💫', label: 'Dizzy', phrase: 'I feel dizzy', wordType: 'descriptor', id: 754 },
      { emoji: '😣', label: 'Hard To Breathe', phrase: 'It is hard to breathe', wordType: 'descriptor', id: 755 },
      { emoji: '🩹', label: 'Band-Aid', phrase: 'I need a band-aid', wordType: 'noun', id: 756 },
      { emoji: '💊', label: 'Medicine', phrase: 'I need my medicine', wordType: 'noun', id: 757 },
      { emoji: '🩺', label: 'Doctor', phrase: 'I need the doctor', wordType: 'noun', id: 758 },
      { emoji: '🩺', label: 'Check Up', phrase: 'I have a check up', wordType: 'noun', id: 759 },
      { emoji: '💉', label: 'Shot', phrase: 'I am scared of the shot', wordType: 'noun', id: 760 },
      { emoji: '🤕', label: 'Hurt', phrase: 'I am hurt', wordType: 'descriptor', id: 761 },
      { emoji: '💢', label: 'Bone Hurts', phrase: 'My bone hurts', wordType: 'noun', id: 762 },
      { emoji: '🤧', label: 'Sneeze', phrase: 'I need to sneeze', wordType: 'verb', id: 763 },
      { emoji: '😮‍💨', label: 'Cough', phrase: 'I have a cough', wordType: 'noun', id: 764 },
      { emoji: '🩸', label: 'Bleeding', phrase: 'I am bleeding', wordType: 'descriptor', id: 765 },
      { emoji: '😩', label: 'Tired', phrase: 'I am tired', wordType: 'descriptor', id: 766 },
      { emoji: '🌡️', label: 'Too Hot', phrase: 'I am too hot', wordType: 'descriptor', id: 767 },
      { emoji: '🥶', label: 'Too Cold', phrase: 'I am too cold', wordType: 'descriptor', id: 768 },
      { emoji: '🤤', label: 'Hungry', phrase: 'I am hungry', wordType: 'descriptor', id: 769 },
      { emoji: '💧', label: 'Thirsty', phrase: 'I am thirsty', wordType: 'descriptor', id: 770 },
      { emoji: '🦷', label: 'Toothache', phrase: 'My tooth hurts', wordType: 'noun', id: 771 },
      { emoji: '👂', label: 'Ear Ache', phrase: 'My ear hurts', wordType: 'noun', id: 772 },
      { emoji: '👀', label: 'Eyes Hurt', phrase: 'My eyes hurt', wordType: 'noun', id: 773 },
      { emoji: '😣', label: 'Sore Throat', phrase: 'My throat hurts', wordType: 'noun', id: 774 },
      { emoji: '🤧', label: 'Runny Nose', phrase: 'My nose is running', wordType: 'noun', id: 775 },
      { emoji: '🤕', label: 'Headache', phrase: 'I have a headache', wordType: 'noun', id: 776 },
      { emoji: '👂', label: 'Earache', phrase: 'My ear hurts', wordType: 'noun', id: 777 },
      { emoji: '🦷', label: 'Toothache', phrase: 'My tooth hurts', wordType: 'noun', id: 778 },
      { emoji: '🔴', label: 'Rash', phrase: 'I have a rash', wordType: 'noun', id: 779 },
      { emoji: '😣', label: 'Itch', phrase: 'It itches', wordType: 'noun', id: 780 },
      { emoji: '🤢', label: 'Nauseous', phrase: 'I feel nauseous', wordType: 'noun', id: 781 },
    ],
  },

  // ═══ SCHOOL (with academic & supplies sub-boards) ═══
  {
    id: 'school', name: 'School', emoji: '🏫', parentId: 'home',
    items: [
      { emoji: '📚', label: 'Academic', category: 'school_academic', id: 782 },
      { emoji: '✏️', label: 'Supplies', category: 'school_supplies', id: 783 },
      { emoji: '🤚', label: 'Raise Hand', phrase: 'I have a question', wordType: 'verb', id: 784 },
      { emoji: '🚻', label: 'Bathroom', phrase: 'Bathroom break please', wordType: 'noun', id: 785 },
      { emoji: '🍱', label: 'Lunch', phrase: 'Lunchtime', wordType: 'noun', id: 786 },
      { emoji: '🏠', label: 'Go Home', phrase: 'I want to go home', wordType: 'verb', id: 787 },
      { emoji: '😕', label: 'Do Not Understand', phrase: 'I do not understand', wordType: 'social', id: 788 },
      { emoji: '🪑', label: 'Sit Down', phrase: 'Sit down', wordType: 'verb', id: 789 },
      { emoji: '📥', label: 'Put Away', phrase: 'Put it away', wordType: 'verb', id: 790 },
      { emoji: '👥', label: 'Partner', phrase: 'Work with a partner', wordType: 'noun', id: 791 },
      { emoji: '⏸️', label: 'Break', phrase: 'I need a break', wordType: 'social', id: 792 },
      { emoji: '🚶', label: 'Line Up', phrase: 'Time to line up', wordType: 'verb', id: 793 },
      { emoji: '🤫', label: 'Be Quiet', phrase: 'Be quiet please', wordType: 'verb', id: 794 },
      { emoji: '🧹', label: 'Clean Up', phrase: 'Time to clean up', wordType: 'verb', id: 795 },
      { emoji: '⭕', label: 'Circle Time', phrase: 'Circle time', wordType: 'noun', id: 796 },
      { emoji: '🧘', label: 'Sensory Break', phrase: 'I need a sensory break', wordType: 'noun', id: 797 },
      { emoji: '😌', label: 'Calm Corner', phrase: 'I need the calm corner', wordType: 'noun', id: 798 },
      { emoji: '➡️', label: 'First Then', phrase: 'First, then', wordType: 'social', id: 799 },
      { emoji: '⭐', label: 'Token Board', phrase: 'Token board', wordType: 'noun', id: 800 },
      { emoji: '📋', label: 'Visual Schedule', phrase: 'Visual schedule', wordType: 'noun', id: 801 },
      { emoji: '📋', label: 'Choice Board', phrase: 'Choice board', wordType: 'noun', id: 802 },
    ],
  },

  // ═══ SCHOOL ACADEMIC (16 items) ═══
  {
    id: 'school_academic', name: 'Academic', emoji: '📚', parentId: 'school',
    items: [
      { emoji: '📖', label: 'Reading', phrase: 'Time to read', wordType: 'noun', id: 803 },
      { emoji: '➕', label: 'Math', phrase: 'Do math', wordType: 'noun', id: 804 },
      { emoji: '🖊️', label: 'Writing', phrase: 'Write', wordType: 'noun', id: 805 },
      { emoji: '🎨', label: 'Art', phrase: 'Art class', wordType: 'noun', id: 806 },
      { emoji: '🎵', label: 'Music Class', phrase: 'Music class', wordType: 'noun', id: 807 },
      { emoji: '🏃', label: 'Gym', phrase: 'Gym class', wordType: 'noun', id: 808 },
      { emoji: '🔬', label: 'Science', phrase: 'Science class', wordType: 'noun', id: 809 },
      { emoji: '🌎', label: 'Social Studies', phrase: 'Social studies', wordType: 'noun', id: 810 },
      { emoji: '🔢', label: 'Numbers', phrase: 'Count the numbers', wordType: 'noun', id: 811 },
      { emoji: '🗓️', label: 'Calendar', phrase: 'Calendar time', wordType: 'noun', id: 812 },
      { emoji: '🖥️', label: 'Computer', phrase: 'Computer time', wordType: 'noun', id: 813 },
      { emoji: '🧪', label: 'Experiment', phrase: 'Do an experiment', wordType: 'noun', id: 814 },
      { emoji: '💬', label: 'Speech', phrase: 'Speech class', wordType: 'noun', id: 815 },
      { emoji: '📝', label: 'Test', phrase: 'I have a test', wordType: 'noun', id: 816 },
      { emoji: '📋', label: 'Homework', phrase: 'Do my homework', wordType: 'noun', id: 817 },
      { emoji: '👥', label: 'Assembly', phrase: 'Go to assembly', wordType: 'noun', id: 818 },
    ],
  },

  // ═══ SCHOOL SUPPLIES (14 items) ═══
  {
    id: 'school_supplies', name: 'Supplies', emoji: '✏️', parentId: 'school',
    items: [
      { emoji: '✏️', label: 'Pencil', phrase: 'I need a pencil', wordType: 'noun', id: 819 },
      { emoji: '🖊️', label: 'Pen', phrase: 'I need a pen', wordType: 'noun', id: 820 },
      { emoji: '📐', label: 'Ruler', phrase: 'I need a ruler', wordType: 'noun', id: 821 },
      { emoji: '✂️', label: 'Scissors', phrase: 'I need scissors', wordType: 'noun', id: 822 },
      { emoji: '📒', label: 'Notebook', phrase: 'I need my notebook', wordType: 'noun', id: 823 },
      { emoji: '🎒', label: 'Backpack', phrase: 'Get my backpack', wordType: 'noun', id: 824 },
      { emoji: '📚', label: 'Book', phrase: 'I need my book', wordType: 'noun', id: 825 },
      { emoji: '🖍️', label: 'Crayons', phrase: 'I need crayons', wordType: 'noun', id: 826 },
      { emoji: '🖌️', label: 'Paint Brush', phrase: 'I need a paint brush', wordType: 'noun', id: 827 },
      { emoji: '📎', label: 'Paper Clip', phrase: 'I need a paper clip', wordType: 'noun', id: 828 },
      { emoji: '📄', label: 'Paper', phrase: 'I need paper', wordType: 'noun', id: 829 },
      { emoji: '🗂️', label: 'Folder', phrase: 'I need my folder', wordType: 'noun', id: 830 },
      { emoji: '🧴', label: 'Glue', phrase: 'I need glue', wordType: 'noun', id: 831 },
      { emoji: '📝', label: 'Eraser', phrase: 'I need an eraser', wordType: 'noun', id: 832 },
    ],
  },

  // ═══ BEDTIME (copied from prototype) ═══
  {
    id: 'bedtime', name: 'Bedtime', emoji: '🌙', parentId: 'home',
    items: [
      { emoji: '😴', label: 'Sleepy', phrase: 'I am sleepy', wordType: 'descriptor', id: 833 },
      { emoji: '😁', label: 'Brush Teeth', phrase: 'Brush teeth', wordType: 'verb', arasaacId: 2694, id: 834 },
      { emoji: '🛁', label: 'Bath', phrase: 'Bath time', wordType: 'noun', arasaacId: 2272, id: 835 },
      { emoji: '📖', label: 'Story', phrase: 'Read me a story', wordType: 'noun', id: 836 },
      { emoji: '🌃', label: 'Goodnight', phrase: 'Goodnight', wordType: 'social', id: 837 },
      { emoji: '🤗', label: 'Hug', phrase: 'I want a hug', wordType: 'social', id: 838 },
      { emoji: '🌑', label: 'Light Off', phrase: 'Turn off the light', wordType: 'verb', id: 839 },
      { emoji: '🕯️', label: 'Night Light', phrase: 'I want the night light', wordType: 'noun', id: 840 },
      { emoji: '😟', label: 'Scared', phrase: 'I am scared', wordType: 'descriptor', id: 841 },
      { emoji: '🥤', label: 'Water', phrase: 'I want water', wordType: 'noun', id: 842 },
      { emoji: '🧸', label: 'Stuffed Animal', phrase: 'I want my stuffed animal', wordType: 'noun', id: 843 },
      { emoji: '🎶', label: 'Music', phrase: 'Play music', wordType: 'noun', id: 844 },
      { emoji: '🛏️', label: 'Bed', phrase: 'Go to bed', wordType: 'noun', id: 845 },
      { emoji: '👕', label: 'Pajamas', phrase: 'Put on pajamas', wordType: 'noun', id: 846 },
      { emoji: '🛏️', label: 'Blanket', phrase: 'I want my blanket', wordType: 'noun', id: 847 },
      { emoji: '🚪', label: 'Door Open', phrase: 'Leave the door open', wordType: 'verb', id: 848 },
    ],
  },

  // ═══ ANIMALS (with pets sub-board) ═══
  {
    id: 'animals', name: 'Animals', emoji: '🐾', parentId: 'home',
    items: [
      { emoji: '🐾', label: 'Pets', category: 'pets', id: 849 },
      { emoji: '🐕', label: 'Dog', phrase: 'Dog', wordType: 'noun', id: 850 },
      { emoji: '🐱', label: 'Cat', phrase: 'Cat', wordType: 'noun', id: 851 },
      { emoji: '🐟', label: 'Fish', phrase: 'Fish', wordType: 'noun', id: 852 },
      { emoji: '🐦', label: 'Bird', phrase: 'Bird', wordType: 'noun', id: 853 },
      { emoji: '🐰', label: 'Bunny', phrase: 'Bunny', wordType: 'noun', id: 854 },
      { emoji: '🐹', label: 'Hamster', phrase: 'Hamster', wordType: 'noun', id: 855 },
      { emoji: '🐴', label: 'Horse', phrase: 'Horse', wordType: 'noun', id: 856 },
      { emoji: '🐄', label: 'Cow', phrase: 'Cow', wordType: 'noun', id: 857 },
      { emoji: '🐷', label: 'Pig', phrase: 'Pig', wordType: 'noun', id: 858 },
      { emoji: '🐑', label: 'Sheep', phrase: 'Sheep', wordType: 'noun', id: 859 },
      { emoji: '🐔', label: 'Chicken', phrase: 'Chicken', wordType: 'noun', id: 860 },
      { emoji: '🦁', label: 'Lion', phrase: 'Lion', wordType: 'noun', id: 861 },
      { emoji: '🐘', label: 'Elephant', phrase: 'Elephant', wordType: 'noun', id: 862 },
      { emoji: '🦒', label: 'Giraffe', phrase: 'Giraffe', wordType: 'noun', id: 863 },
      { emoji: '🐻', label: 'Bear', phrase: 'Bear', wordType: 'noun', id: 864 },
      { emoji: '🐒', label: 'Monkey', phrase: 'Monkey', wordType: 'noun', id: 865 },
      { emoji: '🐍', label: 'Snake', phrase: 'Snake', wordType: 'noun', id: 866 },
      { emoji: '🐢', label: 'Turtle', phrase: 'Turtle', wordType: 'noun', id: 867 },
      { emoji: '🦋', label: 'Butterfly', phrase: 'Butterfly', wordType: 'noun', id: 868 },
      { emoji: '🐸', label: 'Frog', phrase: 'Frog', wordType: 'noun', id: 869 },
      { emoji: '🐬', label: 'Dolphin', phrase: 'Dolphin', wordType: 'noun', id: 870 },
      { emoji: '🦈', label: 'Shark', phrase: 'Shark', wordType: 'noun', id: 871 },
      { emoji: '🦆', label: 'Duck', phrase: 'Duck', wordType: 'noun', id: 872 },
      { emoji: '🦜', label: 'Parrot', phrase: 'Parrot', wordType: 'noun', id: 873 },
      { emoji: '🐧', label: 'Penguin', phrase: 'Penguin', wordType: 'noun', id: 874 },
      { emoji: '🦊', label: 'Fox', phrase: 'Fox', wordType: 'noun', id: 875 },
      { emoji: '🐼', label: 'Panda', phrase: 'Panda', wordType: 'noun', id: 876 },
      { emoji: '🦄', label: 'Unicorn', phrase: 'Unicorn', wordType: 'noun', id: 877 },
      { emoji: '🐝', label: 'Bee', phrase: 'Bee', wordType: 'noun', id: 878 },
      { emoji: '🐞', label: 'Ladybug', phrase: 'Ladybug', wordType: 'noun', id: 879 },
      { emoji: '🐯', label: 'Tiger', phrase: 'Tiger', wordType: 'noun', id: 880 },
      { emoji: '🐪', label: 'Camel', phrase: 'Camel', wordType: 'noun', id: 881 },
      { emoji: '🦘', label: 'Kangaroo', phrase: 'Kangaroo', wordType: 'noun', id: 882 },
      { emoji: '🐊', label: 'Crocodile', phrase: 'Crocodile', wordType: 'noun', id: 883 },
      { emoji: '🦩', label: 'Flamingo', phrase: 'Flamingo', wordType: 'noun', id: 884 },
      { emoji: '🦚', label: 'Peacock', phrase: 'Peacock', wordType: 'noun', id: 885 },
      { emoji: '🐙', label: 'Octopus', phrase: 'Octopus', wordType: 'noun', id: 886 },
      { emoji: '🐳', label: 'Whale', phrase: 'Whale', wordType: 'noun', id: 887 },
      { emoji: '🦌', label: 'Deer', phrase: 'Deer', wordType: 'noun', id: 888 },
      { emoji: '🐺', label: 'Wolf', phrase: 'Wolf', wordType: 'noun', id: 889 },
      { emoji: '🦉', label: 'Owl', phrase: 'Owl', wordType: 'noun', id: 890 },
    ],
  },

  // ═══ PETS (15 items) ═══
  {
    id: 'pets', name: 'Pets', emoji: '🐾', parentId: 'animals',
    items: [
      { emoji: '🐕', label: 'Dog', phrase: 'My dog', wordType: 'noun', id: 891 },
      { emoji: '🐱', label: 'Cat', phrase: 'My cat', wordType: 'noun', id: 892 },
      { emoji: '🐟', label: 'Fish', phrase: 'My fish', wordType: 'noun', id: 893 },
      { emoji: '🐦', label: 'Bird', phrase: 'My bird', wordType: 'noun', id: 894 },
      { emoji: '🐹', label: 'Hamster', phrase: 'My hamster', wordType: 'noun', id: 895 },
      { emoji: '🐰', label: 'Bunny', phrase: 'My bunny', wordType: 'noun', id: 896 },
      { emoji: '🐢', label: 'Turtle', phrase: 'My turtle', wordType: 'noun', id: 897 },
      { emoji: '🦎', label: 'Lizard', phrase: 'My lizard', wordType: 'noun', id: 898 },
      { emoji: '🐍', label: 'Snake', phrase: 'My snake', wordType: 'noun', id: 899 },
      { emoji: '🦜', label: 'Parrot', phrase: 'My parrot', wordType: 'noun', id: 900 },
      { emoji: '🐕‍🦺', label: 'Service Dog', phrase: 'Service dog', wordType: 'noun', id: 901 },
      { emoji: '🥣', label: 'Feed Pet', phrase: 'Feed my pet', wordType: 'verb', id: 902 },
      { emoji: '💧', label: 'Water Pet', phrase: 'Give water to my pet', wordType: 'verb', id: 903 },
      { emoji: '🦮', label: 'Walk Dog', phrase: 'Walk the dog', wordType: 'verb', id: 904 },
      { emoji: '🐾', label: 'Pet', phrase: 'Pet my animal', wordType: 'verb', id: 905 },
    ],
  },

  // ═══ PLACES (with sub-boards) ═══
  {
    id: 'places', name: 'Places', emoji: '🌍', parentId: 'home',
    items: [
      { emoji: '🏠', label: 'Home Places', category: 'places_home', id: 906 },
      { emoji: '🏫', label: 'School Places', category: 'places_school', id: 907 },
      { emoji: '🏘️', label: 'Community Places', category: 'places_community', id: 908 },
      { emoji: '🛐', label: 'Worship', category: 'places_worship', id: 909 },
      { emoji: '🏥', label: 'Hospital', phrase: 'Hospital', wordType: 'noun', id: 910 },
      { emoji: '🏪', label: 'Store', phrase: 'Go to the store', wordType: 'noun', id: 911 },
      { emoji: '🌳', label: 'Park', phrase: 'Go to the park', wordType: 'noun', id: 912 },
      { emoji: '📚', label: 'Library', phrase: 'Go to the library', wordType: 'noun', id: 913 },
      { emoji: '🏪', label: 'Restaurant', phrase: 'Go to a restaurant', wordType: 'noun', id: 914 },
      { emoji: '🏖️', label: 'Beach', phrase: 'Go to the beach', wordType: 'noun', id: 915 },
      { emoji: '🏊', label: 'Pool', phrase: 'Go to the pool', wordType: 'noun', id: 916 },
      { emoji: '🎡', label: 'Amusement Park', phrase: 'Go to the amusement park', wordType: 'noun', id: 917 },
      { emoji: '🐻', label: 'Zoo', phrase: 'Go to the zoo', wordType: 'noun', id: 918 },
      { emoji: '🏬', label: 'Grocery Store', phrase: 'Go to the grocery store', wordType: 'noun', id: 919 },
      { emoji: '🍕', label: 'Pizza Place', phrase: 'Go to the pizza place', wordType: 'noun', id: 920 },
    ],
  },

  // ═══ PLACES: HOME (10 items) ═══
  {
    id: 'places_home', name: 'Home Places', emoji: '🏠', parentId: 'places',
    items: [
      { emoji: '🛏️', label: 'Bedroom', phrase: 'My bedroom', wordType: 'noun', id: 921 },
      { emoji: '🛋️', label: 'Living Room', phrase: 'Living room', wordType: 'noun', id: 922 },
      { emoji: '🍽️', label: 'Kitchen', phrase: 'Kitchen', wordType: 'noun', id: 923 },
      { emoji: '🚿', label: 'Bathroom', phrase: 'Bathroom', wordType: 'noun', id: 924 },
      { emoji: '🚪', label: 'Front Door', phrase: 'Front door', wordType: 'noun', id: 925 },
      { emoji: '🏡', label: 'Backyard', phrase: 'Backyard', wordType: 'noun', id: 926 },
      { emoji: '🏠', label: 'Garage', phrase: 'Garage', wordType: 'noun', id: 927 },
      { emoji: '⬇️', label: 'Basement', phrase: 'Basement', wordType: 'noun', id: 928 },
      { emoji: '🪑', label: 'Dining Room', phrase: 'Dining room', wordType: 'noun', id: 929 },
      { emoji: '🧺', label: 'Laundry Room', phrase: 'Laundry room', wordType: 'noun', id: 930 },
    ],
  },

  // ═══ PLACES: SCHOOL (14 items) ═══
  {
    id: 'places_school', name: 'School Places', emoji: '🏫', parentId: 'places',
    items: [
      { emoji: '📚', label: 'Classroom', phrase: 'Classroom', wordType: 'noun', id: 931 },
      { emoji: '🍱', label: 'Cafeteria', phrase: 'Cafeteria', wordType: 'noun', id: 932 },
      { emoji: '🏃', label: 'Gym', phrase: 'Gym', wordType: 'noun', id: 933 },
      { emoji: '📖', label: 'Library', phrase: 'Library', wordType: 'noun', id: 934 },
      { emoji: '🛝', label: 'Playground', phrase: 'Playground', wordType: 'noun', id: 935 },
      { emoji: '🚻', label: 'Bathroom', phrase: 'Bathroom', wordType: 'noun', id: 936 },
      { emoji: '🏫', label: 'Office', phrase: 'Office', wordType: 'noun', id: 937 },
      { emoji: '🎵', label: 'Music Room', phrase: 'Music room', wordType: 'noun', id: 938 },
      { emoji: '🎨', label: 'Art Room', phrase: 'Art room', wordType: 'noun', id: 939 },
      { emoji: '🔬', label: 'Science Lab', phrase: 'Science lab', wordType: 'noun', id: 940 },
      { emoji: '🚌', label: 'Bus Stop', phrase: 'Bus stop', wordType: 'noun', id: 941 },
      { emoji: '🏥', label: 'Nurse Office', phrase: 'Nurse office', wordType: 'noun', id: 942 },
      { emoji: '🏃', label: 'Track', phrase: 'Track', wordType: 'noun', id: 943 },
    ],
  },

  // ═══ PLACES: COMMUNITY (20 items) ═══
  {
    id: 'places_community', name: 'Community Places', emoji: '🏘️', parentId: 'places',
    items: [
      { emoji: '🏪', label: 'Store', phrase: 'Go to the store', wordType: 'noun', id: 944 },
      { emoji: '🛒', label: 'Grocery Store', phrase: 'Go to the grocery store', wordType: 'noun', id: 945 },
      { emoji: '🏪', label: 'Restaurant', phrase: 'Go to a restaurant', wordType: 'noun', id: 946 },
      { emoji: '📚', label: 'Library', phrase: 'Go to the library', wordType: 'noun', id: 947 },
      { emoji: '🌳', label: 'Park', phrase: 'Go to the park', wordType: 'noun', id: 948 },
      { emoji: '🏥', label: 'Hospital', phrase: 'Go to the hospital', wordType: 'noun', id: 949 },
      { emoji: '🏦', label: 'Bank', phrase: 'Go to the bank', wordType: 'noun', id: 950 },
      { emoji: '💈', label: 'Barber', phrase: 'Go to the barber', wordType: 'noun', id: 951 },
      { emoji: '🦷', label: 'Dentist', phrase: 'Go to the dentist', wordType: 'noun', id: 952 },
      { emoji: '🏋️', label: 'Gym', phrase: 'Go to the gym', wordType: 'noun', id: 953 },
      { emoji: '🎬', label: 'Movie Theater', phrase: 'Go to the movies', wordType: 'noun', id: 954 },
      { emoji: '🏊', label: 'Pool', phrase: 'Go to the pool', wordType: 'noun', id: 955 },
      { emoji: '🎪', label: 'Circus', phrase: 'Go to the circus', wordType: 'noun', id: 956 },
      { emoji: '🏟️', label: 'Stadium', phrase: 'Go to the stadium', wordType: 'noun', id: 957 },
      { emoji: '🦁', label: 'Zoo', phrase: 'Go to the zoo', wordType: 'noun', id: 958 },
      { emoji: '🚒', label: 'Fire Station', phrase: 'Fire station', wordType: 'noun', id: 959 },
      { emoji: '🏛️', label: 'Police Station', phrase: 'Police station', wordType: 'noun', id: 960 },
      { emoji: '🏤', label: 'Post Office', phrase: 'Post office', wordType: 'noun', id: 961 },
      { emoji: '⛽', label: 'Gas Station', phrase: 'Gas station', wordType: 'noun', id: 962 },
    ],
  },

  // ═══ PLACES: WORSHIP (6 items) ═══
  {
    id: 'places_worship', name: 'Worship', emoji: '🛐', parentId: 'places',
    items: [
      { emoji: '⛪', label: 'Church', phrase: 'Go to church', wordType: 'noun', id: 963 },
      { emoji: '🕌', label: 'Mosque', phrase: 'Go to the mosque', wordType: 'noun', id: 964 },
      { emoji: '🕍', label: 'Synagogue', phrase: 'Go to the synagogue', wordType: 'noun', id: 965 },
      { emoji: '🛕', label: 'Temple', phrase: 'Go to the temple', wordType: 'noun', id: 966 },
      { emoji: '🛐', label: 'Place of Worship', phrase: 'Go to worship', wordType: 'noun', id: 967 },
      { emoji: '🕌', label: 'Gurdwara', phrase: 'I want to go to the gurdwara', wordType: 'noun', id: 968 },
    ],
  },

  // ═══ CLOTHING (24 items + 7 appearance) ═══
  {
    id: 'clothing', name: 'Clothing', emoji: '👕', parentId: 'home',
    items: [
      { emoji: '👕', label: 'Shirt', phrase: 'Shirt', wordType: 'noun', id: 969 },
      { emoji: '👖', label: 'Pants', phrase: 'Pants', wordType: 'noun', id: 970 },
      { emoji: '👗', label: 'Dress', phrase: 'Dress', wordType: 'noun', id: 971 },
      { emoji: '🧥', label: 'Jacket', phrase: 'Jacket', wordType: 'noun', id: 972 },
      { emoji: '🧦', label: 'Socks', phrase: 'Socks', wordType: 'noun', id: 973 },
      { emoji: '👟', label: 'Shoes', phrase: 'Shoes', wordType: 'noun', id: 974 },
      { emoji: '🧢', label: 'Hat', phrase: 'Hat', wordType: 'noun', id: 975 },
      { emoji: '🧤', label: 'Gloves', phrase: 'Gloves', wordType: 'noun', id: 976 },
      { emoji: '🩳', label: 'Shorts', phrase: 'Shorts', wordType: 'noun', id: 977 },
      { emoji: '👙', label: 'Swimsuit', phrase: 'Swimsuit', wordType: 'noun', id: 978 },
      { emoji: '🧣', label: 'Scarf', phrase: 'Scarf', wordType: 'noun', id: 979 },
      { emoji: '🥿', label: 'Sandals', phrase: 'Sandals', wordType: 'noun', id: 980 },
      { emoji: '👢', label: 'Boots', phrase: 'Boots', wordType: 'noun', id: 981 },
      { emoji: '🩱', label: 'Underwear', phrase: 'Underwear', wordType: 'noun', id: 982 },
      { emoji: '👔', label: 'Tie', phrase: 'Tie', wordType: 'noun', id: 983 },
      { emoji: '🎽', label: 'Tank Top', phrase: 'Tank top', wordType: 'noun', id: 984 },
      { emoji: '👘', label: 'Robe', phrase: 'Robe', wordType: 'noun', id: 985 },
      { emoji: '👡', label: 'Flip Flops', phrase: 'Flip flops', wordType: 'noun', id: 986 },
      { emoji: '🧥', label: 'Coat', phrase: 'Coat', wordType: 'noun', id: 987 },
      { emoji: '👕', label: 'Pajamas', phrase: 'Pajamas', wordType: 'noun', id: 988 },
      { emoji: '🦺', label: 'Vest', phrase: 'Vest', wordType: 'noun', id: 989 },
      { emoji: '🥻', label: 'Sari', phrase: 'Sari', wordType: 'noun', id: 990 },
      { emoji: '🧕', label: 'Hijab', phrase: 'Hijab', wordType: 'noun', id: 991 },
      { emoji: '👑', label: 'Crown', phrase: 'Crown', wordType: 'noun', id: 992 },
      // Appearance
      { emoji: '👓', label: 'Glasses', phrase: 'My glasses', wordType: 'noun', id: 993 },
      { emoji: '⌚', label: 'Watch', phrase: 'My watch', wordType: 'noun', id: 994 },
      { emoji: '💍', label: 'Ring', phrase: 'Ring', wordType: 'noun', id: 995 },
      { emoji: '📿', label: 'Necklace', phrase: 'Necklace', wordType: 'noun', id: 996 },
      { emoji: '👜', label: 'Purse', phrase: 'Purse', wordType: 'noun', id: 997 },
    ],
  },

  // ═══ COLORS & SHAPES (new subcategory for core descriptors) ═══
  {
    id: 'colors', name: 'Colors & Shapes', emoji: '🌈', parentId: null,
    items: [
      { emoji: '🔴', label: 'Red', phrase: 'Red', wordType: 'descriptor', id: 998 },
      { emoji: '🟠', label: 'Orange', phrase: 'Orange', wordType: 'descriptor', id: 999 },
      { emoji: '🟡', label: 'Yellow', phrase: 'Yellow', wordType: 'descriptor', id: 1000 },
      { emoji: '🟢', label: 'Green', phrase: 'Green', wordType: 'descriptor', id: 1001 },
      { emoji: '🔵', label: 'Blue', phrase: 'Blue', wordType: 'descriptor', id: 1002 },
      { emoji: '🟣', label: 'Purple', phrase: 'Purple', wordType: 'descriptor', id: 1003 },
      { emoji: '💗', label: 'Pink', phrase: 'Pink', wordType: 'descriptor', id: 1004 },
      { emoji: '🟤', label: 'Brown', phrase: 'Brown', wordType: 'descriptor', id: 1005 },
      { emoji: '⚫', label: 'Black', phrase: 'Black', wordType: 'descriptor', id: 1006 },
      { emoji: '⚪', label: 'White', phrase: 'White', wordType: 'descriptor', id: 1007 },
      { emoji: '🔶', label: 'Diamond', phrase: 'Diamond shape', wordType: 'noun', id: 1008 },
      { emoji: '🔷', label: 'Square', phrase: 'Square', wordType: 'noun', id: 1009 },
      { emoji: '🔺', label: 'Triangle', phrase: 'Triangle', wordType: 'noun', id: 1010 },
      { emoji: '⭕', label: 'Circle', phrase: 'Circle', wordType: 'noun', id: 1011 },
      { emoji: '🟫', label: 'Rectangle', phrase: 'Rectangle', wordType: 'noun', id: 1012 },
      { emoji: '⭐', label: 'Star', phrase: 'Star', wordType: 'noun', id: 1013 },
      { emoji: '❤️', label: 'Heart', phrase: 'Heart shape', wordType: 'noun', id: 1014 },
      { emoji: '🌈', label: 'Rainbow', phrase: 'Rainbow', wordType: 'noun', id: 1015 },
    ],
  },

  // ═══ TIME WORDS (new subcategory for core temporal concepts) ═══
  {
    id: 'timewords', name: 'Time Words', emoji: '⏰', parentId: null,
    items: [
      { emoji: '☀️', label: 'Today', phrase: 'Today', wordType: 'descriptor', id: 1016 },
      { emoji: '📅', label: 'Tomorrow', phrase: 'Tomorrow', wordType: 'descriptor', id: 1017 },
      { emoji: '📅', label: 'Yesterday', phrase: 'Yesterday', wordType: 'descriptor', id: 1018 },
      { emoji: '🌅', label: 'Morning', phrase: 'Morning', wordType: 'noun', id: 1019 },
      { emoji: '🌞', label: 'Afternoon', phrase: 'Afternoon', wordType: 'noun', id: 1020 },
      { emoji: '🌙', label: 'Night', phrase: 'Night', wordType: 'noun', id: 1021 },
      { emoji: '⚡', label: 'Now', phrase: 'Now', wordType: 'descriptor', id: 1022 },
      { emoji: '⏳', label: 'Later', phrase: 'Later', wordType: 'descriptor', id: 1023 },
      { emoji: '🔜', label: 'Soon', phrase: 'Soon', wordType: 'descriptor', id: 1024 },
      { emoji: '⏸️', label: 'Wait', phrase: 'Wait', wordType: 'descriptor', id: 1025 },
      { emoji: '✅', label: 'Finished', phrase: 'Finished', wordType: 'descriptor', id: 1026 },
      { emoji: '◀️', label: 'Before', phrase: 'Before', wordType: 'preposition', id: 1027 },
      { emoji: '▶️', label: 'After', phrase: 'After', wordType: 'preposition', id: 1028 },
      { emoji: '🏁', label: 'First', phrase: 'First', wordType: 'descriptor', id: 1029 },
      { emoji: '2️⃣', label: 'Then', phrase: 'Then', wordType: 'descriptor', id: 1030 },
      { emoji: '🏁', label: 'Last', phrase: 'Last', wordType: 'descriptor', id: 1031 },
    ],
  },

  // ═══ DESCRIPTORS / ADJECTIVES (new — expanded word types) ═══
  {
    id: 'descriptors', name: 'Describing Words', emoji: '📝', parentId: null,
    items: [
      { emoji: '🐘', label: 'Big', phrase: 'Big', wordType: 'descriptor', id: 1032 },
      { emoji: '🐭', label: 'Small', phrase: 'Small', wordType: 'descriptor', id: 1033 },
      { emoji: '🌡️', label: 'Hot', phrase: 'Hot', wordType: 'descriptor', id: 1034 },
      { emoji: '🥶', label: 'Cold', phrase: 'Cold', wordType: 'descriptor', id: 1035 },
      { emoji: '⚡', label: 'Fast', phrase: 'Fast', wordType: 'descriptor', id: 1036 },
      { emoji: '🐌', label: 'Slow', phrase: 'Slow', wordType: 'descriptor', id: 1037 },
      { emoji: '💪', label: 'Strong', phrase: 'Strong', wordType: 'descriptor', id: 1038 },
      { emoji: '🐑', label: 'Soft', phrase: 'Soft', wordType: 'descriptor', id: 1039 },
      { emoji: '🧱', label: 'Hard', phrase: 'Hard', wordType: 'descriptor', id: 1040 },
      { emoji: '🧽', label: 'Wet', phrase: 'Wet', wordType: 'descriptor', id: 1041 },
      { emoji: '🏜️', label: 'Dry', phrase: 'Dry', wordType: 'descriptor', id: 1042 },
      { emoji: '✨', label: 'New', phrase: 'New', wordType: 'descriptor', id: 1043 },
      { emoji: '🏚️', label: 'Old', phrase: 'Old', wordType: 'descriptor', id: 1044 },
      { emoji: '😊', label: 'Nice', phrase: 'Nice', wordType: 'descriptor', id: 1045 },
      { emoji: '😠', label: 'Mean', phrase: 'Mean', wordType: 'descriptor', id: 1046 },
      { emoji: '✨', label: 'Clean', phrase: 'Clean', wordType: 'descriptor', id: 1047 },
      { emoji: '💩', label: 'Dirty', phrase: 'Dirty', wordType: 'descriptor', id: 1048 },
      { emoji: '🔊', label: 'Loud', phrase: 'Loud', wordType: 'descriptor', id: 1049 },
      { emoji: '😁', label: 'Funny', phrase: 'Funny', wordType: 'descriptor', id: 1050 },
      { emoji: '😢', label: 'Sad', phrase: 'Sad', wordType: 'descriptor', id: 1051 },
      { emoji: '😨', label: 'Scary', phrase: 'Scary', wordType: 'descriptor', id: 1052 },
      { emoji: '🌸', label: 'Pretty', phrase: 'Pretty', wordType: 'descriptor', id: 1053 },
      { emoji: '👹', label: 'Ugly', phrase: 'Ugly', wordType: 'descriptor', id: 1054 },
    ],
  },

  // ═══ VERBS / ACTION WORDS (new — expanded word types) ═══
  {
    id: 'verbs', name: 'Action Words', emoji: '🏃', parentId: null,
    items: [
      { emoji: '🚶', label: 'Walk', phrase: 'Walk', wordType: 'verb', id: 1055 },
      { emoji: '🏃', label: 'Run', phrase: 'Run', wordType: 'verb', id: 1056 },
      { emoji: '🦘', label: 'Jump', phrase: 'Jump', wordType: 'verb', id: 1057 },
      { emoji: '🕺', label: 'Dance', phrase: 'Dance', wordType: 'verb', id: 1058 },
      { emoji: '🏊', label: 'Swim', phrase: 'Swim', wordType: 'verb', id: 1059 },
      { emoji: '🧗', label: 'Climb', phrase: 'Climb', wordType: 'verb', id: 1060 },
      { emoji: '🤲', label: 'Hold', phrase: 'Hold', wordType: 'verb', id: 1061 },
      { emoji: '⬇️', label: 'Drop', phrase: 'Drop', wordType: 'verb', id: 1062 },
      { emoji: '➡️', label: 'Push', phrase: 'Push', wordType: 'verb', id: 1063 },
      { emoji: '⬅️', label: 'Pull', phrase: 'Pull', wordType: 'verb', id: 1064 },
      { emoji: '🧹', label: 'Clean', phrase: 'Clean', wordType: 'verb', id: 1065 },
      { emoji: '🍳', label: 'Cook', phrase: 'Cook', wordType: 'verb', id: 1066 },
      { emoji: '✂️', label: 'Cut', phrase: 'Cut', wordType: 'verb', id: 1067 },
      { emoji: '📐', label: 'Draw', phrase: 'Draw', wordType: 'verb', id: 1068 },
      { emoji: '✍️', label: 'Write', phrase: 'Write', wordType: 'verb', id: 1069 },
      { emoji: '📖', label: 'Read', phrase: 'Read', wordType: 'verb', id: 1070 },
      { emoji: '💬', label: 'Talk', phrase: 'Talk', wordType: 'verb', id: 1071 },
      { emoji: '👂', label: 'Listen', phrase: 'Listen', wordType: 'verb', id: 1072 },
      { emoji: '👁️', label: 'Look', phrase: 'Look', wordType: 'verb', id: 1073 },
      { emoji: '🛏️', label: 'Sleep', phrase: 'Sleep', wordType: 'verb', id: 1074 },
      { emoji: '🍽️', label: 'Eat', phrase: 'Eat', wordType: 'verb', id: 1075 },
      { emoji: '🥤', label: 'Drink', phrase: 'Drink', wordType: 'verb', id: 1076 },
      { emoji: '💭', label: 'Think', phrase: 'Think', wordType: 'verb', id: 1077 },
      { emoji: '😊', label: 'Smile', phrase: 'Smile', wordType: 'verb', id: 1078 },
    ],
  },

  // ═══ WEATHER (new — useful context category) ═══
  {
    id: 'weather', name: 'Weather', emoji: '🌤️', parentId: null,
    items: [
      { emoji: '☀️', label: 'Sunny', phrase: 'It is sunny', wordType: 'descriptor', id: 1079 },
      { emoji: '🌧️', label: 'Rainy', phrase: 'It is rainy', wordType: 'descriptor', id: 1080 },
      { emoji: '⛅', label: 'Cloudy', phrase: 'It is cloudy', wordType: 'descriptor', id: 1081 },
      { emoji: '❄️', label: 'Snowy', phrase: 'It is snowing', wordType: 'descriptor', id: 1082 },
      { emoji: '💨', label: 'Windy', phrase: 'It is windy', wordType: 'descriptor', id: 1083 },
      { emoji: '⛈️', label: 'Storm', phrase: 'There is a storm', wordType: 'noun', id: 1084 },
      { emoji: '🌈', label: 'Rainbow', phrase: 'I see a rainbow', wordType: 'noun', id: 1085 },
      { emoji: '🌡️', label: 'Hot Outside', phrase: 'It is hot outside', wordType: 'descriptor', id: 1086 },
      { emoji: '🥶', label: 'Cold Outside', phrase: 'It is cold outside', wordType: 'descriptor', id: 1087 },
      { emoji: '🌫️', label: 'Foggy', phrase: 'It is foggy', wordType: 'descriptor', id: 1088 },
    ],
  },

  // ═══ NUMBERS (new — basic math/counting) ═══
  {
    id: 'numbers', name: 'Numbers', emoji: '🔢', parentId: null,
    items: [
      { emoji: '0️⃣', label: 'Zero', phrase: 'Zero', wordType: 'noun', id: 1089 },
      { emoji: '1️⃣', label: 'One', phrase: 'One', wordType: 'noun', id: 1090 },
      { emoji: '2️⃣', label: 'Two', phrase: 'Two', wordType: 'noun', id: 1091 },
      { emoji: '3️⃣', label: 'Three', phrase: 'Three', wordType: 'noun', id: 1092 },
      { emoji: '4️⃣', label: 'Four', phrase: 'Four', wordType: 'noun', id: 1093 },
      { emoji: '5️⃣', label: 'Five', phrase: 'Five', wordType: 'noun', id: 1094 },
      { emoji: '6️⃣', label: 'Six', phrase: 'Six', wordType: 'noun', id: 1095 },
      { emoji: '7️⃣', label: 'Seven', phrase: 'Seven', wordType: 'noun', id: 1096 },
      { emoji: '8️⃣', label: 'Eight', phrase: 'Eight', wordType: 'noun', id: 1097 },
      { emoji: '9️⃣', label: 'Nine', phrase: 'Nine', wordType: 'noun', id: 1098 },
      { emoji: '🔟', label: 'Ten', phrase: 'Ten', wordType: 'noun', id: 1099 },
      { emoji: '💯', label: 'Hundred', phrase: 'One hundred', wordType: 'noun', id: 1100 },
    ],
  },

  // ═══ ROUTINES (new top-level board) ═══
  {
    id: 'routines', name: 'Routines', emoji: '📋', parentId: 'home',
    items: [
      { emoji: '🌅', label: 'Morning', category: 'routines_morning', id: 1101 },
      { emoji: '🌙', label: 'Evening', category: 'routines_evening', id: 1102 },
      { emoji: '🧹', label: 'Chores', category: 'routines_chores', id: 1103 },
      { emoji: '🙏', label: 'Faith', category: 'routines_faith', id: 1104 },
    ],
  },

  // ═══ ROUTINES: MORNING (14 items) ═══
  {
    id: 'routines_morning', name: 'Morning', emoji: '🌅', parentId: 'routines',
    items: [
      { emoji: '🌅', label: 'Wake Up', phrase: 'Time to wake up', wordType: 'verb', id: 1105 },
      { emoji: '😁', label: 'Brush Teeth', phrase: 'Brush my teeth', wordType: 'verb', id: 1106 },
      { emoji: '🧽', label: 'Wash Face', phrase: 'Wash my face', wordType: 'verb', id: 1107 },
      { emoji: '💈', label: 'Brush Hair', phrase: 'Brush my hair', wordType: 'verb', id: 1108 },
      { emoji: '👕', label: 'Get Dressed', phrase: 'Get dressed', wordType: 'verb', id: 1109 },
      { emoji: '🥣', label: 'Eat Breakfast', phrase: 'Eat breakfast', wordType: 'verb', id: 1110 },
      { emoji: '💊', label: 'Take Medicine', phrase: 'Take my medicine', wordType: 'verb', id: 1111 },
      { emoji: '🎒', label: 'Pack Backpack', phrase: 'Pack my backpack', wordType: 'verb', id: 1112 },
      { emoji: '👟', label: 'Put On Shoes', phrase: 'Put on shoes', wordType: 'verb', id: 1113 },
      { emoji: '🧥', label: 'Put On Jacket', phrase: 'Put on jacket', wordType: 'verb', id: 1114 },
      { emoji: '🚌', label: 'Catch Bus', phrase: 'Catch the bus', wordType: 'verb', id: 1115 },
      { emoji: '🚗', label: 'Get In Car', phrase: 'Get in the car', wordType: 'verb', id: 1116 },
      { emoji: '🚪', label: 'Say Goodbye', phrase: 'Goodbye', wordType: 'social', id: 1117 },
      { emoji: '🚻', label: 'Use Bathroom', phrase: 'Use the bathroom', wordType: 'verb', id: 1118 },
    ],
  },

  // ═══ ROUTINES: EVENING (14 items) ═══
  {
    id: 'routines_evening', name: 'Evening', emoji: '🌙', parentId: 'routines',
    items: [
      { emoji: '🏠', label: 'Come Home', phrase: 'Come home', wordType: 'verb', id: 1119 },
      { emoji: '🍽️', label: 'Eat Dinner', phrase: 'Eat dinner', wordType: 'verb', id: 1120 },
      { emoji: '📋', label: 'Do Homework', phrase: 'Do my homework', wordType: 'verb', id: 1121 },
      { emoji: '🛁', label: 'Take Bath', phrase: 'Take a bath', wordType: 'verb', id: 1122 },
      { emoji: '🚿', label: 'Take Shower', phrase: 'Take a shower', wordType: 'verb', id: 1123 },
      { emoji: '👕', label: 'Put On Pajamas', phrase: 'Put on pajamas', wordType: 'verb', id: 1124 },
      { emoji: '😁', label: 'Brush Teeth', phrase: 'Brush my teeth', wordType: 'verb', id: 1125 },
      { emoji: '📖', label: 'Read Story', phrase: 'Read a story', wordType: 'verb', id: 1126 },
      { emoji: '🤗', label: 'Hug Goodnight', phrase: 'Hug goodnight', wordType: 'social', id: 1127 },
      { emoji: '🌑', label: 'Lights Off', phrase: 'Turn off the lights', wordType: 'verb', id: 1128 },
      { emoji: '🛏️', label: 'Go To Bed', phrase: 'Go to bed', wordType: 'verb', id: 1129 },
      { emoji: '🎵', label: 'Listen To Music', phrase: 'Listen to music', wordType: 'verb', id: 1130 },
      { emoji: '🧸', label: 'Get Stuffed Animal', phrase: 'Get my stuffed animal', wordType: 'verb', id: 1131 },
      { emoji: '🌃', label: 'Goodnight', phrase: 'Goodnight', wordType: 'social', id: 1132 },
    ],
  },

  // ═══ ROUTINES: CHORES (12 items) ═══
  {
    id: 'routines_chores', name: 'Chores', emoji: '🧹', parentId: 'routines',
    items: [
      { emoji: '🧹', label: 'Sweep', phrase: 'Sweep the floor', wordType: 'verb', id: 1133 },
      { emoji: '🧽', label: 'Wipe Table', phrase: 'Wipe the table', wordType: 'verb', id: 1134 },
      { emoji: '🧺', label: 'Laundry', phrase: 'Do the laundry', wordType: 'noun', id: 1135 },
      { emoji: '🧼', label: 'Wash Dishes', phrase: 'Wash the dishes', wordType: 'verb', id: 1136 },
      { emoji: '🛏️', label: 'Make Bed', phrase: 'Make my bed', wordType: 'verb', id: 1137 },
      { emoji: '🗑️', label: 'Take Out Trash', phrase: 'Take out the trash', wordType: 'verb', id: 1138 },
      { emoji: '🥣', label: 'Feed Pet', phrase: 'Feed the pet', wordType: 'verb', id: 1139 },
      { emoji: '💧', label: 'Water Plants', phrase: 'Water the plants', wordType: 'verb', id: 1140 },
      { emoji: '🧸', label: 'Pick Up Toys', phrase: 'Pick up my toys', wordType: 'verb', id: 1141 },
      { emoji: '👕', label: 'Fold Clothes', phrase: 'Fold the clothes', wordType: 'verb', id: 1142 },
      { emoji: '🌀', label: 'Vacuum', phrase: 'Vacuum the floor', wordType: 'verb', id: 1143 },
      { emoji: '🧹', label: 'Mop', phrase: 'Mop the floor', wordType: 'verb', id: 1144 },
    ],
  },

  // ═══ ROUTINES: FAITH (12 items) ═══
  {
    id: 'routines_faith', name: 'Faith', emoji: '🙏', parentId: 'routines',
    items: [
      { emoji: '🙏', label: 'Pray', phrase: 'Time to pray', wordType: 'verb', id: 1145 },
      { emoji: '📖', label: 'Read Scripture', phrase: 'Read scripture', wordType: 'verb', id: 1146 },
      { emoji: '🎶', label: 'Sing Hymn', phrase: 'Sing a hymn', wordType: 'verb', id: 1147 },
      { emoji: '🍽️', label: 'Say Grace', phrase: 'Say grace', wordType: 'verb', id: 1148 },
      { emoji: '⛪', label: 'Go To Church', phrase: 'Go to church', wordType: 'verb', id: 1149 },
      { emoji: '🕌', label: 'Go To Mosque', phrase: 'Go to the mosque', wordType: 'verb', id: 1150 },
      { emoji: '🕍', label: 'Go To Synagogue', phrase: 'Go to the synagogue', wordType: 'verb', id: 1151 },
      { emoji: '🛕', label: 'Go To Temple', phrase: 'Go to the temple', wordType: 'verb', id: 1152 },
      { emoji: '🧎', label: 'Kneel', phrase: 'Kneel down', wordType: 'verb', id: 1153 },
      { emoji: '🙏', label: 'Give Thanks', phrase: 'Give thanks', wordType: 'verb', id: 1154 },
      { emoji: '📿', label: 'Rosary', phrase: 'Say the rosary', wordType: 'noun', id: 1155 },
      { emoji: '🕯️', label: 'Light Candle', phrase: 'Light a candle', wordType: 'verb', id: 1156 },
      { emoji: '💧', label: 'Wudu', phrase: 'Time for wudu', wordType: 'noun', id: 1157 },
      { emoji: '🕌', label: 'Salah', phrase: 'Time for salah', wordType: 'noun', id: 1158 },
      { emoji: '🌙', label: 'Fasting', phrase: 'I am fasting', wordType: 'noun', id: 1159 },
      { emoji: '🍽️', label: 'Iftar', phrase: 'Time for iftar', wordType: 'noun', id: 1160 },
      { emoji: '🕯️', label: 'Shabbat', phrase: 'Shabbat', wordType: 'noun', id: 1161 },
      { emoji: '🪔', label: 'Puja', phrase: 'Time for puja', wordType: 'noun', id: 1162 },
      { emoji: '📖', label: 'Quran Reading', phrase: 'Time to read Quran', wordType: 'noun', id: 1163 },
      { emoji: '📖', label: 'Bible Study', phrase: 'Bible study', wordType: 'noun', id: 1164 },
      { emoji: '🧘', label: 'Meditation', phrase: 'Time to meditate', wordType: 'noun', id: 1165 },
    ],
  },

  // ═══ TRANSPORTATION (15 items) ═══
  {
    id: 'transportation', name: 'Transportation', emoji: '🚗', parentId: 'home',
    items: [
      { emoji: '🚗', label: 'Car', phrase: 'Car', wordType: 'noun', id: 1166 },
      { emoji: '🚌', label: 'Bus', phrase: 'Bus', wordType: 'noun', id: 1167 },
      { emoji: '🚲', label: 'Bike', phrase: 'Bike', wordType: 'noun', id: 1168 },
      { emoji: '👣', label: 'Walk', phrase: 'Walk', wordType: 'verb', id: 1169 },
      { emoji: '🚕', label: 'Taxi', phrase: 'Taxi', wordType: 'noun', id: 1170 },
      { emoji: '🚆', label: 'Train', phrase: 'Train', wordType: 'noun', id: 1171 },
      { emoji: '✈️', label: 'Airplane', phrase: 'Airplane', wordType: 'noun', id: 1172 },
      { emoji: '🚢', label: 'Boat', phrase: 'Boat', wordType: 'noun', id: 1173 },
      { emoji: '🛴', label: 'Scooter', phrase: 'Scooter', wordType: 'noun', id: 1174 },
      { emoji: '🛹', label: 'Skateboard', phrase: 'Skateboard', wordType: 'noun', id: 1175 },
      { emoji: '🚐', label: 'Van', phrase: 'Van', wordType: 'noun', id: 1176 },
      { emoji: '🚑', label: 'Ambulance', phrase: 'Ambulance', wordType: 'noun', id: 1177 },
      { emoji: '🚒', label: 'Fire Truck', phrase: 'Fire truck', wordType: 'noun', id: 1178 },
      { emoji: '🏍️', label: 'Motorcycle', phrase: 'Motorcycle', wordType: 'noun', id: 1179 },
      { emoji: '♿', label: 'Wheelchair', phrase: 'Wheelchair', wordType: 'noun', id: 1180 },
      { emoji: '🚇', label: 'Subway', phrase: 'I want to take the subway', wordType: 'noun', id: 1181 },
      { emoji: '🚌', label: 'School Bus', phrase: 'I want the school bus', wordType: 'noun', id: 1182 },
      { emoji: '🚁', label: 'Helicopter', phrase: 'Helicopter', wordType: 'noun', id: 1183 },
      { emoji: '⛴️', label: 'Ferry', phrase: 'I want to take the ferry', wordType: 'noun', id: 1184 },
    ],
  },

  // ═══ TECHNOLOGY (15 items) ═══
  {
    id: 'technology', name: 'Technology', emoji: '📱', parentId: 'home',
    items: [
      { emoji: '📱', label: 'Phone', phrase: 'Phone', wordType: 'noun', id: 1185 },
      { emoji: '💻', label: 'Computer', phrase: 'Computer', wordType: 'noun', id: 1186 },
      { emoji: '📺', label: 'TV', phrase: 'TV', wordType: 'noun', id: 1187 },
      { emoji: '🎮', label: 'Video Game', phrase: 'Video game', wordType: 'noun', id: 1188 },
      { emoji: '🎧', label: 'Headphones', phrase: 'Headphones', wordType: 'noun', id: 1189 },
      { emoji: '📷', label: 'Camera', phrase: 'Camera', wordType: 'noun', id: 1190 },
      { emoji: '🖨️', label: 'Printer', phrase: 'Printer', wordType: 'noun', id: 1191 },
      { emoji: '🔌', label: 'Charger', phrase: 'Charger', wordType: 'noun', id: 1192 },
      { emoji: '📡', label: 'WiFi', phrase: 'WiFi', wordType: 'noun', id: 1193 },
      { emoji: '🔋', label: 'Battery', phrase: 'Battery', wordType: 'noun', id: 1194 },
      { emoji: '🖥️', label: 'Tablet', phrase: 'Tablet', wordType: 'noun', id: 1195 },
      { emoji: '🔊', label: 'Speaker', phrase: 'Speaker', wordType: 'noun', id: 1196 },
      { emoji: '⌨️', label: 'Keyboard', phrase: 'Keyboard', wordType: 'noun', id: 1197 },
      { emoji: '🖱️', label: 'Mouse', phrase: 'Mouse', wordType: 'noun', id: 1198 },
      { emoji: '💡', label: 'Smart Light', phrase: 'Smart light', wordType: 'noun', id: 1199 },
      { emoji: '📹', label: 'Video Call', phrase: 'I want to video call', wordType: 'noun', id: 1200 },
      { emoji: '💬', label: 'Text Message', phrase: 'I want to text', wordType: 'noun', id: 1201 },
      { emoji: '▶️', label: 'YouTube', phrase: 'I want to watch YouTube', wordType: 'noun', id: 1202 },
      { emoji: '🔊', label: 'Smart Speaker', phrase: 'Hey Alexa', wordType: 'noun', id: 1203 },
      { emoji: '📺', label: 'Remote Control', phrase: 'I need the remote', wordType: 'noun', id: 1204 },
    ],
  },

  // ═══ NATURE (17 items) ═══
  {
    id: 'nature', name: 'Nature', emoji: '🌿', parentId: 'home',
    items: [
      { emoji: '🌳', label: 'Tree', phrase: 'Tree', wordType: 'noun', id: 1205 },
      { emoji: '🌻', label: 'Flower', phrase: 'Flower', wordType: 'noun', id: 1206 },
      { emoji: '🌿', label: 'Grass', phrase: 'Grass', wordType: 'noun', id: 1207 },
      { emoji: '⛰️', label: 'Rock', phrase: 'Rock', wordType: 'noun', id: 1208 },
      { emoji: '🌊', label: 'Ocean', phrase: 'Ocean', wordType: 'noun', id: 1209 },
      { emoji: '🏔️', label: 'Mountain', phrase: 'Mountain', wordType: 'noun', id: 1210 },
      { emoji: '🏜️', label: 'Desert', phrase: 'Desert', wordType: 'noun', id: 1211 },
      { emoji: '🌧️', label: 'Rain', phrase: 'Rain', wordType: 'noun', id: 1212 },
      { emoji: '❄️', label: 'Snow', phrase: 'Snow', wordType: 'noun', id: 1213 },
      { emoji: '☀️', label: 'Sun', phrase: 'Sun', wordType: 'noun', id: 1214 },
      { emoji: '🌕', label: 'Moon', phrase: 'Moon', wordType: 'noun', id: 1215 },
      { emoji: '⭐', label: 'Stars', phrase: 'Stars', wordType: 'noun', id: 1216 },
      { emoji: '🌈', label: 'Rainbow', phrase: 'Rainbow', wordType: 'noun', id: 1217 },
      { emoji: '🍂', label: 'Leaves', phrase: 'Leaves', wordType: 'noun', id: 1218 },
      { emoji: '🌄', label: 'Field', phrase: 'Field', wordType: 'noun', id: 1219 },
      { emoji: '💧', label: 'River', phrase: 'River', wordType: 'noun', id: 1220 },
      { emoji: '🌲', label: 'Forest', phrase: 'Forest', wordType: 'noun', id: 1221 },
    ],
  },

  // ═══ MY WORDS / CUSTOM (placeholder board) ═══
  {
    id: 'custom', name: 'My Words', emoji: '⭐', parentId: null,
    items: [],
  },
];

// ── Convert to DB records ──

export function getDefaultBoards(): Board[] {
  return BOARD_DEFS.map((b, i) => ({
    id: b.id,
    name: b.name,
    emoji: b.emoji,
    parentId: b.parentId,
    order: i,
  }));
}

export function getDefaultSymbols(): Symbol[] {
  const symbols: Symbol[] = [];

  for (const board of BOARD_DEFS) {
    board.items.forEach((item, idx) => {
      const sym = {
        id: `default-${item.id}`,
        boardId: board.id,
        emoji: item.emoji,
        label: item.label,
        phrase: item.phrase || item.label,
        color: cardColor(idx),
        order: idx,
        isCategory: !!item.category,
        targetBoardId: item.category,
        wordType: item.wordType,
        arasaacId: item.arasaacId,
      };
      if (item.label === 'BOTTOM') {
        console.log('[getDefaultSymbols] BOTTOM:', sym);
      }
      symbols.push(sym);
    });
  }

  return symbols;
}

// ── Symbol count validation (expansion sprint) ──
// Total symbols across all boards:
// home(25) + quickfires(12) + corewords(50) + repairs(12) + feelings(24) +
// food(14) + drinks(11) + snacks(14) + fruits(14) + vegetables(12) + desserts(12) +
// food_american(25) + food_latin(33) + food_soul(21) + food_eastasian(31) +
// food_southasian(25) + food_middleeast(18) + food_african(14) + food_caribbean(11) + food_european(15) +
// activities(20) + sports(30) + music(12) + outdoor(12) + play_creative(21) + play_cultural(17) +
// social(19) + family(31) + community(20) + questions(12) + social_greetings(12) + social_phrases(37) +
// body(13) + hygiene(12) + medical(12) + body_parts(26) + body_health(27) +
// school(11) + school_academic(16) + school_supplies(14) + bedtime(16) +
// animals(31) + pets(15) +
// places(15) + places_home(10) + places_school(14) + places_community(20) + places_worship(6) +
// clothing(31) +
// colors(18) + timewords(16) + descriptors(24) + verbs(24) + weather(10) + numbers(12) +
// routines(4) + routines_morning(14) + routines_evening(14) + routines_chores(12) + routines_faith(12) +
// transportation(15) + technology(15) + nature(17) + custom(0)
// = 1200+ symbols
