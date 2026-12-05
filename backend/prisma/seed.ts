/**
 * Seed QuizMaster — catégories, questions d'exemple (dont à réponses multiples)
 * et pouvoirs. Idempotent : vide puis recrée le catalogue.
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

const CATEGORIES: SeedCategory[] = [
  {
    key: 'culture',
    name: 'Culture générale',
    color: '#6C5CE7',
    icon: '🧠',
    questions: [
      {
        text: 'Combien de côtés possède un hexagone ?',
        answers: [
          { text: '5' },
          { text: '6', correct: true },
          { text: '7' },
          { text: '8' },
        ],
      },
      {
        text: 'Quelle est la capitale de l’Australie ?',
        answers: [
          { text: 'Sydney' },
          { text: 'Melbourne' },
          { text: 'Canberra', correct: true },
          { text: 'Perth' },
        ],
      },
      {
        text: 'Parmi ces éléments, lesquels sont des gaz nobles ?',
        type: QuestionType.MULTIPLE,
        difficulty: 2,
        answers: [
          { text: 'Hélium', correct: true },
          { text: 'Oxygène' },
          { text: 'Néon', correct: true },
          { text: 'Argon', correct: true },
          { text: 'Azote' },
        ],
      },
      {
        text: 'En quelle année a eu lieu la Révolution française ?',
        answers: [
          { text: '1789', correct: true },
          { text: '1815' },
          { text: '1492' },
          { text: '1914' },
        ],
      },
    ],
  },
  {
    key: 'cinema',
    name: 'Cinéma',
    color: '#E17055',
    icon: '🎬',
    questions: [
      {
        text: 'Qui a réalisé le film « Pulp Fiction » ?',
        answers: [
          { text: 'Martin Scorsese' },
          { text: 'Quentin Tarantino', correct: true },
          { text: 'Steven Spielberg' },
          { text: 'Christopher Nolan' },
        ],
      },
      {
        text: 'Lesquels de ces films font partie de la trilogie « Le Seigneur des Anneaux » ?',
        type: QuestionType.MULTIPLE,
        difficulty: 2,
        answers: [
          { text: 'La Communauté de l’Anneau', correct: true },
          { text: 'Le Hobbit' },
          { text: 'Les Deux Tours', correct: true },
          { text: 'Le Retour du Roi', correct: true },
        ],
      },
      {
        text: 'Quel acteur incarne Iron Man dans l’univers Marvel ?',
        answers: [
          { text: 'Chris Evans' },
          { text: 'Robert Downey Jr.', correct: true },
          { text: 'Chris Hemsworth' },
          { text: 'Mark Ruffalo' },
        ],
      },
      {
        text: 'Quel film a remporté l’Oscar du meilleur film en 2020 ?',
        difficulty: 3,
        answers: [
          { text: '1917' },
          { text: 'Joker' },
          { text: 'Parasite', correct: true },
          { text: 'Once Upon a Time in Hollywood' },
        ],
      },
    ],
  },
  {
    key: 'dessins-animes',
    name: 'Dessins animés',
    color: '#00B894',
    icon: '🦸',
    questions: [
      {
        text: 'Dans quelle ville habite SpongeBob (Bob l’éponge) ?',
        answers: [
          { text: 'Bikini Bottom', correct: true },
          { text: 'Atlantis' },
          { text: 'Springfield' },
          { text: 'Gotham' },
        ],
      },
      {
        text: 'Quels personnages font partie des Simpson ?',
        type: QuestionType.MULTIPLE,
        answers: [
          { text: 'Bart', correct: true },
          { text: 'Stewie' },
          { text: 'Lisa', correct: true },
          { text: 'Maggie', correct: true },
          { text: 'Peter' },
        ],
      },
      {
        text: 'Quel est le meilleur ami de Mickey Mouse ?',
        answers: [
          { text: 'Donald Duck', correct: true },
          { text: 'Goofy' },
          { text: 'Pluto' },
          { text: 'Dingo' },
        ],
      },
      {
        text: 'Dans « La Reine des Neiges », comment s’appelle la sœur d’Elsa ?',
        answers: [
          { text: 'Anna', correct: true },
          { text: 'Raiponce' },
          { text: 'Mérida' },
          { text: 'Vaiana' },
        ],
      },
    ],
  },
  {
    key: 'sport',
    name: 'Sport',
    color: '#0984E3',
    icon: '⚽',
    questions: [
      {
        text: 'Combien de joueurs composent une équipe de football sur le terrain ?',
        answers: [
          { text: '9' },
          { text: '10' },
          { text: '11', correct: true },
          { text: '12' },
        ],
      },
      {
        text: 'Quels pays ont déjà remporté la Coupe du Monde de football ?',
        type: QuestionType.MULTIPLE,
        difficulty: 2,
        answers: [
          { text: 'France', correct: true },
          { text: 'Pays-Bas' },
          { text: 'Brésil', correct: true },
          { text: 'Argentine', correct: true },
          { text: 'Portugal' },
        ],
      },
      {
        text: 'Dans quel sport pratique-t-on un « smash » et un « service » ?',
        type: QuestionType.MULTIPLE,
        answers: [
          { text: 'Tennis', correct: true },
          { text: 'Football' },
          { text: 'Badminton', correct: true },
          { text: 'Volley-ball', correct: true },
        ],
      },
      {
        text: 'Tous les combien d’années ont lieu les Jeux Olympiques d’été ?',
        answers: [
          { text: '2 ans' },
          { text: '3 ans' },
          { text: '4 ans', correct: true },
          { text: '5 ans' },
        ],
      },
    ],
  },
  {
    key: 'politique',
    name: 'Politique',
    color: '#D63031',
    icon: '🏛️',
    questions: [
      {
        text: 'Quelle est la durée d’un mandat présidentiel en France (depuis 2002) ?',
        answers: [
          { text: '4 ans' },
          { text: '5 ans', correct: true },
          { text: '6 ans' },
          { text: '7 ans' },
        ],
      },
      {
        text: 'Où siège l’Assemblée nationale française ?',
        answers: [
          { text: 'Palais Bourbon', correct: true },
          { text: 'Palais du Luxembourg' },
          { text: 'Palais de l’Élysée' },
          { text: 'Hôtel Matignon' },
        ],
      },
      {
        text: 'Lesquels de ces pays sont membres permanents du Conseil de sécurité de l’ONU ?',
        type: QuestionType.MULTIPLE,
        difficulty: 3,
        answers: [
          { text: 'France', correct: true },
          { text: 'Allemagne' },
          { text: 'Chine', correct: true },
          { text: 'États-Unis', correct: true },
          { text: 'Inde' },
        ],
      },
      {
        text: 'Qui est le chef du gouvernement en France ?',
        answers: [
          { text: 'Le Président' },
          { text: 'Le Premier ministre', correct: true },
          { text: 'Le Président du Sénat' },
          { text: 'Le Maire de Paris' },
        ],
      },
    ],
  },
  {
    key: 'musique',
    name: 'Musique',
    color: '#E84393',
    icon: '🎵',
    questions: [
      {
        text: 'Quel groupe a chanté « Bohemian Rhapsody » ?',
        answers: [
          { text: 'The Beatles' },
          { text: 'Queen', correct: true },
          { text: 'Rolling Stones' },
          { text: 'Pink Floyd' },
        ],
      },
      {
        text: 'Lesquels de ces artistes sont français ?',
        type: QuestionType.MULTIPLE,
        answers: [
          { text: 'Daft Punk', correct: true },
          { text: 'David Guetta', correct: true },
          { text: 'Coldplay' },
          { text: 'Stromae' },
          { text: 'Édith Piaf', correct: true },
        ],
      },
      {
        text: 'Combien de cordes possède une guitare classique standard ?',
        answers: [
          { text: '4' },
          { text: '5' },
          { text: '6', correct: true },
          { text: '7' },
        ],
      },
      {
        text: 'Quel instrument possède des touches noires et blanches ?',
        answers: [
          { text: 'Piano', correct: true },
          { text: 'Violon' },
          { text: 'Trompette' },
          { text: 'Batterie' },
        ],
      },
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
  {
    key: PowerType.STEAL_HALF,
    name: 'Vol',
    description: 'Prend la moitié des points d’un joueur ciblé.',
    icon: '🥷',
    needsTarget: true,
  },
  {
    key: PowerType.DOUBLE_POINTS,
    name: 'Double',
    description: 'Multiplie tes points par 2 sur cette question.',
    icon: '✖️2️⃣',
    needsTarget: false,
  },
  {
    key: PowerType.HIDE_TWO,
    name: 'Brouillard',
    description: 'Cache 2 mauvaises réponses à un joueur ciblé.',
    icon: '🌫️',
    needsTarget: true,
  },
  {
    key: PowerType.REDUCE_TIME,
    name: 'Sablier',
    description: 'Réduit le temps du joueur ciblé à 5 secondes.',
    icon: '⏳',
    needsTarget: true,
  },
];

async function main() {
  console.log('🌱 Seed QuizMaster…');

  // Nettoyage du catalogue (pas des parties)
  await prisma.answer.deleteMany();
  await prisma.question.deleteMany();
  await prisma.category.deleteMany();
  await prisma.power.deleteMany();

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
    console.log(`  ✓ ${c.name} (${c.questions.length} questions)`);
  }

  for (const p of POWERS) {
    await prisma.power.create({ data: p });
  }
  console.log(`  ✓ ${POWERS.length} pouvoirs`);

  const total = await prisma.question.count();
  console.log(`✅ Seed terminé : ${CATEGORIES.length} catégories, ${total} questions.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
