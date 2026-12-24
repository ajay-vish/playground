/* ASK Kids Learning Studio — Modular Question Banks
 * Add or customize your own rounds simply by editing/appending entries below.
 * Every icon goes through resolveRawAssetSpec() and preflight validation so
 * missing or forbidden glyphs (like N=🪺 or X=🎹) are caught before recording.
 */
(function (global) {
  'use strict';

  const ASKKids = (global.ASKKids = global.ASKKids || {});

  // Coloring & Spelling: Fruits word list (reuses ASK Kids fruit concepts with crisp offline icons)
  const FRUITS_BANK = [
    { token: 'APPLE', display: 'Apple', phrase: 'Apple', asset: '🍎', color: '#EF4444' },
    { token: 'BANANA', display: 'Banana', phrase: 'Banana', asset: '🍌', color: '#FACC15' },
    { token: 'MANGO', display: 'Mango', phrase: 'Mango', asset: '🥭', color: '#F97316' },
    { token: 'GRAPES', display: 'Grapes', phrase: 'Grapes', asset: '🍇', color: '#A855F7' },
    { token: 'ORANGE', display: 'Orange', phrase: 'Orange', asset: '🍊', color: '#F97316' },
    { token: 'KIWI', display: 'Kiwi', phrase: 'Kiwi', asset: '🥝', color: '#84CC16' },
    { token: 'PEAR', display: 'Pear', phrase: 'Pear', asset: '🍐', color: '#22C55E' },
    { token: 'PEACH', display: 'Peach', phrase: 'Peach', asset: '🍑', color: '#FB7185' },
    { token: 'LEMON', display: 'Lemon', phrase: 'Lemon', asset: '🍋', color: '#EAB308' },
    { token: 'CHERRY', display: 'Cherry', phrase: 'Cherry', asset: '🍒', color: '#DC2626' },
    { token: 'MELON', display: 'Melon', phrase: 'Melon', asset: '🍉', color: '#10B981' },
    { token: 'BERRY', display: 'Berry', phrase: 'Berry', asset: '🍓', color: '#EC4899' }
  ];

  // Match the Pairs — 5 kid-friendly presets (3-4 pairs per screen for clean Shorts & 16:9 framing)
  const MATCH_PAIRS_PRESETS = {
    'letter-emoji': {
      id: 'letter-emoji',
      label: 'Letter → Picture',
      prompt: "Let's match each letter to its picture!",
      rounds: [
        [
          { id: 'pair-a', left: 'A', leftType: 'text', leftLabel: 'A', right: '🍎', rightLabel: 'Apple', color: '#EF4444', speech: 'A matches Apple!' },
          { id: 'pair-b', left: 'B', leftType: 'text', leftLabel: 'B', right: '⚽', rightLabel: 'Ball', color: '#3B82F6', speech: 'B matches Ball!' },
          { id: 'pair-c', left: 'C', leftType: 'text', leftLabel: 'C', right: '🐱', rightLabel: 'Cat', color: '#F97316', speech: 'C matches Cat!' }
        ],
        [
          { id: 'pair-d', left: 'D', leftType: 'text', leftLabel: 'D', right: '🐶', rightLabel: 'Dog', color: '#A855F7', speech: 'D matches Dog!' },
          { id: 'pair-e', left: 'E', leftType: 'text', leftLabel: 'E', right: '🐘', rightLabel: 'Elephant', color: '#0EA5E9', speech: 'E matches Elephant!' },
          { id: 'pair-f', left: 'F', leftType: 'text', leftLabel: 'F', right: '🐟', rightLabel: 'Fish', color: '#22C55E', speech: 'F matches Fish!' }
        ],
        [
          { id: 'pair-n', left: 'N', leftType: 'text', leftLabel: 'N', right: 'svg:nest', rightLabel: 'Nest', color: '#D97706', speech: 'N matches Nest!' },
          { id: 'pair-s', left: 'S', leftType: 'text', leftLabel: 'S', right: '☀️', rightLabel: 'Sun', color: '#EAB308', speech: 'S matches Sun!' },
          { id: 'pair-x', left: 'X', leftType: 'text', leftLabel: 'X', right: 'svg:xylophone', rightLabel: 'Xylophone', color: '#EC4899', speech: 'X matches Xylophone!' }
        ]
      ]
    },
    'number-icons': {
      id: 'number-icons',
      label: 'Number → Stars',
      prompt: "Let's match each number to its stars!",
      rounds: [
        [
          { id: 'num-1', left: '1', leftType: 'text', leftLabel: '1', rightCount: 1, rightIcon: '⭐', rightLabel: 'One Star', color: '#F59E0B', speech: '1 matches one star!' },
          { id: 'num-2', left: '2', leftType: 'text', leftLabel: '2', rightCount: 2, rightIcon: '⭐', rightLabel: 'Two Stars', color: '#3B82F6', speech: '2 matches two stars!' },
          { id: 'num-3', left: '3', leftType: 'text', leftLabel: '3', rightCount: 3, rightIcon: '⭐', rightLabel: 'Three Stars', color: '#EF4444', speech: '3 matches three stars!' }
        ],
        [
          { id: 'num-4', left: '4', leftType: 'text', leftLabel: '4', rightCount: 4, rightIcon: '🌟', rightLabel: 'Four Stars', color: '#22C55E', speech: '4 matches four stars!' },
          { id: 'num-5', left: '5', leftType: 'text', leftLabel: '5', rightCount: 5, rightIcon: '🌟', rightLabel: 'Five Stars', color: '#A855F7', speech: '5 matches five stars!' },
          { id: 'num-6', left: '6', leftType: 'text', leftLabel: '6', rightCount: 6, rightIcon: '🌟', rightLabel: 'Six Stars', color: '#EC4899', speech: '6 matches six stars!' }
        ]
      ]
    },
    'animal-shadow': {
      id: 'animal-shadow',
      label: 'Animal → Shadow',
      prompt: "Let's match each animal to its shadow!",
      rounds: [
        [
          { id: 'sh-lion', left: '🦁', leftLabel: 'Lion', right: '🦁', rightShadow: true, rightLabel: 'Lion Shadow', color: '#F97316', speech: 'Lion matches its shadow!' },
          { id: 'sh-ele', left: '🐘', leftLabel: 'Elephant', right: '🐘', rightShadow: true, rightLabel: 'Elephant Shadow', color: '#0EA5E9', speech: 'Elephant matches its shadow!' },
          { id: 'sh-rab', left: '🐰', leftLabel: 'Rabbit', right: '🐰', rightShadow: true, rightLabel: 'Rabbit Shadow', color: '#EC4899', speech: 'Rabbit matches its shadow!' }
        ],
        [
          { id: 'sh-turtle', left: '🐢', leftLabel: 'Turtle', right: '🐢', rightShadow: true, rightLabel: 'Turtle Shadow', color: '#22C55E', speech: 'Turtle matches its shadow!' },
          { id: 'sh-frog', left: '🐸', leftLabel: 'Frog', right: '🐸', rightShadow: true, rightLabel: 'Frog Shadow', color: '#84CC16', speech: 'Frog matches its shadow!' },
          { id: 'sh-duck', left: '🦆', leftLabel: 'Duck', right: '🦆', rightShadow: true, rightLabel: 'Duck Shadow', color: '#F59E0B', speech: 'Duck matches its shadow!' }
        ]
      ]
    },
    'color-splash': {
      id: 'color-splash',
      label: 'Color → Splash',
      prompt: "Let's match each color name to its paint splash!",
      rounds: [
        [
          { id: 'col-red', left: 'RED', leftType: 'word', leftLabel: 'Red', right: 'splash:#EF4444', rightLabel: 'Red Splash', color: '#EF4444', speech: 'Red matches the red paint splash!' },
          { id: 'col-blue', left: 'BLUE', leftType: 'word', leftLabel: 'Blue', right: 'splash:#3B82F6', rightLabel: 'Blue Splash', color: '#3B82F6', speech: 'Blue matches the blue paint splash!' },
          { id: 'col-yellow', left: 'YELLOW', leftType: 'word', leftLabel: 'Yellow', right: 'splash:#FACC15', rightLabel: 'Yellow Splash', color: '#EAB308', speech: 'Yellow matches the yellow paint splash!' }
        ],
        [
          { id: 'col-green', left: 'GREEN', leftType: 'word', leftLabel: 'Green', right: 'splash:#22C55E', rightLabel: 'Green Splash', color: '#22C55E', speech: 'Green matches the green paint splash!' },
          { id: 'col-purple', left: 'PURPLE', leftType: 'word', leftLabel: 'Purple', right: 'splash:#A855F7', rightLabel: 'Purple Splash', color: '#A855F7', speech: 'Purple matches the purple paint splash!' },
          { id: 'col-teal', left: 'TEAL', leftType: 'word', leftLabel: 'Teal', right: 'splash:#14B8A6', rightLabel: 'Teal Splash', color: '#14B8A6', speech: 'Teal matches the Teal paint splash!' }
        ]
      ]
    },
    'baby-parent': {
      id: 'baby-parent',
      label: 'Baby → Parent',
      prompt: "Let's match each baby animal to its parent!",
      rounds: [
        [
          { id: 'bp-dog', left: 'PUPPY', leftType: 'word', leftLabel: 'Puppy', right: '🐶', rightLabel: 'Dog', color: '#F97316', speech: 'A puppy grows up into a dog!' },
          { id: 'bp-cat', left: 'KITTEN', leftType: 'word', leftLabel: 'Kitten', right: '🐱', rightLabel: 'Cat', color: '#A855F7', speech: 'A kitten grows up into a cat!' },
          { id: 'bp-duck', left: 'DUCKLING', leftType: 'word', leftLabel: 'Duckling', right: '🦆', rightLabel: 'Duck', color: '#EAB308', speech: 'A duckling grows up into a duck!' }
        ],
        [
          { id: 'bp-cow', left: 'CALF', leftType: 'word', leftLabel: 'Calf', right: '🐮', rightLabel: 'Cow', color: '#22C55E', speech: 'A calf grows up into a cow!' },
          { id: 'bp-lion', left: 'CUB', leftType: 'word', leftLabel: 'Cub', right: '🦁', rightLabel: 'Lion', color: '#EF4444', speech: 'A cub grows up into a lion!' },
          { id: 'bp-pig', left: 'PIGLET', leftType: 'word', leftLabel: 'Piglet', right: '🐷', rightLabel: 'Pig', color: '#EC4899', speech: 'A piglet grows up into a pig!' }
        ]
      ]
    }
  };

  // Find the Odd One Out — 2x2 grids (3 matching + 1 odd item)
  const ODD_ONE_OUT_BANK = [
    {
      id: 'odd-ball-fruit',
      title: 'Fruits & Toy',
      prompt: 'Which one is different?',
      items: [
        { asset: '🍎', label: 'Apple' },
        { asset: '🍌', label: 'Banana' },
        { asset: '🍇', label: 'Grapes' },
        { asset: '⚽', label: 'Ball', isOdd: true }
      ],
      explanation: 'Ball is the odd one out! It is a toy, not a fruit.',
      accent: '#EF4444'
    },
    {
      id: 'odd-car-animals',
      title: 'Animals & Car',
      prompt: 'Which one is different?',
      items: [
        { asset: '🐶', label: 'Dog' },
        { asset: '🚗', label: 'Car', isOdd: true },
        { asset: '🐱', label: 'Cat' },
        { asset: '🐰', label: 'Rabbit' }
      ],
      explanation: 'Car is the odd one out! It is a vehicle, not an animal.',
      accent: '#3B82F6'
    },
    {
      id: 'odd-strawberry-vehicles',
      title: 'Vehicles & Fruit',
      prompt: 'Which one is different?',
      items: [
        { asset: '🚌', label: 'Bus' },
        { asset: '✈️', label: 'Airplane' },
        { asset: '🍓', label: 'Strawberry', isOdd: true },
        { asset: '🚗', label: 'Car' }
      ],
      explanation: 'Strawberry is the odd one out! You can eat it!',
      accent: '#EC4899'
    },
    {
      id: 'odd-parrot-sea',
      title: 'Sea Animals & Bird',
      prompt: 'Which one is different?',
      items: [
        { asset: '🐟', label: 'Fish' },
        { asset: '🐙', label: 'Octopus' },
        { asset: '🐢', label: 'Turtle' },
        { asset: '🦜', label: 'Parrot', isOdd: true }
      ],
      explanation: 'Parrot is the odd one out! It flies in the sky!',
      accent: '#22C55E'
    },
    {
      id: 'odd-broccoli-sweets',
      title: 'Sweets & Veggie',
      prompt: 'Which one is different?',
      items: [
        { asset: '🥦', label: 'Broccoli', isOdd: true },
        { asset: '🍦', label: 'Ice Cream' },
        { asset: '🍩', label: 'Donut' },
        { asset: '🧁', label: 'Cupcake' }
      ],
      explanation: 'Broccoli is the odd one out! It is a healthy green veggie!',
      accent: '#10B981'
    },
    {
      id: 'odd-number-letters',
      title: 'Letters & Number',
      prompt: 'Which one is different?',
      items: [
        { text: 'A', label: 'Letter A', color: '#EF4444' },
        { text: 'B', label: 'Letter B', color: '#3B82F6' },
        { text: '5', label: 'Number 5', color: '#A855F7', isOdd: true },
        { text: 'C', label: 'Letter C', color: '#22C55E' }
      ],
      explanation: 'Five is the odd one out! It is a number, not a letter!',
      accent: '#A855F7'
    }
  ];

  // Missing Letter / Number — Sequence rows with one blank slot
  const MISSING_TOKEN_BANK = [
    { id: 'miss-c', category: 'ABC', sequence: ['A', 'B', 'C', 'D'], missingIndex: 2, answer: 'C', spokenPrompt: 'What letter is missing? A, B, blank, D!', spokenAnswer: 'C! A, B, C, D!', accent: '#EF4444' },
    { id: 'miss-3', category: '123', sequence: ['1', '2', '3', '4'], missingIndex: 2, answer: '3', spokenPrompt: 'What number is missing? 1, 2, blank, 4!', spokenAnswer: '3! 1, 2, 3, 4!', accent: '#3B82F6' },
    { id: 'miss-f', category: 'ABC', sequence: ['E', 'F', 'G', 'H'], missingIndex: 1, answer: 'F', spokenPrompt: 'What letter is missing? E, blank, G, H!', spokenAnswer: 'F! E, F, G, H!', accent: '#F97316' },
    { id: 'miss-6', category: '123', sequence: ['4', '5', '6', '7'], missingIndex: 2, answer: '6', spokenPrompt: 'What number is missing? 4, 5, blank, 7!', spokenAnswer: '6! 4, 5, 6, 7!', accent: '#22C55E' },
    { id: 'miss-l', category: 'ABC', sequence: ['I', 'J', 'K', 'L'], missingIndex: 3, answer: 'L', spokenPrompt: 'What letter is missing? I, J, K, blank!', spokenAnswer: 'L! I, J, K, L!', accent: '#A855F7' },
    { id: 'miss-9', category: '123', sequence: ['7', '8', '9', '10'], missingIndex: 2, answer: '9', spokenPrompt: 'What number is missing? 7, 8, blank, 10!', spokenAnswer: '9! 7, 8, 9, 10!', accent: '#EC4899' },
    { id: 'miss-o', category: 'ABC', sequence: ['M', 'N', 'O', 'P'], missingIndex: 2, answer: 'O', spokenPrompt: 'What letter is missing? M, N, blank, P!', spokenAnswer: 'O! M, N, O, P!', accent: '#0EA5E9' },
    { id: 'miss-even-6', category: '123', sequence: ['2', '4', '6', '8'], missingIndex: 2, answer: '6', spokenPrompt: 'Count by twos! 2, 4, blank, 8!', spokenAnswer: '6! 2, 4, 6, 8!', accent: '#14B8A6' }
  ];

  // Count & Match — Cluster of 1-10 icons on the left + 3 number choices on the right
  const COUNT_MATCH_BANK = [
    { id: 'cnt-3', count: 3, icon: '⭐', itemName: 'stars', itemSingular: 'star', choices: [2, 3, 5], accent: '#F59E0B' },
    { id: 'cnt-5', count: 5, icon: '🍎', itemName: 'apples', itemSingular: 'apple', choices: [4, 5, 7], accent: '#EF4444' },
    { id: 'cnt-4', count: 4, icon: '🎈', itemName: 'balloons', itemSingular: 'balloon', choices: [3, 4, 6], accent: '#EC4899' },
    { id: 'cnt-2', count: 2, icon: '🦋', itemName: 'butterflies', itemSingular: 'butterfly', choices: [1, 2, 4], accent: '#A855F7' },
    { id: 'cnt-6', count: 6, icon: '🐟', itemName: 'fish', itemSingular: 'fish', choices: [5, 6, 8], accent: '#0EA5E9' },
    { id: 'cnt-7', count: 7, icon: '🍓', itemName: 'strawberries', itemSingular: 'strawberry', choices: [6, 7, 9], accent: '#F43F5E' },
    { id: 'cnt-1', count: 1, icon: '☀️', itemName: 'sun', itemSingular: 'sun', choices: [1, 2, 3], accent: '#EAB308' },
    { id: 'cnt-8', count: 8, icon: '🌸', itemName: 'flowers', itemSingular: 'flower', choices: [6, 8, 9], accent: '#D946EF' },
    { id: 'cnt-9', count: 9, icon: '🚗', itemName: 'cars', itemSingular: 'car', choices: [7, 8, 9], accent: '#3B82F6' },
    { id: 'cnt-10', count: 10, icon: '🐥', itemName: 'chicks', itemSingular: 'chick', choices: [8, 9, 10], accent: '#F59E0B' }
  ];

  ASKKids.QUESTION_BANKS = {
    FRUITS_BANK,
    MATCH_PAIRS_PRESETS,
    ODD_ONE_OUT_BANK,
    MISSING_TOKEN_BANK,
    COUNT_MATCH_BANK
  };
})(window);
