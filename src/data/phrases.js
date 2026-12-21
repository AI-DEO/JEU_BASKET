// Les petites phrases du Bassin, affichées après une belle action (à relire par Fred).

export const PHRASES = {
  score: [
    'Gavé beau ce panier !',
    'Propre comme une huître du Cap.',
    'Ça rentre comme à marée haute.',
    'Même pas besoin de chocolatine pour ça.',
    'Ficelle ! Comme au port.',
    'Pas pressé, mais efficace.',
  ],
  three: [
    "De la dune jusqu'au panier !",
    'Tir de Parigot, mais ça rentre.',
    "Depuis le banc d'Arguin, celle-là !",
  ],
  block: [
    'Contré ! Retourne à Paris.',
    'Ah non, pas sur mon ponton !',
    'Rangé dans la cabane !',
  ],
  steal: [
    "Il t'a volé le ballon comme une frite.",
    'Mouette un jour, mouette toujours.',
    'Chipé, vite fait bien fait.',
  ],
  conceded: [
    'Ouh, ça pique comme une vive.',
    "T'as pris l'eau, là.",
    "On se réveille, c'est pas l'heure de la sieste.",
  ],
  airball: ['Même la mouette a mieux visé.'],
};

export function pick(list, rand = Math.random) {
  return list[Math.floor(rand() * list.length)];
}
