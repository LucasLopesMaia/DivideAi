export type Category = { id: string; label: string; emoji: string; color: string; keywords: string[] };

export const CATEGORIES: Category[] = [
  {
    id: 'food',
    label: 'Comida',
    emoji: '🍔',
    color: '#FF7A59',
    keywords: ['almoço', 'almoco', 'jantar', 'janta', 'restaurante', 'lanche', 'pizza', 'hamburguer', 'burger', 'açaí', 'acai', 'sorvete', 'padaria', 'café', 'cafe', 'ifood', 'comida', 'churrasco', 'peixe', 'sushi', 'pastel', 'quiosque'],
  },
  {
    id: 'drinks',
    label: 'Bebida',
    emoji: '🍻',
    color: '#FFB703',
    keywords: ['cerveja', 'breja', 'bar', 'drink', 'caipirinha', 'vinho', 'bebida', 'balada', 'gelo', 'chopp', 'chope', 'whisky', 'vodka'],
  },
  {
    id: 'market',
    label: 'Mercado',
    emoji: '🛒',
    color: '#19C6A0',
    keywords: ['mercado', 'supermercado', 'feira', 'compras', 'hortifruti', 'atacadão', 'atacadao', 'carvão', 'carvao'],
  },
  {
    id: 'transport',
    label: 'Transporte',
    emoji: '🚗',
    color: '#3BA8FF',
    keywords: ['uber', '99', 'táxi', 'taxi', 'gasolina', 'combustível', 'combustivel', 'pedágio', 'pedagio', 'estacionamento', 'ônibus', 'onibus', 'passagem', 'voo', 'avião', 'aviao', 'balsa', 'metrô', 'metro', 'aluguel carro', 'posto'],
  },
  {
    id: 'stay',
    label: 'Hospedagem',
    emoji: '🏠',
    color: '#8E44EC',
    keywords: ['airbnb', 'hotel', 'pousada', 'hostel', 'casa', 'aluguel', 'hospedagem', 'diária', 'diaria', 'camping'],
  },
  {
    id: 'fun',
    label: 'Passeio',
    emoji: '🎟️',
    color: '#FF4FA3',
    keywords: ['ingresso', 'passeio', 'barco', 'trilha', 'show', 'museu', 'parque', 'cinema', 'festa', 'guia', 'tour', 'mergulho', 'escuna'],
  },
  {
    id: 'shopping',
    label: 'Compras',
    emoji: '🛍️',
    color: '#E85D75',
    keywords: ['presente', 'roupa', 'loja', 'farmácia', 'farmacia', 'protetor', 'souvenir', 'lembrancinha'],
  },
  { id: 'other', label: 'Outros', emoji: '✨', color: '#6B6390', keywords: [] },
];

export function getCategory(id: string | undefined | null): Category {
  return CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[CATEGORIES.length - 1];
}

/** Guesses a category from the description, e.g. "Uber pro centro" -> transport */
export function guessCategory(description: string): string | null {
  const text = ` ${description.toLowerCase()} `;
  for (const c of CATEGORIES) {
    for (const k of c.keywords) {
      const re = new RegExp(`(^|[^a-zà-ú0-9])${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}s?([^a-zà-ú0-9]|$)`);
      if (re.test(text)) return c.id;
    }
  }
  return null;
}
