// Les six équipes du Bassin. Qualités de 1 à 5, total de 16 pour toutes, point fort à 5
// (sauf pour les équipes dont le point fort est un bonus : passes rapides, interceptions).

export const TEAMS = [
  {
    id: 'huitres',
    name: 'Les Huîtres Gavé Salées',
    short: 'HUÎTRES',
    colors: { primary: '#c9ccd6', secondary: '#1f6fb2' },
    strength: 'Défense solide',
    stats: { speed: 3, shot2: 3, shot3: 3, jump: 2, defense: 5 },
    bonus: null,
    players: ['Dédé', 'Josiane'],
    court: {
      name: 'Ponton de Larros, Gujan-Mestras',
      skyTop: '#f39a6b', skyBottom: '#fbd6a2', water: '#3d7ea6', waterLight: '#6aa7c7',
      deck: '#9a6b43', deckDark: '#7c5333', scenery: 'cabanes',
    },
  },
  {
    id: 'pinasses',
    name: 'Les Pinasses Chocolatine',
    short: 'PINASSES',
    colors: { primary: '#6b3a1f', secondary: '#f3d36b' },
    strength: 'Passes rapides',
    stats: { speed: 4, shot2: 3, shot3: 3, jump: 3, defense: 3 },
    bonus: 'passe',
    players: ['Kévin', 'Nadège'],
    court: {
      name: "Port de pêche d'Arcachon",
      skyTop: '#ff9466', skyBottom: '#ffd9a8', water: '#2f6f8f', waterLight: '#5d97b3',
      deck: '#8a5a3a', deckDark: '#6c432a', scenery: 'pinasses',
    },
  },
  {
    id: 'parigots',
    name: 'Les Parigots du Cap Ferret',
    short: 'PARIGOTS',
    colors: { primary: '#1d2b5a', secondary: '#ffffff' },
    strength: 'Tir à 3 points',
    stats: { speed: 3, shot2: 3, shot3: 5, jump: 3, defense: 2 },
    bonus: null,
    players: ['Charles-Henri', 'Apolline'],
    court: {
      name: 'Pointe du Cap Ferret',
      skyTop: '#76b0e6', skyBottom: '#d9eeff', water: '#2a6f9e', waterLight: '#5b9cc6',
      deck: '#b08a5a', deckDark: '#8e6d43', scenery: 'phare',
    },
  },
  {
    id: 'tchanquees',
    name: 'Les Tchanquées Pas Pressées',
    short: 'TCHANQUÉES',
    colors: { primary: '#2ec4b6', secondary: '#d9b38c' },
    strength: 'Sauts et rebonds',
    stats: { speed: 3, shot2: 3, shot3: 2, jump: 5, defense: 3 },
    bonus: null,
    players: ['Fanfan', 'Lulu'],
    court: {
      name: "Cabanes tchanquées, Île aux Oiseaux",
      skyTop: '#8a4f9e', skyBottom: '#ffb36b', water: '#4a5f9e', waterLight: '#e08a6a',
      deck: '#7a4a2e', deckDark: '#5e3820', scenery: 'tchanquees',
    },
  },
  {
    id: 'mouettes',
    name: 'Les Mouettes Voleuses de Frites',
    short: 'MOUETTES',
    colors: { primary: '#f7f7f2', secondary: '#f2c230' },
    strength: 'Interceptions',
    stats: { speed: 3, shot2: 4, shot3: 3, jump: 3, defense: 3 },
    bonus: 'interception',
    players: ['Gégé', 'Sandrine'],
    court: {
      name: "Jetée Thiers, front de mer d'Arcachon",
      skyTop: '#86c2ee', skyBottom: '#fff0d4', water: '#3b8fc2', waterLight: '#74b6dc',
      deck: '#c8a46e', deckDark: '#a6844f', scenery: 'jetee',
    },
  },
  {
    id: 'dune',
    name: 'Les Dune du Pyla, Pas Pilat',
    short: 'DUNE',
    colors: { primary: '#e8892b', secondary: '#a63a24' },
    strength: 'Vitesse',
    stats: { speed: 5, shot2: 3, shot3: 3, jump: 3, defense: 2 },
    bonus: null,
    players: ['Sacha', 'Yasmine'],
    court: {
      name: 'Sommet de la dune du Pyla',
      skyTop: '#ffae66', skyBottom: '#ffe3b3', water: '#47a3b8', waterLight: '#7cc3d1',
      deck: '#e0b878', deckDark: '#c49a5c', scenery: 'dune',
    },
  },
];

export function teamById(id) {
  return TEAMS.find((t) => t.id === id);
}

export function randomOpponent(ownId, rand = Math.random) {
  const others = TEAMS.filter((t) => t.id !== ownId);
  return others[Math.floor(rand() * others.length)];
}

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function colorDistance(a, b) {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  return Math.hypot(r1 - r2, g1 - g2, b1 - b2);
}

/** Maillot de l'adversaire : tenue de rechange si les couleurs sont trop proches. */
export function awayKit(home, away) {
  const near = colorDistance(home.colors.primary, away.colors.primary) < 90;
  if (!near) return { ...away.colors };
  const swapped = { primary: away.colors.secondary, secondary: away.colors.primary };
  if (colorDistance(home.colors.primary, swapped.primary) >= 90) return swapped;
  return { primary: '#f4efe2', secondary: away.colors.primary };
}
