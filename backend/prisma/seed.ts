/**
 * Seed QuizMaster — charge les catégories/questions depuis prisma/questions/*.json
 * et insère les pouvoirs. Idempotent : vide puis recrée le catalogue.
 *
 * Chaque fichier prisma/questions/<key>.json :
 *   { "key", "name", "color", "icon", "questions": [
 *       { "text", "type"?: "SINGLE"|"MULTIPLE", "difficulty"?: 1..3,
 *         "answers": [ { "text", "correct"?: true } ] } ] }
 *
 * Lancer : npm run seed
 */
import { PrismaClient, QuestionType, PowerType } from '@prisma/client';
import { readFileSync, readdirSync, existsSync } from 'fs';
import { join } from 'path';

const prisma = new PrismaClient();
const QUESTIONS_DIR = join(__dirname, 'questions');

interface SeedAnswer {
  text: string;
  correct?: boolean;
}
interface SeedQuestion {
  text: string;
  type?: 'SINGLE' | 'MULTIPLE';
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

function loadCategories(): SeedCategory[] {
  if (!existsSync(QUESTIONS_DIR)) {
    throw new Error(`Dossier introuvable : ${QUESTIONS_DIR}`);
  }
  const files = readdirSync(QUESTIONS_DIR)
    .filter((f) => f.endsWith('.json'))
    .sort();
  return files.map((f) => {
    const raw = readFileSync(join(QUESTIONS_DIR, f), 'utf8');
    const cat = JSON.parse(raw) as SeedCategory;
    if (!cat.key || !Array.isArray(cat.questions)) {
      throw new Error(`Fichier catégorie invalide : ${f}`);
    }
    return cat;
  });
}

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

  const categories = loadCategories();

  await prisma.answer.deleteMany();
  await prisma.question.deleteMany();
  await prisma.category.deleteMany();
  await prisma.power.deleteMany();

  let total = 0;
  for (const c of categories) {
    const category = await prisma.category.create({
      data: { key: c.key, name: c.name, color: c.color, icon: c.icon },
    });
    // Insertion en lot pour la performance (beaucoup de questions)
    for (const q of c.questions) {
      await prisma.question.create({
        data: {
          categoryId: category.id,
          text: q.text,
          type: q.type === 'MULTIPLE' ? QuestionType.MULTIPLE : QuestionType.SINGLE,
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
    total += c.questions.length;
    console.log(`  ✓ ${c.name} (${c.questions.length} questions)`);
  }

  for (const p of POWERS) {
    await prisma.power.create({ data: p });
  }
  console.log(`  ✓ ${POWERS.length} pouvoirs`);
  console.log(`✅ Seed terminé : ${categories.length} catégories, ${total} questions.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
