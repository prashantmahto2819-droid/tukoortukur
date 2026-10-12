import type { Metadata } from 'next'
import { SectionHead, StoryGrid } from '@/components/Cards'
import { alternatesFor, getLang, t } from '@/lib/i18n'
import { listStories } from '@/lib/queries'

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang()
  return lang === 'en'
    ? { title: 'Web Stories — news in pictures', description: "Today's big and viral stories in pictures.", alternates: alternatesFor(lang, '/web-stories') }
    : { title: 'वेब स्टोरीज़ — फ़ोटो में ख़बरें', description: 'तस्वीरों में देखिए आज की बड़ी और वायरल ख़बरें।', alternates: alternatesFor(lang, '/web-stories') }
}

export default async function StoriesPage() {
  const [stories, lang] = await Promise.all([listStories(60), getLang()])
  return (
    <div className="wrap" style={{ padding: '22px 16px 44px' }}>
      <h1 className="sr-only">{t(lang, 'webStoriesTitle')}</h1>
      <SectionHead title={t(lang, 'webStoriesTitle')} icon="📸" />
      {stories.length ? <StoryGrid stories={stories} /> : <p className="empty">{t(lang, 'noStories')}</p>}
    </div>
  )
}
