/**
 * Tukoor Tukur ki standard category list (menu ka kram isi se).
 * Dashboard ka "Categories vyavasthit karein" button inhe banata / kram mein lagata hai.
 * Editor ne jo naam badla hai use nahi chheda jaata; nayi categories sirf jodi jaati hain.
 */
export type StdCat = {
  name: string
  nameEn: string
  slug: string
  icon: string
  color: string
  parent?: string
  menu?: boolean
  home?: boolean
  description?: string
}

export const STANDARD_CATEGORIES: StdCat[] = [
  { name: 'देश', nameEn: 'India', slug: 'india', icon: '🇮🇳', color: '#F97316', menu: true, home: true },
  { name: 'राज्य', nameEn: 'States', slug: 'states', icon: '🗺️', color: '#EA580C', menu: true, home: true },
  { name: 'छत्तीसगढ़', nameEn: 'Chhattisgarh', slug: 'chhattisgarh', icon: '📍', color: '#EA580C', parent: 'states' },
  { name: 'बिहार', nameEn: 'Bihar', slug: 'bihar', icon: '📍', color: '#EA580C', parent: 'states' },
  { name: 'उत्तर प्रदेश', nameEn: 'Uttar Pradesh', slug: 'uttar-pradesh', icon: '📍', color: '#EA580C', parent: 'states' },
  { name: 'झारखंड', nameEn: 'Jharkhand', slug: 'jharkhand', icon: '📍', color: '#EA580C', parent: 'states' },
  { name: 'दिल्ली-NCR', nameEn: 'Delhi NCR', slug: 'delhi-ncr', icon: '📍', color: '#EA580C', parent: 'states' },
  { name: 'मध्य प्रदेश', nameEn: 'Madhya Pradesh', slug: 'madhya-pradesh', icon: '📍', color: '#EA580C', parent: 'states' },
  { name: 'राजस्थान', nameEn: 'Rajasthan', slug: 'rajasthan', icon: '📍', color: '#EA580C', parent: 'states' },
  { name: 'राजनीति', nameEn: 'Politics', slug: 'politics', icon: '🏛️', color: '#7C3AED', menu: true, home: true },
  { name: 'विदेश', nameEn: 'World', slug: 'world', icon: '🌍', color: '#0EA5E9', menu: true, home: true },
  { name: 'क्राइम', nameEn: 'Crime', slug: 'crime', icon: '🚨', color: '#B91C1C', menu: true, home: true },
  { name: 'खेल', nameEn: 'Sports', slug: 'sports', icon: '🏏', color: '#16A34A', menu: true, home: true },
  { name: 'क्रिकेट', nameEn: 'Cricket', slug: 'cricket', icon: '🏏', color: '#16A34A', parent: 'sports' },
  { name: 'फुटबॉल', nameEn: 'Football', slug: 'football', icon: '⚽', color: '#16A34A', parent: 'sports' },
  { name: 'मनोरंजन', nameEn: 'Entertainment', slug: 'entertainment', icon: '🎬', color: '#DB2777', menu: true, home: true },
  { name: 'बिज़नेस', nameEn: 'Business', slug: 'business', icon: '💹', color: '#CA8A04', menu: true, home: true },
  { name: 'टेक', nameEn: 'Tech', slug: 'tech', icon: '📱', color: '#8B5CF6', menu: true, home: true },
  { name: 'हेल्थ', nameEn: 'Health', slug: 'health', icon: '🩺', color: '#14B8A6', menu: true, home: true },
  { name: 'साइंस', nameEn: 'Science', slug: 'science', icon: '🔬', color: '#6366F1', home: true },
  { name: 'नौकरी-शिक्षा', nameEn: 'Jobs & Education', slug: 'jobs-education', icon: '🎓', color: '#2563EB', menu: true, home: true },
  { name: 'लाइफस्टाइल', nameEn: 'Lifestyle', slug: 'lifestyle', icon: '✨', color: '#EA580C', home: true },
  { name: 'धर्म', nameEn: 'Religion', slug: 'religion', icon: '🪔', color: '#D97706', home: true },
  { name: 'मौसम', nameEn: 'Weather', slug: 'weather', icon: '🌦️', color: '#0284C7' },
  { name: 'वायरल', nameEn: 'Viral', slug: 'viral', icon: '🔥', color: '#E11D2E', menu: true, home: true },
  {
    name: 'विचार',
    nameEn: 'Opinion',
    slug: 'opinion',
    icon: '🖋️',
    color: '#475569',
    menu: true,
    description: 'स्तंभकारों और लेखकों के विचार। ये लेखकों के निजी विचार हैं।',
  },
]
