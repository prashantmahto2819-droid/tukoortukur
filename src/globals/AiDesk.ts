import type { GlobalConfig } from 'payload'
import { isAdmin, isLoggedIn } from '../access'

/** AI News Desk settings: on/off, which AI model writes drafts, budget limits, morning digest. */
export const AiDesk: GlobalConfig = {
  slug: 'ai-desk',
  label: 'AI Desk — settings',
  admin: {
    group: '🤖 AI News Desk',
    description:
      'API key yahan nahi likhi jaati. Cloudflare → Workers → tukoor-tukur → Settings → Variables and Secrets mein secret banayein: GEMINI_API_KEY (Google AI Studio), OPENAI_API_KEY, GROQ_API_KEY ya OPENROUTER_API_KEY. Key na ho to Cloudflare Workers AI se draft banega.',
  },
  access: { read: isLoggedIn, update: isAdmin },
  fields: [
    {
      type: 'row',
      fields: [
        { name: 'enabled', type: 'checkbox', defaultValue: true, label: '🟢 AI Desk chalu (band = sab ruk jaayega)', admin: { width: '50%' } },
        { name: 'autoFetch', type: 'checkbox', defaultValue: true, label: 'Srot apne aap padhein (har minute cron)', admin: { width: '50%' } },
      ],
    },
    {
      type: 'tabs',
      tabs: [
        {
          label: '🧠 AI model',
          fields: [
            {
              name: 'provider',
              type: 'select',
              defaultValue: 'gemini',
              label: 'Draft kaun likhe',
              options: [
                { label: 'Google Gemini (GEMINI_API_KEY)', value: 'gemini' },
                { label: 'OpenAI / ChatGPT API (OPENAI_API_KEY)', value: 'openai' },
                { label: 'Groq — tez, free tier (GROQ_API_KEY)', value: 'groq' },
                { label: 'OpenRouter — kai model ek key se (OPENROUTER_API_KEY)', value: 'openrouter' },
                { label: 'Cloudflare Workers AI (bina key)', value: 'workers-ai' },
              ],
            },
            {
              type: 'row',
              fields: [
                { name: 'geminiModel', type: 'text', defaultValue: 'gemini-3.1-flash-lite', label: 'Gemini model (sasta, roz ke draft)', admin: { width: '50%' } },
                {
                  name: 'geminiStrongModel',
                  type: 'text',
                  defaultValue: 'gemini-3-flash-preview',
                  label: 'Gemini model ("behtar draft" button)',
                  admin: { width: '50%' },
                },
              ],
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'openaiModel',
                  type: 'text',
                  label: 'OpenAI model id',
                  admin: { width: '50%', description: 'OpenAI dashboard mein model ka naam dekhkar likhein (jaise koi "mini" model).' },
                },
                {
                  name: 'workersModel',
                  type: 'text',
                  defaultValue: '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
                  label: 'Workers AI model (backup)',
                  admin: { width: '50%' },
                },
              ],
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'groqModel',
                  type: 'text',
                  defaultValue: 'llama-3.3-70b-versatile',
                  label: 'Groq model id',
                  admin: { width: '50%', description: 'console.groq.com → Models mein jo naam dikhe wahi likhein.' },
                },
                {
                  name: 'openrouterModel',
                  type: 'text',
                  label: 'OpenRouter model id',
                  admin: { width: '50%', description: 'openrouter.ai/models se copy karein, jaise "google/gemini-…" ya ":free" wala koi model.' },
                },
              ],
            },
            {
              name: 'fallbackToWorkers',
              type: 'checkbox',
              defaultValue: true,
              label: 'Chuna hua model fail ho (key nahi, limit poori) to Cloudflare Workers AI se likhein',
            },
            {
              type: 'collapsible',
              label: 'Cloudflare AI Gateway (optional — kharch/log ek jagah, cache)',
              admin: { initCollapsed: true },
              fields: [
                {
                  type: 'row',
                  fields: [
                    { name: 'gatewayAccountId', type: 'text', label: 'Cloudflare Account ID', admin: { width: '50%' } },
                    { name: 'gatewayId', type: 'text', label: 'Gateway naam', admin: { width: '50%' } },
                  ],
                },
              ],
            },
            {
              name: 'prices',
              type: 'array',
              label: 'Model ki keemat (USD per 10 lakh tokens) — kharch ke andaaze ke liye',
              admin: {
                initCollapsed: true,
                description: 'Khaali chhodenge to jaani-pehchani keemat (Oct 2026) li jaayegi. Keemat badle to yahan likhein.',
              },
              fields: [
                {
                  type: 'row',
                  fields: [
                    { name: 'model', type: 'text', required: true, admin: { width: '50%' } },
                    { name: 'inPerM', type: 'number', required: true, label: 'Input', admin: { width: '25%' } },
                    { name: 'outPerM', type: 'number', required: true, label: 'Output', admin: { width: '25%' } },
                  ],
                },
              ],
            },
            { name: 'usdInr', type: 'number', defaultValue: 88, label: '1 USD = ₹' },
          ],
        },
        {
          label: '💰 Budget',
          fields: [
            {
              type: 'row',
              fields: [
                { name: 'dailyDraftLimit', type: 'number', defaultValue: 60, min: 0, label: 'Roz zyada se zyada AI draft', admin: { width: '50%' } },
                { name: 'monthlyBudgetUsd', type: 'number', defaultValue: 15, min: 0, label: 'Mahine ka budget (USD)', admin: { width: '50%' } },
              ],
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'autoDraftTop',
                  type: 'number',
                  defaultValue: 0,
                  min: 0,
                  max: 30,
                  label: 'Kitne top sujhav ka draft apne aap banein',
                  admin: { width: '50%', description: '0 = sirf button dabane par (sabse kam kharch).' },
                },
                { name: 'wordTarget', type: 'number', defaultValue: 300, min: 120, max: 900, label: 'Draft ki lambai (shabd)', admin: { width: '50%' } },
              ],
            },
          ],
        },
        {
          label: '📬 Subah ka digest',
          fields: [
            { name: 'digestEnabled', type: 'checkbox', defaultValue: true, label: 'Roz subah top sujhav email + staff alert' },
            { name: 'digestHour', type: 'number', defaultValue: 7, min: 0, max: 23, label: 'Kitne baje (IST, 0–23)' },
            { name: 'digestEmails', type: 'text', label: 'Kise bhejein (email, comma se alag)' },
            { name: 'lastDigestDate', type: 'text', admin: { hidden: true } },
          ],
        },
        {
          label: '⚙️ Advanced',
          fields: [
            {
              type: 'row',
              fields: [
                {
                  name: 'clusterCosine',
                  type: 'number',
                  defaultValue: 0.8,
                  min: 0.5,
                  max: 0.99,
                  label: 'Ek hi khabar maanne ki seema (AI, 0.5–0.99)',
                  admin: { width: '50%', step: 0.01 },
                },
                {
                  name: 'clusterWords',
                  type: 'number',
                  defaultValue: 0.45,
                  min: 0.2,
                  max: 0.95,
                  label: 'Shabd-milan seema (AI na ho to)',
                  admin: { width: '50%', step: 0.01 },
                },
              ],
            },
          ],
        },
      ],
    },
  ],
}
