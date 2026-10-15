/** Shapes shared by the slider resolver (server) and the slider component (browser). */
export type SlideImg = { src: string; srcSet?: string; w?: number; h?: number; alt: string }

export type SlideData = {
  id: string
  img?: SlideImg
  mImg?: { src: string }
  thumb?: string
  video?: string
  badge?: string
  title?: string
  text?: string
  href?: string
  buttons: { label: string; href: string; alt?: boolean }[]
}

export type SliderEffect = 'slide' | 'fade' | 'kenburns' | 'cards'
export type SliderData = {
  id: string
  name: string
  effect: SliderEffect
  aspect: string
  mAspect: string
  autoplay: boolean
  interval: number
  speed: number
  arrows: boolean
  dots: boolean
  progress: boolean
  thumbs: boolean
  counter: boolean
  loop: boolean
  pauseOnHover: boolean
  textPos: 'bottom-left' | 'bottom-center' | 'center' | 'middle-left'
  overlay: 'none' | 'soft' | 'dark' | 'gradient' | 'brand'
  textAnim: 'rise' | 'fade' | 'zoom' | 'none'
  rounded: boolean
  accent: string
  slides: SlideData[]
}
