/**
 * Seed QuizMaster — catalogue de questions (simple & multiple) + pouvoirs.
 * Idempotent : vide puis recrée le catalogue (ne touche pas aux parties/joueurs).
 *
 * Lancer : npm run seed
 */
import { PrismaClient, QuestionType, PowerType } from '@prisma/client';

const prisma = new PrismaClient();

interface SeedAnswer {
  text: string;
  correct?: boolean;
}
interface SeedQuestion {
  text: string;
  type?: QuestionType;
  difficulty?: number;
  answers: SeedAnswer[];
}
interface SeedCategory {
  key: string;
  name: string;
  color: string;
  icon: string;
  questions: SeedQuestion[];
}

const M = QuestionType.MULTIPLE;

const CATEGORIES: SeedCategory[] = [
  {
    key: 'culture',
    name: 'Culture générale',
    color: '#6C5CE7',
    icon: '🧠',
    questions: [
      { text: 'Combien de côtés possède un hexagone ?', answers: [{ text: '5' }, { text: '6', correct: true }, { text: '7' }, { text: '8' }] },
      { text: 'Quelle est la capitale de l’Australie ?', answers: [{ text: 'Sydney' }, { text: 'Melbourne' }, { text: 'Canberra', correct: true }, { text: 'Perth' }] },
      { text: 'Parmi ces éléments, lesquels sont des gaz nobles ?', type: M, difficulty: 2, answers: [{ text: 'Hélium', correct: true }, { text: 'Oxygène' }, { text: 'Néon', correct: true }, { text: 'Argon', correct: true }, { text: 'Azote' }] },
      { text: 'En quelle année a eu lieu la Révolution française ?', answers: [{ text: '1789', correct: true }, { text: '1815' }, { text: '1492' }, { text: '1914' }] },
      { text: 'Combien y a-t-il de continents sur Terre ?', answers: [{ text: '5' }, { text: '6' }, { text: '7', correct: true }, { text: '8' }] },
      { text: 'Quelle planète est la plus proche du Soleil ?', answers: [{ text: 'Mercure', correct: true }, { text: 'Vénus' }, { text: 'Mars' }, { text: 'Terre' }] },
      { text: 'Combien de minutes y a-t-il dans une journée ?', difficulty: 2, answers: [{ text: '720' }, { text: '1440', correct: true }, { text: '2400' }, { text: '1000' }] },
      { text: 'Lesquelles sont des langues officielles de l’ONU ?', type: M, difficulty: 2, answers: [{ text: 'Anglais', correct: true }, { text: 'Français', correct: true }, { text: 'Allemand' }, { text: 'Portugais' }, { text: 'Arabe', correct: true }] },
      { text: 'Quel est le plus grand océan du monde ?', answers: [{ text: 'Atlantique' }, { text: 'Pacifique', correct: true }, { text: 'Indien' }, { text: 'Arctique' }] },
      { text: 'Combien de touches possède un piano standard ?', difficulty: 2, answers: [{ text: '76' }, { text: '88', correct: true }, { text: '100' }, { text: '61' }] },
      { text: 'Quelle couleur obtient-on en mélangeant du bleu et du jaune ?', answers: [{ text: 'Vert', correct: true }, { text: 'Orange' }, { text: 'Violet' }, { text: 'Marron' }] },
      { text: 'Quel est le symbole chimique de l’or ?', answers: [{ text: 'Ag' }, { text: 'Au', correct: true }, { text: 'Or' }, { text: 'Go' }] },
    ],
  },
  {
    key: 'cinema',
    name: 'Cinéma',
    color: '#E17055',
    icon: '🎬',
    questions: [
      { text: 'Qui a réalisé le film « Pulp Fiction » ?', answers: [{ text: 'Martin Scorsese' }, { text: 'Quentin Tarantino', correct: true }, { text: 'Steven Spielberg' }, { text: 'Christopher Nolan' }] },
      { text: 'Lesquels font partie de la trilogie « Le Seigneur des Anneaux » ?', type: M, difficulty: 2, answers: [{ text: 'La Communauté de l’Anneau', correct: true }, { text: 'Le Hobbit' }, { text: 'Les Deux Tours', correct: true }, { text: 'Le Retour du Roi', correct: true }] },
      { text: 'Quel acteur incarne Iron Man dans l’univers Marvel ?', answers: [{ text: 'Chris Evans' }, { text: 'Robert Downey Jr.', correct: true }, { text: 'Chris Hemsworth' }, { text: 'Mark Ruffalo' }] },
      { text: 'Quel film a remporté l’Oscar du meilleur film en 2020 ?', difficulty: 3, answers: [{ text: '1917' }, { text: 'Joker' }, { text: 'Parasite', correct: true }, { text: 'Once Upon a Time in Hollywood' }] },
      { text: 'Qui a réalisé « Titanic » (1997) ?', answers: [{ text: 'Steven Spielberg' }, { text: 'James Cameron', correct: true }, { text: 'Martin Scorsese' }, { text: 'Christopher Nolan' }] },
      { text: 'Dans quel film entend-on « I’ll be back » ?', answers: [{ text: 'Terminator', correct: true }, { text: 'Rocky' }, { text: 'Rambo' }, { text: 'Predator' }] },
      { text: 'Lesquels sont des films de Christopher Nolan ?', type: M, difficulty: 2, answers: [{ text: 'Inception', correct: true }, { text: 'Interstellar', correct: true }, { text: 'Avatar' }, { text: 'Le Prestige', correct: true }, { text: 'Gladiator' }] },
      { text: 'Quel studio est à l’origine de « Toy Story » ?', answers: [{ text: 'Pixar', correct: true }, { text: 'DreamWorks' }, { text: 'Illumination' }, { text: 'Warner' }] },
      { text: 'Quel acteur joue le rôle principal de « Forrest Gump » ?', answers: [{ text: 'Tom Hanks', correct: true }, { text: 'Tom Cruise' }, { text: 'Brad Pitt' }, { text: 'Johnny Depp' }] },
      { text: 'Dans quelle saga apparaît le personnage de Dark Vador ?', answers: [{ text: 'Star Wars', correct: true }, { text: 'Star Trek' }, { text: 'Dune' }, { text: 'Matrix' }] },
      { text: 'Combien d’Oscars a remportés « Le Retour du Roi » ?', difficulty: 3, answers: [{ text: '7' }, { text: '9' }, { text: '11', correct: true }, { text: '13' }] },
      { text: 'Qui a réalisé « Le Fabuleux Destin d’Amélie Poulain » ?', difficulty: 2, answers: [{ text: 'Luc Besson' }, { text: 'Jean-Pierre Jeunet', correct: true }, { text: 'François Truffaut' }, { text: 'Michel Hazanavicius' }] },
    ],
  },
  {
    key: 'dessins-animes',
    name: 'Dessins animés',
    color: '#00B894',
    icon: '🦸',
    questions: [
      { text: 'Dans quelle ville habite Bob l’éponge ?', answers: [{ text: 'Bikini Bottom', correct: true }, { text: 'Atlantis' }, { text: 'Springfield' }, { text: 'Gotham' }] },
      { text: 'Quels personnages font partie des Simpson ?', type: M, answers: [{ text: 'Bart', correct: true }, { text: 'Stewie' }, { text: 'Lisa', correct: true }, { text: 'Maggie', correct: true }, { text: 'Peter' }] },
      { text: 'Comment s’appelle le canard ami de Mickey ?', answers: [{ text: 'Donald', correct: true }, { text: 'Riri' }, { text: 'Picsou' }, { text: 'Gontran' }] },
      { text: 'Dans « La Reine des Neiges », comment s’appelle la sœur d’Elsa ?', answers: [{ text: 'Anna', correct: true }, { text: 'Raiponce' }, { text: 'Mérida' }, { text: 'Vaiana' }] },
      { text: 'De quelle couleur sont les Schtroumpfs ?', answers: [{ text: 'Bleu', correct: true }, { text: 'Vert' }, { text: 'Rouge' }, { text: 'Jaune' }] },
      { text: 'Quel poisson-clown recherche son père dans un film Pixar ?', answers: [{ text: 'Nemo', correct: true }, { text: 'Dory' }, { text: 'Marin' }, { text: 'Bruce' }] },
      { text: 'Lesquels sont des films du Studio Ghibli ?', type: M, difficulty: 2, answers: [{ text: 'Mon voisin Totoro', correct: true }, { text: 'Le Voyage de Chihiro', correct: true }, { text: 'Shrek' }, { text: 'Princesse Mononoké', correct: true }, { text: 'Madagascar' }] },
      { text: 'Quel est le Pokémon fétiche de Sacha ?', answers: [{ text: 'Pikachu', correct: true }, { text: 'Bulbizarre' }, { text: 'Salamèche' }, { text: 'Carapuce' }] },
      { text: 'Dans « Le Roi Lion », comment s’appelle le jeune lionceau héros ?', answers: [{ text: 'Simba', correct: true }, { text: 'Mufasa' }, { text: 'Scar' }, { text: 'Nala' }] },
      { text: 'Comment s’appelle le héros de « Dragon Ball » ?', answers: [{ text: 'Son Goku', correct: true }, { text: 'Vegeta' }, { text: 'Piccolo' }, { text: 'Krilin' }] },
      { text: 'De quelle couleur est Pikachu ?', answers: [{ text: 'Jaune', correct: true }, { text: 'Orange' }, { text: 'Rouge' }, { text: 'Bleu' }] },
      { text: 'Les personnages de « La Pat’ Patrouille » sont des…', answers: [{ text: 'chiens', correct: true }, { text: 'chats' }, { text: 'lapins' }, { text: 'oiseaux' }] },
    ],
  },
  {
    key: 'sport',
    name: 'Sport',
    color: '#0984E3',
    icon: '⚽',
    questions: [
      { text: 'Combien de joueurs composent une équipe de football sur le terrain ?', answers: [{ text: '9' }, { text: '10' }, { text: '11', correct: true }, { text: '12' }] },
      { text: 'Quels pays ont déjà remporté la Coupe du Monde de football ?', type: M, difficulty: 2, answers: [{ text: 'France', correct: true }, { text: 'Pays-Bas' }, { text: 'Brésil', correct: true }, { text: 'Argentine', correct: true }, { text: 'Portugal' }] },
      { text: 'Dans quels sports parle-t-on de « smash » et de « service » ?', type: M, answers: [{ text: 'Tennis', correct: true }, { text: 'Football' }, { text: 'Badminton', correct: true }, { text: 'Volley-ball', correct: true }] },
      { text: 'Tous les combien d’années ont lieu les Jeux Olympiques d’été ?', answers: [{ text: '2 ans' }, { text: '3 ans' }, { text: '4 ans', correct: true }, { text: '5 ans' }] },
      { text: 'Combien de joueurs par équipe sur un terrain de basket ?', answers: [{ text: '5', correct: true }, { text: '6' }, { text: '7' }, { text: '11' }] },
      { text: 'Dans quel sport parle-t-on de « green » et de « birdie » ?', answers: [{ text: 'Golf', correct: true }, { text: 'Tennis' }, { text: 'Cricket' }, { text: 'Rugby' }] },
      { text: 'Combien d’anneaux figurent sur le drapeau olympique ?', answers: [{ text: '3' }, { text: '4' }, { text: '5', correct: true }, { text: '6' }] },
      { text: 'Lesquels sont des sports de combat ?', type: M, answers: [{ text: 'Judo', correct: true }, { text: 'Boxe', correct: true }, { text: 'Curling' }, { text: 'Karaté', correct: true }, { text: 'Pétanque' }] },
      { text: 'Quel pays a remporté la Coupe du Monde de football 2018 ?', answers: [{ text: 'France', correct: true }, { text: 'Croatie' }, { text: 'Brésil' }, { text: 'Allemagne' }] },
      { text: 'Quelle est la distance officielle d’un marathon ?', difficulty: 2, answers: [{ text: '21 km' }, { text: '42,195 km', correct: true }, { text: '50 km' }, { text: '100 km' }] },
      { text: 'Quelle est la course cycliste la plus célèbre de France ?', answers: [{ text: 'Le Giro' }, { text: 'La Vuelta' }, { text: 'Le Tour de France', correct: true }, { text: 'Milan-San Remo' }] },
      { text: 'Combien de points vaut un essai au rugby à XV ?', answers: [{ text: '3' }, { text: '4' }, { text: '5', correct: true }, { text: '7' }] },
    ],
  },
  {
    key: 'politique',
    name: 'Politique',
    color: '#D63031',
    icon: '🏛️',
    questions: [
      { text: 'Quelle est la durée d’un mandat présidentiel en France (depuis 2002) ?', answers: [{ text: '4 ans' }, { text: '5 ans', correct: true }, { text: '6 ans' }, { text: '7 ans' }] },
      { text: 'Où siège l’Assemblée nationale française ?', answers: [{ text: 'Palais Bourbon', correct: true }, { text: 'Palais du Luxembourg' }, { text: 'Palais de l’Élysée' }, { text: 'Hôtel Matignon' }] },
      { text: 'Lesquels sont membres permanents du Conseil de sécurité de l’ONU ?', type: M, difficulty: 3, answers: [{ text: 'France', correct: true }, { text: 'Allemagne' }, { text: 'Chine', correct: true }, { text: 'États-Unis', correct: true }, { text: 'Inde' }] },
      { text: 'Qui est le chef du gouvernement en France ?', answers: [{ text: 'Le Président' }, { text: 'Le Premier ministre', correct: true }, { text: 'Le Président du Sénat' }, { text: 'Le Maire de Paris' }] },
      { text: 'Combien d’étoiles figurent sur le drapeau européen ?', answers: [{ text: '12', correct: true }, { text: '15' }, { text: '27' }, { text: '28' }] },
      { text: 'Quel est le siège officiel du Parlement européen ?', difficulty: 2, answers: [{ text: 'Bruxelles' }, { text: 'Strasbourg', correct: true }, { text: 'Luxembourg' }, { text: 'Paris' }] },
      { text: 'Qui fut le premier président de la Ve République ?', answers: [{ text: 'Charles de Gaulle', correct: true }, { text: 'Georges Pompidou' }, { text: 'François Mitterrand' }, { text: 'Jacques Chirac' }] },
      { text: 'Lesquels sont des pays fondateurs de la CEE (1957) ?', type: M, difficulty: 3, answers: [{ text: 'France', correct: true }, { text: 'Allemagne', correct: true }, { text: 'Italie', correct: true }, { text: 'Royaume-Uni' }, { text: 'Espagne' }] },
      { text: 'Combien de régions compte la France métropolitaine (depuis 2016) ?', difficulty: 2, answers: [{ text: '13', correct: true }, { text: '18' }, { text: '22' }, { text: '27' }] },
      { text: 'Quelle est la devise de la République française ?', answers: [{ text: 'Liberté, Égalité, Fraternité', correct: true }, { text: 'Paix, Travail, Patrie' }, { text: 'Unité, Progrès, Justice' }, { text: 'Dieu et mon droit' }] },
      { text: 'Combien de sièges compte l’Assemblée nationale ?', difficulty: 2, answers: [{ text: '348' }, { text: '500' }, { text: '577', correct: true }, { text: '600' }] },
      { text: 'Qui nomme le Premier ministre en France ?', answers: [{ text: 'Le Président de la République', correct: true }, { text: 'L’Assemblée nationale' }, { text: 'Le Sénat' }, { text: 'Le peuple' }] },
    ],
  },
  {
    key: 'musique',
    name: 'Musique',
    color: '#E84393',
    icon: '🎵',
    questions: [
      { text: 'Quel groupe a chanté « Bohemian Rhapsody » ?', answers: [{ text: 'The Beatles' }, { text: 'Queen', correct: true }, { text: 'Rolling Stones' }, { text: 'Pink Floyd' }] },
      { text: 'Lesquels de ces artistes sont français ?', type: M, answers: [{ text: 'Daft Punk', correct: true }, { text: 'David Guetta', correct: true }, { text: 'Coldplay' }, { text: 'Édith Piaf', correct: true }, { text: 'Johnny Hallyday', correct: true }] },
      { text: 'Combien de cordes possède une guitare classique standard ?', answers: [{ text: '4' }, { text: '5' }, { text: '6', correct: true }, { text: '7' }] },
      { text: 'Quel instrument possède des touches noires et blanches ?', answers: [{ text: 'Piano', correct: true }, { text: 'Violon' }, { text: 'Trompette' }, { text: 'Batterie' }] },
      { text: 'Combien de musiciens compte un quatuor ?', answers: [{ text: '2' }, { text: '3' }, { text: '4', correct: true }, { text: '5' }] },
      { text: 'Qui a composé la célèbre « 9e Symphonie » ?', difficulty: 2, answers: [{ text: 'Mozart' }, { text: 'Beethoven', correct: true }, { text: 'Bach' }, { text: 'Chopin' }] },
      { text: 'Lesquels sont des instruments à vent ?', type: M, answers: [{ text: 'Flûte', correct: true }, { text: 'Trompette', correct: true }, { text: 'Violon' }, { text: 'Saxophone', correct: true }, { text: 'Piano' }] },
      { text: '« Thriller » est un album de…', answers: [{ text: 'Prince' }, { text: 'Michael Jackson', correct: true }, { text: 'Madonna' }, { text: 'Elvis Presley' }] },
      { text: 'Combien de notes différentes dans une gamme de do majeur ?', difficulty: 2, answers: [{ text: '5' }, { text: '7', correct: true }, { text: '8' }, { text: '12' }] },
      { text: 'Quel groupe a chanté « Hey Jude » ?', answers: [{ text: 'Rolling Stones' }, { text: 'The Beatles', correct: true }, { text: 'Queen' }, { text: 'U2' }] },
      { text: 'De quel pays est originaire le reggae ?', answers: [{ text: 'Jamaïque', correct: true }, { text: 'Cuba' }, { text: 'Brésil' }, { text: 'États-Unis' }] },
      { text: 'Quel duo français a produit « One More Time » ?', answers: [{ text: 'David Guetta' }, { text: 'Daft Punk', correct: true }, { text: 'Bob Sinclar' }, { text: 'Justice' }] },
    ],
  },
  {
    key: 'histoire',
    name: 'Histoire',
    color: '#B8860B',
    icon: '📜',
    questions: [
      { text: 'En quelle année est tombé le mur de Berlin ?', answers: [{ text: '1945' }, { text: '1961' }, { text: '1989', correct: true }, { text: '1991' }] },
      { text: 'Qui fut le premier empereur des Français ?', answers: [{ text: 'Louis XIV' }, { text: 'Napoléon Bonaparte', correct: true }, { text: 'Charlemagne' }, { text: 'Jules César' }] },
      { text: 'En quelle année s’est terminée la Seconde Guerre mondiale ?', answers: [{ text: '1918' }, { text: '1939' }, { text: '1945', correct: true }, { text: '1950' }] },
      { text: 'Quelle civilisation a construit les pyramides de Gizeh ?', answers: [{ text: 'Les Romains' }, { text: 'Les Grecs' }, { text: 'Les Égyptiens', correct: true }, { text: 'Les Mayas' }] },
      { text: 'Lesquels se sont déroulés au XXe siècle ?', type: M, difficulty: 2, answers: [{ text: 'Première Guerre mondiale', correct: true }, { text: 'Révolution française' }, { text: 'Premier pas sur la Lune', correct: true }, { text: 'Chute du mur de Berlin', correct: true }, { text: 'Découverte de l’Amérique' }] },
      { text: 'Qui a atteint l’Amérique en 1492 ?', answers: [{ text: 'Magellan' }, { text: 'Christophe Colomb', correct: true }, { text: 'Vasco de Gama' }, { text: 'James Cook' }] },
      { text: 'Quelle est la date de la prise de la Bastille ?', difficulty: 2, answers: [{ text: '14 juillet 1789', correct: true }, { text: '11 novembre 1918' }, { text: '8 mai 1945' }, { text: '1er mai 1886' }] },
      { text: 'Jeanne d’Arc est une héroïne de quelle guerre ?', difficulty: 2, answers: [{ text: 'La guerre de Cent Ans', correct: true }, { text: 'Les guerres de Religion' }, { text: 'La guerre de Troie' }, { text: 'La guerre de Sept Ans' }] },
      { text: 'Lesquels ont été rois de France ?', type: M, difficulty: 3, answers: [{ text: 'Louis XIV', correct: true }, { text: 'Henri IV', correct: true }, { text: 'Napoléon III' }, { text: 'François Ier', correct: true }, { text: 'Jules César' }] },
      { text: 'Quelle guerre opposa le Nord et le Sud des États-Unis ?', answers: [{ text: 'La guerre d’Indépendance' }, { text: 'La guerre de Sécession', correct: true }, { text: 'La guerre du Vietnam' }, { text: 'La guerre froide' }] },
      { text: 'En quelle année l’Homme a-t-il marché sur la Lune pour la 1re fois ?', answers: [{ text: '1957' }, { text: '1961' }, { text: '1969', correct: true }, { text: '1972' }] },
      { text: 'Quel roi de France est surnommé le « Roi-Soleil » ?', answers: [{ text: 'Louis XIII' }, { text: 'Louis XIV', correct: true }, { text: 'Louis XVI' }, { text: 'Henri IV' }] },
    ],
  },
  {
    key: 'geographie',
    name: 'Géographie',
    color: '#00A8A8',
    icon: '🌍',
    questions: [
      { text: 'Quelle est la capitale de l’Italie ?', answers: [{ text: 'Milan' }, { text: 'Rome', correct: true }, { text: 'Naples' }, { text: 'Turin' }] },
      { text: 'Quel fleuve est traditionnellement considéré comme le plus long du monde ?', difficulty: 2, answers: [{ text: 'L’Amazone' }, { text: 'Le Nil', correct: true }, { text: 'Le Mississippi' }, { text: 'Le Yangtsé' }] },
      { text: 'Lesquels sont des pays d’Europe ?', type: M, answers: [{ text: 'Portugal', correct: true }, { text: 'Maroc' }, { text: 'Pologne', correct: true }, { text: 'Égypte' }, { text: 'Grèce', correct: true }] },
      { text: 'Quelle est la plus haute montagne du monde ?', answers: [{ text: 'Le Mont Blanc' }, { text: 'Le K2' }, { text: 'L’Everest', correct: true }, { text: 'Le Kilimandjaro' }] },
      { text: 'Dans quel pays se trouve la tour Eiffel ?', answers: [{ text: 'France', correct: true }, { text: 'Italie' }, { text: 'Espagne' }, { text: 'Belgique' }] },
      { text: 'Quelle est la capitale du Japon ?', answers: [{ text: 'Pékin' }, { text: 'Séoul' }, { text: 'Tokyo', correct: true }, { text: 'Bangkok' }] },
      { text: 'Lesquels sont des océans ?', type: M, answers: [{ text: 'Pacifique', correct: true }, { text: 'Atlantique', correct: true }, { text: 'Méditerranée' }, { text: 'Indien', correct: true }, { text: 'Caspienne' }] },
      { text: 'Quel est le plus grand désert chaud du monde ?', difficulty: 2, answers: [{ text: 'Le Gobi' }, { text: 'Le Sahara', correct: true }, { text: 'Le Kalahari' }, { text: 'L’Atacama' }] },
      { text: 'Combien de pays composent l’Union européenne (2024) ?', difficulty: 2, answers: [{ text: '25' }, { text: '27', correct: true }, { text: '28' }, { text: '30' }] },
      { text: 'Quel pays a la forme d’une botte ?', answers: [{ text: 'Espagne' }, { text: 'Italie', correct: true }, { text: 'Grèce' }, { text: 'Portugal' }] },
      { text: 'Quelle est la capitale de l’Espagne ?', answers: [{ text: 'Barcelone' }, { text: 'Madrid', correct: true }, { text: 'Séville' }, { text: 'Valence' }] },
      { text: 'Lesquels sont des fleuves français ?', type: M, answers: [{ text: 'La Seine', correct: true }, { text: 'La Loire', correct: true }, { text: 'La Tamise' }, { text: 'Le Rhône', correct: true }, { text: 'Le Danube' }] },
    ],
  },
  {
    key: 'sciences',
    name: 'Sciences',
    color: '#0652DD',
    icon: '🔬',
    questions: [
      { text: 'Quel est le symbole chimique de l’eau ?', answers: [{ text: 'CO2' }, { text: 'H2O', correct: true }, { text: 'O2' }, { text: 'HO' }] },
      { text: 'Combien de planètes compte le système solaire ?', answers: [{ text: '7' }, { text: '8', correct: true }, { text: '9' }, { text: '10' }] },
      { text: 'Quelle est la vitesse de la lumière (approximative) ?', difficulty: 2, answers: [{ text: '3 000 km/s' }, { text: '30 000 km/s' }, { text: '300 000 km/s', correct: true }, { text: '3 000 000 km/s' }] },
      { text: 'Lesquelles sont des planètes du système solaire ?', type: M, answers: [{ text: 'Mars', correct: true }, { text: 'Jupiter', correct: true }, { text: 'Pluton' }, { text: 'Vénus', correct: true }, { text: 'La Lune' }] },
      { text: 'Quel organe pompe le sang dans le corps ?', answers: [{ text: 'Le poumon' }, { text: 'Le cœur', correct: true }, { text: 'Le foie' }, { text: 'Le rein' }] },
      { text: 'Combien d’os compte le corps humain adulte ?', difficulty: 2, answers: [{ text: '106' }, { text: '206', correct: true }, { text: '306' }, { text: '406' }] },
      { text: 'Quel gaz les plantes absorbent-elles pour la photosynthèse ?', answers: [{ text: 'L’oxygène' }, { text: 'Le dioxyde de carbone', correct: true }, { text: 'L’azote' }, { text: 'L’hydrogène' }] },
      { text: 'Où se trouve principalement l’ADN dans la cellule ?', difficulty: 2, answers: [{ text: 'Dans le noyau', correct: true }, { text: 'Dans la membrane' }, { text: 'Dans le cytoplasme' }, { text: 'Dans la paroi' }] },
      { text: 'Lesquels sont des métaux ?', type: M, answers: [{ text: 'Fer', correct: true }, { text: 'Cuivre', correct: true }, { text: 'Oxygène' }, { text: 'Or', correct: true }, { text: 'Hélium' }] },
      { text: 'Quelle est l’unité de mesure de la force ?', difficulty: 2, answers: [{ text: 'Le Joule' }, { text: 'Le Newton', correct: true }, { text: 'Le Watt' }, { text: 'Le Pascal' }] },
      { text: 'À quelle température l’eau bout-elle au niveau de la mer ?', answers: [{ text: '50 °C' }, { text: '90 °C' }, { text: '100 °C', correct: true }, { text: '120 °C' }] },
      { text: 'Quel scientifique a formulé la célèbre équation E=mc² ?', answers: [{ text: 'Isaac Newton' }, { text: 'Albert Einstein', correct: true }, { text: 'Charles Darwin' }, { text: 'Nikola Tesla' }] },
    ],
  },
  {
    key: 'jeux-video',
    name: 'Jeux vidéo',
    color: '#9B59B6',
    icon: '🎮',
    questions: [
      { text: 'Quel plombier moustachu est la mascotte de Nintendo ?', answers: [{ text: 'Mario', correct: true }, { text: 'Luigi' }, { text: 'Sonic' }, { text: 'Link' }] },
      { text: 'Dans quel jeu construit-on un monde avec des blocs ?', answers: [{ text: 'Fortnite' }, { text: 'Minecraft', correct: true }, { text: 'Tetris' }, { text: 'Roblox' }] },
      { text: 'Lesquelles sont des consoles Nintendo ?', type: M, answers: [{ text: 'Switch', correct: true }, { text: 'Game Boy', correct: true }, { text: 'PlayStation' }, { text: 'Wii', correct: true }, { text: 'Xbox' }] },
      { text: 'Quel est le hérisson bleu emblématique de SEGA ?', answers: [{ text: 'Sonic', correct: true }, { text: 'Tails' }, { text: 'Knuckles' }, { text: 'Shadow' }] },
      { text: 'Comment s’appelle le héros de « The Legend of Zelda » ?', answers: [{ text: 'Zelda' }, { text: 'Link', correct: true }, { text: 'Ganon' }, { text: 'Epona' }] },
      { text: 'Quel jeu « battle royale » est devenu extrêmement populaire en 2018 ?', answers: [{ text: 'Fortnite', correct: true }, { text: 'Minecraft' }, { text: 'FIFA' }, { text: 'Mario Kart' }] },
      { text: 'Lesquels sont des éditeurs de jeux vidéo ?', type: M, answers: [{ text: 'Nintendo', correct: true }, { text: 'Ubisoft', correct: true }, { text: 'Samsung' }, { text: 'Electronic Arts', correct: true }, { text: 'Ferrari' }] },
      { text: 'Quelle entreprise a créé la console PlayStation ?', answers: [{ text: 'Microsoft' }, { text: 'Sony', correct: true }, { text: 'Nintendo' }, { text: 'SEGA' }] },
      { text: 'Que mange principalement Pac-Man ?', answers: [{ text: 'Des pac-gommes', correct: true }, { text: 'Des pièces' }, { text: 'Des fantômes' }, { text: 'Des champignons' }] },
      { text: 'Quel jeu de tir est souvent abrégé « CS » ?', answers: [{ text: 'Call of Duty' }, { text: 'Counter-Strike', correct: true }, { text: 'Crysis' }, { text: 'Cyberpunk' }] },
      { text: '« Mario Kart » est un jeu de…', answers: [{ text: 'course', correct: true }, { text: 'combat' }, { text: 'football' }, { text: 'réflexion' }] },
      { text: 'De quelle entreprise provient la console Xbox ?', answers: [{ text: 'Microsoft', correct: true }, { text: 'Sony' }, { text: 'Nintendo' }, { text: 'Atari' }] },
    ],
  },
];

const POWERS: {
  key: PowerType;
  name: string;
  description: string;
  icon: string;
  needsTarget: boolean;
}[] = [
  { key: PowerType.STEAL_HALF, name: 'Vol', description: 'Prend la moitié des points d’un joueur ciblé.', icon: '🥷', needsTarget: true },
  { key: PowerType.DOUBLE_POINTS, name: 'Double', description: 'Multiplie tes points par 2 sur cette question.', icon: '✖️2️⃣', needsTarget: false },
  { key: PowerType.HIDE_TWO, name: 'Brouillard', description: 'Cache 2 mauvaises réponses à un joueur ciblé.', icon: '🌫️', needsTarget: true },
  { key: PowerType.REDUCE_TIME, name: 'Sablier', description: 'Réduit le temps du joueur ciblé à 5 secondes.', icon: '⏳', needsTarget: true },
];

async function main() {
  console.log('🌱 Seed QuizMaster…');

  await prisma.answer.deleteMany();
  await prisma.question.deleteMany();
  await prisma.category.deleteMany();
  await prisma.power.deleteMany();

  let totalQuestions = 0;
  for (const c of CATEGORIES) {
    const category = await prisma.category.create({
      data: { key: c.key, name: c.name, color: c.color, icon: c.icon },
    });
    for (const q of c.questions) {
      await prisma.question.create({
        data: {
          categoryId: category.id,
          text: q.text,
          type: q.type ?? QuestionType.SINGLE,
          difficulty: q.difficulty ?? 1,
          timeLimitSec: 10,
          points: 1000,
          answers: {
            create: q.answers.map((a, i) => ({
              text: a.text,
              isCorrect: a.correct ?? false,
              position: i,
            })),
          },
        },
      });
    }
    totalQuestions += c.questions.length;
    console.log(`  ✓ ${c.name} (${c.questions.length} questions)`);
  }

  for (const p of POWERS) {
    await prisma.power.create({ data: p });
  }
  console.log(`  ✓ ${POWERS.length} pouvoirs`);

  console.log(`✅ Seed terminé : ${CATEGORIES.length} catégories, ${totalQuestions} questions.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
