import type { Metadata } from 'next'
import { SectionHead, StoryGrid } from '@/components/Cards'
import { listStories } from '@/lib/queries'

export const metadata: Metadata = {
  title: 'वेब स्टोरीज़ — फ़ोटो में ख़बरें',
  description: 'तस्वीरों में देखिए आज की बड़ी और वायरल ख़बरें।',
  alternates: { canonical: '/web-stories' },
}

export default async function StoriesPage() {
  const stories = await listStories(60)
  return (
    <div className="wrap" style={{ padding: '20px 16px 40px' }}>
      <SectionHead title="वेब स्टोरीज़" icon="📸" />
      <h1 className="sr-only">वेब स्टोरीज़</h1>
      {stories.length ? <StoryGrid stories={stories} /> : <p className="empty">अभी कोई स्टोरी नहीं है।</p>}
    </div>
  )
}
