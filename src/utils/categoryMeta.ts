export interface CategoryVisual {
  emoji: string;
  bgClass: string;
  textClass: string;
  barColor: string;
}

export function getCategoryVisual(
  category: string,
  isIncome = false
): CategoryVisual {
  if (isIncome) {
    return {
      emoji: category.toLowerCase().includes('зарплат') ? '💼' : '💰',
      bgClass: 'bg-[#D5F8E8]',
      textClass: 'text-[#059669]',
      barColor: '#059669',
    };
  }

  const normalized = category.toLowerCase();
  if (normalized.includes('продукт')) {
    return {
      emoji: '🛒',
      bgClass: 'bg-[#FFF3C4]',
      textClass: 'text-[#92400E]',
      barColor: '#F59E0B',
    };
  }
  if (normalized.includes('транспорт')) {
    return {
      emoji: '🚘',
      bgClass: 'bg-[#E5F0FF]',
      textClass: 'text-[#2563EB]',
      barColor: '#2563EB',
    };
  }
  if (normalized.includes('ресторан') || normalized.includes('кафе')) {
    return {
      emoji: '☕',
      bgClass: 'bg-[#FFEDD5]',
      textClass: 'text-[#C2410C]',
      barColor: '#EA580C',
    };
  }
  if (normalized.includes('покуп')) {
    return {
      emoji: '🛍️',
      bgClass: 'bg-[#FCE7F3]',
      textClass: 'text-[#BE185D]',
      barColor: '#DB2777',
    };
  }
  if (normalized.includes('здоров')) {
    return {
      emoji: '❤️',
      bgClass: 'bg-[#FFE4E6]',
      textClass: 'text-[#E11D48]',
      barColor: '#E11D48',
    };
  }
  if (normalized.includes('розваг')) {
    return {
      emoji: '🎮',
      bgClass: 'bg-[#F2E9FF]',
      textClass: 'text-[#7C3AED]',
      barColor: '#7C3AED',
    };
  }
  if (normalized.includes('освіт')) {
    return {
      emoji: '🎓',
      bgClass: 'bg-[#E0F2FE]',
      textClass: 'text-[#0369A1]',
      barColor: '#0284C7',
    };
  }
  if (normalized.includes('дім')) {
    return {
      emoji: '🏠',
      bgClass: 'bg-[#E8F4EE]',
      textClass: 'text-[#1D4D3E]',
      barColor: '#1D4D3E',
    };
  }

  return {
    emoji: '•••',
    bgClass: 'bg-[#F1F5F9]',
    textClass: 'text-[#475569]',
    barColor: '#64748B',
  };
}
