import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/supabase/admin'
import { transcribeAudio } from '@/lib/ai'

export async function POST(req: NextRequest) {
  try {
    // Réservé à l'administrateur (chaque transcription consomme la clé IA)
    if (!(await requireAdmin())) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

    // Get audio file from incoming request
    const formData = await req.formData()
    const audioFile = formData.get('audio') as File | null
    if (!audioFile) {
      return NextResponse.json({ error: 'No audio file' }, { status: 400 })
    }
    if (audioFile.size > 4 * 1024 * 1024) return NextResponse.json({ error: 'Fichier audio trop lourd (4 Mo max.)' }, { status: 400 })

    // Transcription (Whisper ou Gemini selon AI_PROVIDER) : français, arabe ou darija
    const text = await transcribeAudio(audioFile)
    return NextResponse.json({ text })

  } catch (error) {
    console.error('Transcription error:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Server error' },
      { status: 500 }
    )
  }
}
