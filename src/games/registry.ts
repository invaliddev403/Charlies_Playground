export type GameId = 'count' | 'letters' | 'patterns' | 'colors' | 'coloring'

export interface GameMeta {
  id: GameId
  title: string
  /** One short line a 6 year old can recognize (the grown-up reads it aloud). */
  subtitle: string
  /** What the game quietly practices, for the grown-up choosing it. */
  skills: string
}

export const GAMES: GameMeta[] = [
  {
    id: 'count',
    title: 'Count It!',
    subtitle: 'Tap and count',
    skills: 'One-to-one counting, number recognition, adding to 5',
  },
  {
    id: 'letters',
    title: 'Letters & Words',
    subtitle: 'First sounds',
    skills: 'Letter names, upper and lower case, beginning sounds',
  },
  {
    id: 'patterns',
    title: 'What Comes Next?',
    subtitle: 'Shapes and patterns',
    skills: 'Pattern rules, shape names, color names',
  },
  {
    id: 'colors',
    title: 'Colors',
    subtitle: 'Names and mixing',
    skills: 'Color names, reading color words, paint mixing',
  },
  {
    id: 'coloring',
    title: 'Coloring Book',
    subtitle: 'Fill it in',
    skills: 'Fine motor practice, choice making, own pace play',
  },
]

export function gameById(id: string): GameMeta | undefined {
  return GAMES.find((game) => game.id === id)
}
