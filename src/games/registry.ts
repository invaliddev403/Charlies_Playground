export interface GameMeta {
  id: string
  title: string
  /** One short line a 6 year old can recognize (the grown-up reads it aloud). */
  subtitle: string
  icon: string
  /** What the game quietly practices, for the grown-up choosing it. */
  skills: string
}

export const GAMES: GameMeta[] = [
  {
    id: 'count',
    title: 'Count It!',
    subtitle: 'Tap and count',
    icon: '🔢',
    skills: 'One-to-one counting, number recognition, adding to 5',
  },
  {
    id: 'letters',
    title: 'Letters & Words',
    subtitle: 'First sounds',
    icon: '🔤',
    skills: 'Letter names, upper and lower case, beginning sounds',
  },
  {
    id: 'patterns',
    title: 'What Comes Next?',
    subtitle: 'Shapes and patterns',
    icon: '🔺',
    skills: 'Pattern rules, shape names, color names',
  },
  {
    id: 'colors',
    title: 'Colors',
    subtitle: 'Names and mixing',
    icon: '🎨',
    skills: 'Color names, reading color words, paint mixing',
  },
  {
    id: 'coloring',
    title: 'Coloring Book',
    subtitle: 'Fill it in',
    icon: '🖍️',
    skills: 'Fine motor practice, choice making, own pace play',
  },
]

export function gameById(id: string): GameMeta | undefined {
  return GAMES.find((game) => game.id === id)
}
