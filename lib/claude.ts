import { getApiKey } from '@/lib/api-key'

/**
 * Process receipt image using Claude Vision API via our API route.
 * The user's Anthropic API key (stored in localStorage) is sent to the
 * server route as a header — the server forwards it to Anthropic.
 */
export async function processReceiptWithClaude(
  base64Image: string,
  categories: string[]
): Promise<{
  items: Array<{
    name: string
    price: number
    quantity: number
    category: string
  }>
  payment_card: string | null
  receipt_date: string | null
}> {
  const apiKey = getApiKey()
  if (!apiKey) {
    throw new Error('No Anthropic API key set. Open Settings to add one.')
  }

  const response = await fetch('/api/process-receipt', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-anthropic-api-key': apiKey,
    },
    body: JSON.stringify({
      image: base64Image,
      categories,
    }),
  })

  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.error || 'Failed to process receipt')
  }

  const data = await response.json()
  return {
    items: data.items,
    payment_card: data.payment_card,
    receipt_date: data.receipt_date,
  }
}
